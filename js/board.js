// Board model: squares, ladder placement rules, and task actions (add/toggle/delete/shuffle).

/* ---------- Board model ---------- */

const START = 1;
const FINISH = 100;
const COLS = 10;
// Classic snakes & ladders ladders: [bottom, top].
const LADDERS = [[4, 14], [9, 31], [21, 42], [28, 84], [36, 44], [51, 67], [71, 91], [80, 99]];
const LADDER_FROM = new Map(LADDERS);

const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const doneTasks = () => state.tasks.filter((t) => t.done);
const doneCount = () => doneTasks().length;
const allDone = () => state.tasks.length > 0 && doneCount() === state.tasks.length;
const lastDoneCell = () => Math.max(START, ...doneTasks().map((t) => t.cell));
// Where the car rests: on the last completed square, or at the top of its ladder.
const carCell = () => LADDER_FROM.get(lastDoneCell()) ?? lastDoneCell();

function pickRandom(arr, count) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = randInt(0, i);
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, count);
}

/*
 * Ladder rule: completing a task that sits on a ladder's bottom square sends the car up to
 * the top. So when a ladder's bottom square holds a task, no other task may sit on the
 * squares it jumps over or on its top, i.e. bottom < square <= top. Every placement below
 * keeps the set of occupied squares valid under that rule.
 */
function blockedRanges(cells) {
    return LADDERS.filter(([bottom]) => cells.has(bottom));
}

function canPlace(c, cells) {
    if (c <= START || c >= FINISH || cells.has(c)) return false;
    if (blockedRanges(cells).some(([b, t]) => c > b && c <= t)) return false;
    // Putting a task on a ladder bottom is only allowed if the ladder's span is empty.
    const top = LADDER_FROM.get(c);
    if (top && [...cells].some((x) => x > c && x <= top)) return false;
    return true;
}

// Ladders are more fun when they get used: when a ladder bottom is open, prefer it most of the time.
const LADDER_BIAS = 0.6;
function chooseCell(open) {
    const bottoms = open.filter((c) => LADDER_FROM.has(c));
    const pool = bottoms.length && Math.random() < LADDER_BIAS ? bottoms : open;
    return pool[randInt(0, pool.length - 1)];
}

// Squares a new task may take: ahead of the car and legal under the ladder rule.
function openCellsAhead(cells = new Set(state.tasks.map((t) => t.cell))) {
    const open = [];
    for (let c = carCell() + 1; c < FINISH; c++) if (canPlace(c, cells)) open.push(c);
    return open;
}

// Restore the invariant: done tasks take the lowest squares (in their existing order);
// pending tasks keep their square where possible and otherwise take the leftovers.
function normalize() {
    const sorted = state.tasks.map((t) => t.cell).sort((a, b) => a - b);
    const done = doneTasks().sort((a, b) => a.cell - b.cell);
    const pending = state.tasks.filter((t) => !t.done);
    done.forEach((t, i) => (t.cell = sorted[i]));

    const pool = new Set(sorted.slice(done.length));
    const homeless = [];
    pending.forEach((t) => (pool.has(t.cell) ? pool.delete(t.cell) : homeless.push(t)));
    const leftovers = [...pool];
    homeless.forEach((t, i) => (t.cell = leftovers[i]));

    state.tasks.sort((a, b) => a.cell - b.cell);
}

// Older saves may have no squares, or squares that break the ladder rule. Keep every legal
// square (lowest first) and move the rest to new legal squares, then let normalize() assign them.
function repairBoard() {
    const kept = new Set();
    const homeless = [];
    for (const t of [...state.tasks].sort((a, b) => (a.cell ?? Infinity) - (b.cell ?? Infinity))) {
        if (Number.isInteger(t.cell) && canPlace(t.cell, kept)) kept.add(t.cell);
        else homeless.push(t);
    }
    for (const t of homeless) {
        const open = [];
        for (let c = START + 1; c < FINISH; c++) if (canPlace(c, kept)) open.push(c);
        t.cell = open.length ? open[randInt(0, open.length - 1)] : null;
        if (t.cell) kept.add(t.cell);
    }
    state.tasks = state.tasks.filter((t) => t.cell);
}

function addTask(title) {
    const open = openCellsAhead();
    if (!open.length) {
        alert('No free squares left ahead of you on the board!');
        return;
    }
    const hadPendingTasks = state.tasks.some((t) => !t.done);
    const task = {
        id: crypto.randomUUID?.() ?? String(Date.now() + Math.random()),
        title,
        done: false,
        cell: chooseCell(open),
    };
    state.tasks.push(task);
    if (!state.raceStartedAt && state.tasks.length === 1) state.raceStartedAt = Date.now();
    if (!hadPendingTasks && !state.idleReminded) state.idleSince = Date.now();
    if (state.listOrder) state.listOrder.push(task.id);
    state.rewardShown = false;
    normalize();
    fillArt();
    commit();
}

function deleteTask(id) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    if (state.listOrder) state.listOrder = state.listOrder.filter((taskId) => taskId !== id);
    normalize();
    commit();
}

function tasksInListOrder() {
    const tasksById = new Map(state.tasks.map((task) => [task.id, task]));
    const ordered = [];
    for (const id of state.listOrder || []) {
        const task = tasksById.get(id);
        if (task) {
            ordered.push(task);
            tasksById.delete(id);
        }
    }
    return [...ordered, ...tasksById.values()];
}

function reorderTask(id, targetId, after) {
    const ordered = tasksInListOrder();
    const ids = ordered.filter((task) => !task.done).map((task) => task.id);
    const source = ids.indexOf(id);
    if (source < 0 || !ids.includes(targetId) || id === targetId) return;
    ids.splice(source, 1);
    ids.splice(ids.indexOf(targetId) + (after ? 1 : 0), 0, id);
    let pendingIndex = 0;
    state.listOrder = ordered.map((task) => task.done ? task.id : ids[pendingIndex++]);
    save();
    renderList();
}

function toggleTask(id) {
    const task = state.tasks.find((t) => t.id === id);
    task.done = !task.done;
    if (task.done) {
        state.lastCompletedAt = Date.now();
        state.idleSince = state.lastCompletedAt;
        state.idleReminded = false;
    } else {
        state.rewardShown = false;
    }
    normalize();
    commit();
}

function shuffleRemaining() {
    const pending = state.tasks.filter((t) => !t.done);
    const doneCells = state.tasks.filter((t) => t.done).map((t) => t.cell);
    // Greedy random placement can paint itself into a corner (ladder bottoms block ranges),
    // so retry a few times and keep the old layout if nothing fits.
    for (let attempt = 0; attempt < 30; attempt++) {
        const cells = new Set(doneCells);
        const picks = [];
        for (let i = 0; i < pending.length; i++) {
            const open = openCellsAhead(cells);
            if (!open.length) break;
            const c = chooseCell(open);
            cells.add(c);
            picks.push(c);
        }
        if (picks.length === pending.length) {
            pickRandom(picks, picks.length).forEach((c, i) => (pending[i].cell = c));
            normalize();
            commit();
            return;
        }
    }
    alert('Could not find a new layout that fits the ladders. Try again or remove a task.');
}

function newDay() {
    if (state.tasks.length && !confirm('Start a fresh day? All tasks will be cleared.')) return;
    if (state.tasks.length) {
        const previous = state.streakDays?.[state.date]?.cleared;
        const cleared = previous === 'incomplete' || !allDone() ? 'incomplete' : 'complete';
        state.streakDays ||= {};
        state.streakDays[state.date] = { complete: cleared === 'complete', cleared };
    }
    state = {
        date: todayKey(), tasks: [], reward: state.reward, rewardShown: false, art: {},
        muted: state.muted, idleReminderEnabled: state.idleReminderEnabled,
        streakDays: state.streakDays,
    };
    tokenAt = null; // jump straight back to START, no snake
    fillArt();
    commit();
}

function commit() {
    save();
    render();
}

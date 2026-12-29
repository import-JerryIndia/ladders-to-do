// App state: DOM handles, date helpers, load/save to localStorage, cross-tab sync.

const STORAGE_KEY = 'ladderTodo.v1';
const DEFAULT_REWARDS = ['A guilt-free snack 🍫', 'An episode of your favourite show 📺', 'A 20 min walk outside 🌳', 'Gaming time 🎮', 'A fancy coffee ☕'];

const $ = (id) => document.getElementById(id);
const els = {
    today: $('today'),
    form: $('taskForm'),
    input: $('taskInput'),
    list: $('pendingTaskList'),
    completedList: $('completedTaskList'),
    pendingCount: $('pendingCount'),
    completedCount: $('completedCount'),
    pendingToggle: $('pendingToggle'),
    pendingBody: $('pendingBody'),
    completedToggle: $('completedToggle'),
    completedBody: $('completedBody'),
    completedSection: $('completedSection'),
    emptyHint: $('emptyHint'),
    reward: $('rewardInput'),
    shuffle: $('shuffleBtn'),
    reroll: $('artBtn'),
    snakes: $('snakes'),
    toasts: $('toasts'),
    cardModal: $('cardModal'),
    tradingCard: $('tradingCard'),
    tcFront: $('tcFront'),
    tcForm: $('tcForm'),
    tcSquare: $('tcSquare'),
    tcStatus: $('tcStatus'),
    tcImage: $('tcImage'),
    tcName: $('tcName'),
    tcStatDate: $('tcStatDate'),
    tcStatTime: $('tcStatTime'),
    tcStatSquare: $('tcStatSquare'),
    tcStatLadder: $('tcStatLadder'),
    tcDesc: $('tcDesc'),
    tcTitleInput: $('tcTitleInput'),
    tcDescInput: $('tcDescInput'),
    tcDateInput: $('tcDateInput'),
    tcTimeInput: $('tcTimeInput'),
    tcBack: $('tcBack'),
    tcToggleDone: $('tcToggleDone'),
    tcHonk: $('tcHonk'),
    tcClose: $('tcClose'),
    car: $('car'),
    soundBtn: $('soundBtn'),
    reset: $('resetBtn'),
    progressText: $('progressText'),
    progressBar: $('progressBar'),
    progressFill: $('progressFill'),
    streak: $('streakCount'),
    raceTime: $('raceTime'),
    lastCompleted: $('lastCompleted'),
    idleReminder: $('idleReminder'),
    wrap: $('boardWrap'),
    board: $('board'),
    ladders: $('ladders'),
    token: $('token'),
    modal: $('rewardModal'),
    rewardText: $('rewardText'),
    closeModal: $('closeModal'),
    confetti: $('confetti'),
};

// Local YYYY-MM-DD (toISOString would give the UTC date, which is wrong near midnight).
const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// A cleared board remains part of that calendar day, including unfinished work.
function recordDay(board) {
    board.streakDays ||= {};
    const cleared = board.streakDays[board.date]?.cleared;
    if (!board.tasks.length && !cleared) {
        delete board.streakDays[board.date];
        return;
    }
    const complete = cleared !== 'incomplete' && board.tasks.every((task) => task.done);
    board.streakDays[board.date] = { complete, ...(cleared && { cleared }) };
}

function currentStreak(board) {
    let count = 0;
    for (const date of Object.keys(board.streakDays || {}).filter((day) => day <= todayKey()).sort().reverse()) {
        const { complete } = board.streakDays[date];
        if (!complete) {
            if (date === todayKey()) continue;
            break;
        }
        count++;
    }
    return count;
}

function startCalendarDay(saved, date) {
    recordDay(saved);
    // A timezone change can revisit a recorded date; keep its previous board as cleared work.
    const previous = saved.streakDays[date];
    if (previous) {
        previous.cleared = previous.complete ? 'complete' : 'incomplete';
    }
    const tasks = saved.tasks.filter((task) => !task.done);
    const listOrder = saved.listOrder?.filter((id) => tasks.some((task) => task.id === id));
    const now = Date.now();
    return {
        date, tasks, listOrder, reward: saved.reward || '', rewardShown: false, art: {},
        muted: !!saved.muted, idleReminderEnabled: !!saved.idleReminderEnabled,
        raceStartedAt: tasks.length ? now : null,
        idleSince: tasks.length ? now : null,
        streakDays: saved.streakDays,
    };
}

// Each task sits on a numbered square (`cell`). Invariant kept by normalize():
// every done task's square is lower than every pending task's square, so the car
// always sits on the highest completed square and the next stop is the lowest pending one.
let state = load();

function load() {
    const fresh = { date: todayKey(), tasks: [], reward: '', rewardShown: false, art: {}, streakDays: {} };
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { saved = null; }
    if (!saved) return fresh;
    if (saved.date !== fresh.date) {
        // New day: carry over unfinished tasks, drop finished ones.
        return startCalendarDay(saved, fresh.date);
    }
    return { ...fresh, ...saved };
}

let saveWarned = false;
function save() {
    recordDay(state);
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
        // Storage can be disabled (some private modes) or full; keep playing but say so once.
        console.warn('Could not save to localStorage:', err);
        if (!saveWarned) {
            saveWarned = true;
            alert('Your browser blocked saving, so changes will be lost when this tab closes.');
        }
    }
}

// Ask the browser to treat our storage as persistent so it isn't evicted under disk pressure.
// Chrome decides silently; Firefox may show a prompt, so this runs on the first interaction.
function requestPersistentStorage() {
    navigator.storage?.persist?.().catch(() => {});
}

// Keep several open tabs in sync: the `storage` event fires in every *other* tab when one
// tab saves. Without this, a stale tab would overwrite newer changes on its next save.
function syncFromOtherTab(e) {
    if (e.key !== STORAGE_KEY && e.key !== null) return;
    state = load();
    renderToday();
    els.reward.value = state.reward;
    renderSoundBtn();
    render(); // the car drives (or slides) to match the other tab
    if (cardTaskId) {
        const task = state.tasks.find((t) => t.id === cardTaskId);
        if (!task) closeCard();
        else if (!els.tradingCard.classList.contains('flipped')) fillCard(task); // don't clobber an edit in progress
    }
}

function renderToday() {
    els.today.textContent = new Date().toLocaleDateString(undefined, {
        weekday: 'long', month: 'short', day: 'numeric',
    });
}

function refreshCalendarDay() {
    if (state.date === todayKey()) return;
    state = load();
    renderToday();
    if (cardTaskId) closeCard();
    tokenAt = null;
    repairBoard();
    normalize();
    fillArt();
    commit();
}

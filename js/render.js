// Rendering: sidebar list, the 1-100 board, ladders, and the progress bar.

/* ---------- Rendering ---------- */

function render() {
    renderList();
    renderBoard();
    renderProgress();
}

function renderList() {
    els.list.innerHTML = '';
    els.emptyHint.classList.toggle('hidden', state.tasks.length > 0);

    state.tasks.forEach((task) => {
        const li = document.createElement('li');
        li.className = task.done ? 'done' : '';

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = task.done;
        cb.addEventListener('change', () => toggleTask(task.id));

        const step = document.createElement('span');
        step.className = 'step-no';
        step.textContent = `#${task.cell}`;

        const title = document.createElement('span');
        title.className = 'title';
        title.textContent = task.title;
        title.title = 'Open card';
        title.addEventListener('click', () => openCard(task.id));
        if (task.time && !task.done) {
            const chip = document.createElement('span');
            chip.className = `chip${isOverdue(task) ? ' overdue' : ''}`;
            chip.textContent = `⏰ ${task.time}`;
            title.append(' ', chip);
        }

        const del = document.createElement('button');
        del.className = 'delete';
        del.title = 'Delete';
        del.textContent = '✕';
        del.addEventListener('click', () => deleteTask(task.id));

        li.append(cb, step, title, del);
        els.list.append(li);
    });
}

// Serpentine numbering from the bottom-left, like a real snakes & ladders board.
function gridPos(cellNo) {
    const k = cellNo - 1;
    const row = Math.floor(k / COLS);
    const inRow = k % COLS;
    const col = row % 2 === 0 ? inRow : COLS - 1 - inRow;
    return { row, col, gridRow: COLS - row, gridCol: col + 1 };
}

function renderBoard() {
    const byCell = new Map(state.tasks.map((t) => [t.cell, t]));
    const nextTask = state.tasks.find((t) => !t.done);
    const reached = tokenStops().at(-1);
    // Tops of ladders that will be climbed (a task sits on the bottom): show where the car lands.
    const liveTops = new Set(LADDERS.filter(([b]) => byCell.has(b)).map(([, t]) => t));
    const frag = document.createDocumentFragment();

    for (let c = START; c <= FINISH; c++) {
        const { row, col, gridRow, gridCol } = gridPos(c);
        const task = byCell.get(c);
        const cell = document.createElement('div');
        cell.className = `cell tone-${(row + col) % 2}`;
        cell.style.gridRow = gridRow;
        cell.style.gridColumn = gridCol;

        const num = document.createElement('span');
        num.className = 'num';
        num.textContent = c;
        const label = document.createElement('span');
        label.className = 'label';

        let img = null;
        if (c === START) {
            cell.classList.add('start');
            label.textContent = '🚦 Start';
            img = state.art.start;
        } else if (c === FINISH) {
            cell.classList.add('finish');
            label.textContent = '🏁🏆';
            img = state.art.goal;
            cell.title = `Reward: ${currentReward()}`;
        } else if (task) {
            cell.classList.add('task');
            label.textContent = task.title;
            img = task.img;
            if (task.done) cell.classList.add('done');
            if (task === nextTask) cell.classList.add('next');
            if (task.time && !task.done) {
                const alarm = document.createElement('span');
                alarm.className = 'alarm';
                alarm.textContent = '⏰';
                cell.append(alarm);
                if (isOverdue(task)) cell.classList.add('overdue');
            }
            cell.dataset.taskId = task.id;
            cell.addEventListener('click', () => openCard(task.id));
        } else if (c < reached) {
            cell.classList.add('passed');
        }
        if (liveTops.has(c)) cell.classList.add('ladder-top');

        if (img) {
            cell.classList.add('has-art');
            cell.style.setProperty('--art', `url("${img.url}")`);
            if (!cell.title) cell.title = `${task ? `#${c} ${task.title}\n` : ''}Photo: ${img.artist} (${img.license}), Wikimedia Commons`;
        }

        cell.append(num, label);
        frag.append(cell);
    }

    els.board.replaceChildren(frag);

    // Wait for layout so we can measure cell positions.
    requestAnimationFrame(() => {
        drawLadders();
        syncToken(true);
    });
}

function cellRect(cellNo) {
    const cell = els.board.children[cellNo - 1];
    return cell && { x: cell.offsetLeft, y: cell.offsetTop, w: cell.offsetWidth, h: cell.offsetHeight };
}

function cellCenter(cellNo) {
    const r = cellRect(cellNo);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function drawLadders() {
    const svg = els.ladders;
    svg.innerHTML = '';
    const ns = 'http://www.w3.org/2000/svg';
    const cellSize = cellRect(START).w;
    const line = (parent, a, b, color, width, extra = {}) => {
        const l = document.createElementNS(ns, 'line');
        Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', ...extra })
            .forEach(([k, v]) => l.setAttribute(k, v));
        parent.append(l);
    };

    for (const [from, to] of LADDERS) {
        const p1 = cellCenter(from);
        const p2 = cellCenter(to);
        const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const u = { x: (p2.x - p1.x) / len, y: (p2.y - p1.y) / len };
        const n = { x: -u.y, y: u.x };
        const half = cellSize * 0.17;
        const ext = cellSize * 0.18;
        const start = { x: p1.x - u.x * ext, y: p1.y - u.y * ext };
        const end = { x: p2.x + u.x * ext, y: p2.y + u.y * ext };
        const off = (p, s) => ({ x: p.x + n.x * s, y: p.y + n.y * s });

        const rungGap = cellSize * 0.3;
        const rungs = [];
        for (let d = rungGap * 0.8; d < len + ext * 2 - rungGap * 0.4; d += rungGap) {
            const c = { x: start.x + u.x * d, y: start.y + u.y * d };
            rungs.push([off(c, -half), off(c, half)]);
        }

        const g = document.createElementNS(ns, 'g');
        // A ladder is "live" when a task sits on its bottom square: finishing that task climbs it.
        const live = state.tasks.some((t) => t.cell === from);
        g.setAttribute('class', live ? 'ladder live' : 'ladder');

        // Drop shadow, then wood: dark outline + lighter grain on top for a bit of depth.
        const shadow = document.createElementNS(ns, 'g');
        shadow.setAttribute('transform', 'translate(3 4)');
        shadow.setAttribute('opacity', '.45');
        rungs.forEach(([a, b]) => line(shadow, a, b, '#000', 5));
        line(shadow, off(start, -half), off(end, -half), '#000', 7);
        line(shadow, off(start, half), off(end, half), '#000', 7);
        g.append(shadow);

        rungs.forEach(([a, b]) => {
            line(g, a, b, '#5b3413', 5.5);
            line(g, a, b, '#c98b4b', 2.5);
        });
        for (const s of [-half, half]) {
            line(g, off(start, s), off(end, s), '#4a2a0f', 7.5);
            line(g, off(start, s), off(end, s), '#b8763a', 4.5);
            line(g, off(start, s - 1), off(end, s - 1), '#e3b07a', 1.2, { opacity: 0.8 });
        }
        svg.append(g);
    }
}

function renderProgress() {
    const n = state.tasks.length;
    const done = doneCount();
    const square = tokenStops().at(-1);
    els.progressText.textContent = n ? `${done} / ${n} tasks · square ${square}` : 'Add tasks to begin';
    els.progressFill.style.width = `${((square - START) / (FINISH - START)) * 100}%`;
}

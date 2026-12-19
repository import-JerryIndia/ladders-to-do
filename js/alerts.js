// Timed honk alerts for tasks with a date & time.

/* ---------- Timed alerts ---------- */

// Alerts are checked on a timer while the page is open (no server, so nothing can fire
// while it's closed); anything missed fires as overdue the next time the page opens.
const dueAt = (task) => (task.time ? new Date(`${task.date || todayKey()}T${task.time}`) : null);
const isOverdue = (task) => !task.done && !!task.time && dueAt(task) <= new Date();

function askNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
}

function fireAlert(task) {
    const late = Date.now() - dueAt(task).getTime() > 2 * 60 * 1000;
    honk();

    const toast = document.createElement('div');
    toast.className = 'toast';
    const text = document.createElement('div');
    text.innerHTML = `<b>${late ? '⏰ Overdue' : '📯 Honk honk!'}</b>`;
    const line = document.createElement('div');
    line.textContent = `${task.time} · ${task.title}`;
    text.append(line);
    const open = document.createElement('button');
    open.textContent = 'Open card';
    open.addEventListener('click', () => { openCard(task.id); toast.remove(); });
    const dismiss = document.createElement('button');
    dismiss.textContent = '✕';
    dismiss.className = 'ghost';
    dismiss.addEventListener('click', () => toast.remove());
    toast.append(text, open, dismiss);
    els.toasts.append(toast);
    setTimeout(() => toast.remove(), 60 * 1000);

    const cell = els.board.querySelector(`[data-task-id="${task.id}"]`);
    if (cell) {
        cell.classList.add('ringing');
        setTimeout(() => cell.classList.remove('ringing'), 4000);
    }

    if ('Notification' in window && Notification.permission === 'granted') {
        const n = new Notification(`⏰ ${task.title}`, { body: `${late ? 'Overdue since' : 'Due at'} ${task.time} · square #${task.cell}`, tag: task.id });
        n.onclick = () => { window.focus(); openCard(task.id); };
    }
}

function checkAlerts() {
    const due = state.tasks.filter((t) => !t.done && !t.alerted && t.time && dueAt(t) <= new Date());
    if (!due.length) return;
    due.forEach((t) => (t.alerted = true));
    commit();
    due.forEach(fireAlert);
}

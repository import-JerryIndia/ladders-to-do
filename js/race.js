// Race timing and the optional sleepy-driver reminder.
const IDLE_REMINDER_MS = 30 * 60 * 1000;
let checkingIdleReminder = false;

function renderRaceStatus() {
    if (state.raceStartedAt) {
        const seconds = Math.max(0, Math.floor((Date.now() - state.raceStartedAt) / 1000));
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const remainder = seconds % 60;
        els.raceTime.textContent = `🏁 Race ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
    } else {
        els.raceTime.textContent = state.tasks.length ? '🏁 Race start not recorded' : '🏁 Race not started';
    }

    if (state.lastCompletedAt) {
        const minutes = Math.max(0, Math.floor((Date.now() - state.lastCompletedAt) / 60000));
        els.lastCompleted.textContent = minutes ? `Last completed ${minutes} min ago` : 'Last completed just now';
    } else {
        els.lastCompleted.textContent = doneCount() ? 'Last completion time not recorded' : 'No tasks completed yet';
    }
    els.idleReminder.checked = !!state.idleReminderEnabled;
}

function showIdleReminder() {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    const message = document.createElement('div');
    message.textContent = '😴 Pit stop? You still have tasks to finish!';
    toast.append(message);

    const ctx = getAudio();
    if (ctx.state === 'running') {
        honk();
    } else {
        message.textContent += ' Sound is blocked until you interact.';
        const play = document.createElement('button');
        play.textContent = 'Honk';
        play.addEventListener('click', () => { honk(); toast.remove(); });
        toast.append(play);
    }
    const dismiss = document.createElement('button');
    dismiss.className = 'ghost';
    dismiss.textContent = '✕';
    dismiss.setAttribute('aria-label', 'Dismiss reminder');
    dismiss.addEventListener('click', () => toast.remove());
    toast.append(dismiss);
    els.toasts.append(toast);
    setTimeout(() => toast.remove(), 60000);
}

async function checkIdleReminder() {
    if (checkingIdleReminder) return;
    checkingIdleReminder = true;
    const check = () => {
        // Re-read inside the lock so other tabs share the same one-reminder flag.
        const latest = load();
        if (!latest.idleReminderEnabled || latest.idleReminded || !latest.idleSince ||
            !latest.tasks.some((task) => !task.done) ||
            Date.now() - latest.idleSince < IDLE_REMINDER_MS) return;
        state = latest;
        state.idleReminded = true;
        save();
        renderRaceStatus();
        showIdleReminder();
    };
    try {
        if (navigator.locks) {
            await navigator.locks.request('ladderTodo.idleReminder', { ifAvailable: true }, (lock) => {
                if (lock) check();
            });
        } else {
            check();
        }
    } finally {
        checkingIdleReminder = false;
    }
}

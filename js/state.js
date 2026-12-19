// App state: DOM handles, date helpers, load/save to localStorage, cross-tab sync.

const STORAGE_KEY = 'ladderTodo.v1';
const DEFAULT_REWARDS = ['A guilt-free snack 🍫', 'An episode of your favourite show 📺', 'A 20 min walk outside 🌳', 'Gaming time 🎮', 'A fancy coffee ☕'];

const $ = (id) => document.getElementById(id);
const els = {
    today: $('today'),
    form: $('taskForm'),
    input: $('taskInput'),
    list: $('taskList'),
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
    progressFill: $('progressFill'),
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

// Each task sits on a numbered square (`cell`). Invariant kept by normalize():
// every done task's square is lower than every pending task's square, so the car
// always sits on the highest completed square and the next stop is the lowest pending one.
let state = load();

function load() {
    const fresh = { date: todayKey(), tasks: [], reward: '', rewardShown: false, art: {} };
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { saved = null; }
    if (!saved) return fresh;
    if (saved.date !== fresh.date) {
        // New day: carry over unfinished tasks, drop finished ones.
        return { ...fresh, tasks: saved.tasks.filter((t) => !t.done), reward: saved.reward || '', muted: !!saved.muted };
    }
    return { ...fresh, ...saved };
}

let saveWarned = false;
function save() {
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
    els.reward.value = state.reward;
    renderSoundBtn();
    render(); // the car drives (or slides) to match the other tab
    if (cardTaskId) {
        const task = state.tasks.find((t) => t.id === cardTaskId);
        if (!task) closeCard();
        else if (!els.tradingCard.classList.contains('flipped')) fillCard(task); // don't clobber an edit in progress
    }
}

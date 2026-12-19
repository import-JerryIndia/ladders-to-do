// Shared helpers for the end-to-end tests.
const path = require('path');
const { pathToFileURL } = require('url');
const { test: base, expect } = require('@playwright/test');

const APP_URL = pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;
const STORAGE_KEY = 'ladderTodo.v1';
const TOUR_KEY = 'ladderTodo.tourSeen';
const LADDERS = [[4, 14], [9, 31], [21, 42], [28, 84], [36, 44], [51, 67], [71, 91], [80, 99]];

// 1x1 transparent PNG, served instead of the Wikimedia car photos so tests run offline and fast.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

let idSeq = 0;
/** Build a saved-state object. `tasks` items: { title, cell, done?, ...extra }. */
function makeState(tasks = [], extra = {}) {
    return {
        date: localDate(),
        tasks: tasks.map((t) => ({ id: `t${++idSeq}`, done: false, ...t })),
        reward: '',
        rewardShown: false,
        art: {},
        ...extra,
    };
}

/**
 * Seed localStorage before the app's scripts run. Only seeds on the first navigation of the
 * page, so reloads keep whatever the app saved (that's what persistence tests check).
 */
async function seed(page, { state, tourSeen = true } = {}) {
    await page.addInitScript(
        ({ state, tourSeen, STORAGE_KEY, TOUR_KEY }) => {
            if (sessionStorage.getItem('__seeded')) return;
            sessionStorage.setItem('__seeded', '1');
            localStorage.clear();
            if (tourSeen) localStorage.setItem(TOUR_KEY, '1');
            if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        },
        { state, tourSeen, STORAGE_KEY, TOUR_KEY },
    );
}

async function openApp(page, opts = {}) {
    await seed(page, opts);
    await page.goto(APP_URL);
    await expect(page.locator('#board .cell')).toHaveCount(100);
}

const readState = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
const carAt = (page) => page.evaluate(() => tokenAt);

async function waitForCar(page, cell, timeout = 12_000) {
    await expect.poll(() => carAt(page), { timeout, message: `car should reach square ${cell}` }).toBe(cell);
}

/** The board square element for a square number (1-100). */
const square = (page, n) => page.locator('#board .cell').nth(n - 1);
const listItem = (page, title) => page.locator('#taskList li', { hasText: title });

async function addTask(page, title) {
    await page.fill('#taskInput', title);
    await page.press('#taskInput', 'Enter');
    await expect(listItem(page, title)).toHaveCount(1);
}

/** Assert the saved board obeys every placement rule. */
function expectValidBoard(saved) {
    const cells = saved.tasks.map((t) => t.cell);
    expect(new Set(cells).size, 'no two tasks share a square').toBe(cells.length);
    for (const c of cells) expect(c >= 2 && c <= 99, `square ${c} within 2..99`).toBe(true);
    for (const [b, t] of LADDERS) {
        if (!cells.includes(b)) continue;
        const inside = cells.filter((c) => c > b && c <= t);
        expect(inside, `no task inside used ladder ${b}->${t}`).toEqual([]);
    }
    const done = saved.tasks.filter((t) => t.done).map((t) => t.cell);
    const pending = saved.tasks.filter((t) => !t.done).map((t) => t.cell);
    if (done.length && pending.length) expect(Math.max(...done)).toBeLessThan(Math.min(...pending));
}

// Every test: serve placeholder car photos, auto-accept confirm() dialogs, and fail on page errors.
const test = base.extend({
    page: async ({ page }, use) => {
        const errors = [];
        page.on('pageerror', (err) => errors.push(err.message));
        page.on('dialog', (d) => d.accept());
        await page.context().route(/wikimedia\.org/, (route) => route.fulfill({ body: PIXEL, contentType: 'image/png' }));
        await use(page);
        expect(errors, 'no uncaught page errors').toEqual([]);
    },
});

module.exports = {
    test,
    expect,
    APP_URL,
    STORAGE_KEY,
    TOUR_KEY,
    LADDERS,
    localDate,
    localTime,
    makeState,
    seed,
    openApp,
    readState,
    carAt,
    waitForCar,
    square,
    listItem,
    addTask,
    expectValidBoard,
};

const { test, expect, openApp, readState, waitForCar, square, listItem, makeState, localDate, localTime } = require('../helpers');

const openCardFor = (page, cell) => square(page, cell).click();

test.describe('Trading card', () => {
    test('clicking a task square opens its card with the task details', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Climb task', cell: 28, desc: 'Bring snacks' }]) });
        await openCardFor(page, 28);
        await expect(page.locator('#cardModal')).toBeVisible();
        await expect(page.locator('#tcName')).toHaveText('Climb task');
        await expect(page.locator('#tcSquare')).toHaveText('28');
        await expect(page.locator('#tcStatSquare')).toHaveText('#28');
        await expect(page.locator('#tcStatLadder')).toHaveText('🪜 → 84');
        await expect(page.locator('#tcDesc')).toHaveText('Bring snacks');
        await expect(page.locator('#tcStatus')).toHaveText('TO DO');
    });

    test('flip, edit and save details; they show on the card, list and after reload', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Old title', cell: 40 }]) });
        await openCardFor(page, 40);
        await page.locator('#tcFront').click();
        await expect(page.locator('#tradingCard')).toHaveClass(/flipped/);
        await expect(page.locator('#tcDateInput')).toHaveValue(localDate()); // defaults to today

        await page.fill('#tcTitleInput', 'New title');
        await page.fill('#tcDescInput', 'Line one\nLine two');
        await page.fill('#tcTimeInput', '23:59');
        await page.locator('#tcForm button[type=submit]').click();

        await expect(page.locator('#tradingCard')).not.toHaveClass(/flipped/);
        await expect(page.locator('#tcName')).toHaveText('New title');
        await expect(page.locator('#tcStatTime')).toHaveText('23:59');
        await expect(page.locator('#tcDesc')).toHaveText('Line one\nLine two');
        await expect(listItem(page, 'New title').locator('.chip')).toHaveText('⏰ 23:59');
        await expect(square(page, 40).locator('.alarm')).toBeAttached();

        await page.reload();
        await openCardFor(page, 40);
        await expect(page.locator('#tcName')).toHaveText('New title');
        await expect(page.locator('#tcStatTime')).toHaveText('23:59');
    });

    test('"Back" flips to the front without saving', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Untouched', cell: 40 }]) });
        await openCardFor(page, 40);
        await page.locator('#tcFront').click();
        await page.fill('#tcTitleInput', 'Changed?');
        await page.locator('#tcBack').click();
        await expect(page.locator('#tradingCard')).not.toHaveClass(/flipped/);
        expect((await readState(page)).tasks[0].title).toBe('Untouched');
    });

    test('a task name in the list opens the card too', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'From the list', cell: 33 }]) });
        await listItem(page, 'From the list').locator('.title').click();
        await expect(page.locator('#tcName')).toHaveText('From the list');
    });

    test('"Mark done" on the card completes the task and moves the car', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Done via card', cell: 9 }, { title: 'Next', cell: 50 }]) });
        await openCardFor(page, 9);
        await expect(page.locator('#tcToggleDone')).toHaveText('✔ Mark done');
        await page.locator('#tcToggleDone').click();
        await expect(page.locator('#cardModal')).toBeHidden();
        await waitForCar(page, 31); // 9 is a ladder bottom: 9 -> 31

        await openCardFor(page, 9);
        await expect(page.locator('#tcStatus')).toHaveText('✔ DONE');
        await expect(page.locator('#tcToggleDone')).toHaveText('↩ Mark not done');
    });

    test('closes with the Close button, Escape, or a click outside', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Close me', cell: 40 }]) });
        const modal = page.locator('#cardModal');

        await openCardFor(page, 40);
        await page.locator('#tcClose').click();
        await expect(modal).toBeHidden();

        await openCardFor(page, 40);
        await page.keyboard.press('Escape');
        await expect(modal).toBeHidden();

        await openCardFor(page, 40);
        await modal.click({ position: { x: 10, y: 10 } });
        await expect(modal).toBeHidden();
    });
});

test.describe('Timed alerts', () => {
    test('an alert fires at its time: toast, ringing square, overdue marker, once only', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Standup', cell: 40 }]) });
        await openCardFor(page, 40);
        await page.locator('#tcFront').click();
        await page.fill('#tcTimeInput', localTime()); // due this minute -> fires on save
        await page.locator('#tcForm button[type=submit]').click();
        await page.locator('#tcClose').click();

        const toast = page.locator('.toast');
        await expect(toast).toHaveCount(1);
        await expect(toast).toContainText('Honk honk!');
        await expect(toast).toContainText('Standup');
        await expect(square(page, 40)).toHaveClass(/overdue/);
        await expect(listItem(page, 'Standup').locator('.chip')).toHaveClass(/overdue/);
        expect((await readState(page)).tasks[0].alerted).toBe(true);

        // "Open card" from the toast.
        await toast.locator('button', { hasText: 'Open card' }).click();
        await expect(page.locator('#tcName')).toHaveText('Standup');
        await expect(page.locator('#tcStatus')).toHaveText('⏰ OVERDUE');

        await page.reload();
        await page.waitForTimeout(500);
        await expect(page.locator('.toast')).toHaveCount(0);
    });

    test('alerts missed while the page was closed fire as overdue on open', async ({ page }) => {
        const anHourAgo = new Date(Date.now() - 3600 * 1000);
        const state = makeState([{ title: 'Missed call', cell: 40, date: localDate(anHourAgo), time: localTime(anHourAgo) }]);
        await openApp(page, { state });
        await expect(page.locator('.toast')).toContainText('Overdue');
        await expect(page.locator('.toast')).toContainText('Missed call');
    });

    test('completed tasks and future times do not alert', async ({ page }) => {
        const anHourAgo = new Date(Date.now() - 3600 * 1000);
        const state = makeState([
            { title: 'Already done', cell: 10, done: true, date: localDate(anHourAgo), time: localTime(anHourAgo) },
            { title: 'Later today', cell: 40, date: '2999-01-01', time: '09:00' },
        ]);
        await openApp(page, { state });
        await page.waitForTimeout(500);
        await expect(page.locator('.toast')).toHaveCount(0);
    });

    test('the honk button plays without errors', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Noise', cell: 40 }]) });
        await openCardFor(page, 40);
        await page.locator('#tcHonk').click();
        expect(await page.evaluate(() => audioCtx && audioCtx.state)).not.toBeNull();
    });
});

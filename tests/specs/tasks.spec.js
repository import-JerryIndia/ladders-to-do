const { test, expect, openApp, readState, square, listItem, addTask, makeState, localDate, expectValidBoard } = require('../helpers');

test.describe('Tasks and persistence', () => {
    test('adding a task puts it on a random square in the list and on the board', async ({ page }) => {
        await openApp(page);
        await expect(page.locator('#emptyHint')).toBeVisible();
        await addTask(page, 'Write report');

        const saved = await readState(page);
        expect(saved.tasks).toHaveLength(1);
        const { cell, title, img } = saved.tasks[0];
        expect(title).toBe('Write report');
        expect(cell).toBeGreaterThanOrEqual(2);
        expect(cell).toBeLessThanOrEqual(99);
        expect(img?.url, 'task gets a car photo').toContain('wikimedia');

        await expect(listItem(page, 'Write report').locator('.step-no')).toHaveText(`#${cell}`);
        await expect(square(page, cell)).toHaveClass(/task/);
        await expect(square(page, cell)).toContainText('Write report');
        await expect(page.locator('#emptyHint')).toBeHidden();
        await expect(page.locator('#progressText')).toHaveText('0 / 1 tasks · square 1');
    });

    test('tasks survive a reload and a brand-new tab', async ({ page, context }) => {
        await openApp(page);
        await addTask(page, 'Gym');
        await addTask(page, 'Call mom');
        await page.fill('#rewardInput', 'Pizza 🍕');
        const before = await readState(page);

        await page.reload();
        await expect(page.locator('#taskList li')).toHaveCount(2);
        await expect(page.locator('#rewardInput')).toHaveValue('Pizza 🍕');

        await page.close();
        const fresh = await context.newPage();
        await fresh.goto(page.url());
        await expect(fresh.locator('#taskList li')).toHaveCount(2);
        expect((await readState(fresh)).tasks.map((t) => t.cell)).toEqual(before.tasks.map((t) => t.cell));
    });

    test('deleting a task removes it everywhere', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Keep', cell: 20 }, { title: 'Remove me', cell: 40 }]) });
        await listItem(page, 'Remove me').locator('.delete').click();
        await expect(listItem(page, 'Remove me')).toHaveCount(0);
        await expect(square(page, 40)).not.toHaveClass(/task/);
        expect((await readState(page)).tasks.map((t) => t.title)).toEqual(['Keep']);
    });

    test('"New day" clears tasks but keeps the reward', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'A', cell: 10, done: true }, { title: 'B', cell: 50 }], { reward: 'Movie' }) });
        await page.locator('#resetBtn').click(); // confirm() is auto-accepted
        await expect(page.locator('#taskList li')).toHaveCount(0);
        const saved = await readState(page);
        expect(saved.tasks).toEqual([]);
        expect(saved.reward).toBe('Movie');
    });

    test('a new calendar day keeps unfinished tasks and drops finished ones', async ({ page }) => {
        const yesterday = new Date(Date.now() - 24 * 3600 * 1000);
        const state = makeState(
            [{ title: 'Finished yesterday', cell: 10, done: true }, { title: 'Still to do', cell: 50 }],
            { date: localDate(yesterday), reward: 'Cake' },
        );
        await openApp(page, { state });
        await expect(page.locator('#taskList li')).toHaveCount(1);
        await expect(page.locator('#taskList')).toContainText('Still to do');
        const saved = await readState(page);
        expect(saved.date).toBe(localDate());
        expect(saved.reward).toBe('Cake');
    });

    test('shuffle re-rolls only unfinished tasks and keeps the board valid', async ({ page }) => {
        const tasks = [{ title: 'Done', cell: 6, done: true }];
        for (let i = 0; i < 8; i++) tasks.push({ title: `Pending ${i}`, cell: 52 + i * 4 });
        await openApp(page, { state: makeState(tasks) });
        const before = await readState(page);

        let moved = false;
        for (let i = 0; i < 5 && !moved; i++) {
            await page.locator('#shuffleBtn').click();
            const after = await readState(page);
            expectValidBoard(after);
            expect(after.tasks.find((t) => t.title === 'Done').cell).toBe(6);
            moved = JSON.stringify(after.tasks.map((t) => t.cell)) !== JSON.stringify(before.tasks.map((t) => t.cell));
        }
        expect(moved, 'shuffle should move pending tasks').toBe(true);
    });

    test('"New cars" deals new photos', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'A', cell: 20 }, { title: 'B', cell: 40 }]) });
        const before = (await readState(page)).tasks.map((t) => t.img.url);
        await page.locator('#artBtn').click();
        const after = (await readState(page)).tasks.map((t) => t.img.url);
        expect(after).not.toEqual(before);
        await expect(square(page, 20)).toHaveClass(/has-art/);
    });
});

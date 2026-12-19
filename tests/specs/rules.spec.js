const { test, expect, openApp, readState, addTask, listItem, makeState, expectValidBoard } = require('../helpers');

test.describe('Ladder placement rules', () => {
    test('many tasks added through the UI never break the ladder rules', async ({ page }) => {
        await openApp(page);
        for (let i = 0; i < 30; i++) await addTask(page, `Task ${String(i).padStart(2, '0')}`);
        expectValidBoard(await readState(page));
    });

    test('rules hold while finishing, unticking, deleting and shuffling', async ({ page }) => {
        await openApp(page);
        for (let i = 0; i < 12; i++) await addTask(page, `Task ${String(i).padStart(2, '0')}`); // padded: "Task 1" would also match "Task 10"
        // Speed things up: rule checks don't need to watch the car drive.
        await page.evaluate(() => { window.syncToken = () => {}; });

        const titles = (await readState(page)).tasks.map((t) => t.title);
        for (const [i, title] of titles.entries()) {
            await listItem(page, title).locator('input[type=checkbox]').click();
            expectValidBoard(await readState(page));
            if (i === 3) {
                await listItem(page, titles[0]).locator('input[type=checkbox]').click(); // untick
                expectValidBoard(await readState(page));
                await listItem(page, titles[0]).locator('input[type=checkbox]').click();
            }
            if (i === 5) {
                await page.locator('#shuffleBtn').click();
                expectValidBoard(await readState(page));
            }
            if (i === 7) {
                await listItem(page, titles[11]).locator('.delete').click();
                expectValidBoard(await readState(page));
                break;
            }
        }
    });

    test('new tasks often land on ladder bottoms so ladders get used', async ({ page }) => {
        await openApp(page);
        // Count ladder-bottom placements over many single-task days (pure model, no UI).
        const hits = await page.evaluate(() => {
            window.syncToken = () => {};
            let onLadder = 0;
            for (let i = 0; i < 200; i++) {
                state.tasks = [];
                addTask('x');
                if (LADDER_FROM.has(state.tasks[0].cell)) onLadder++;
            }
            return onLadder;
        });
        // 8 of 98 squares are ladder bottoms (~8% if random); the bias makes it far more likely.
        expect(hits).toBeGreaterThan(80);
    });

    test('an invalid saved board is repaired on load', async ({ page }) => {
        // A task on 4 (ladder to 14) with other tasks on 10 and 14 inside its span.
        const state = makeState([
            { title: 'Ladder', cell: 4 },
            { title: 'Inside', cell: 10 },
            { title: 'Top', cell: 14 },
            { title: 'Fine', cell: 60 },
        ]);
        await openApp(page, { state });
        const saved = await readState(page);
        expect(saved.tasks).toHaveLength(4);
        expectValidBoard(saved);
        expect(saved.tasks.find((t) => t.title === 'Fine').cell).toBe(60);
    });

    test('old saves without squares get squares assigned', async ({ page }) => {
        const state = makeState([{ title: 'Legacy A' }, { title: 'Legacy B', done: true }]);
        state.tasks.forEach((t) => delete t.cell);
        await openApp(page, { state });
        const saved = await readState(page);
        expect(saved.tasks.every((t) => Number.isInteger(t.cell))).toBe(true);
        expectValidBoard(saved);
    });
});

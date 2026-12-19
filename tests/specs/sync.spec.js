const { test, expect, openApp, readState, waitForCar, listItem, makeState, APP_URL } = require('../helpers');

test.describe('Sound and multi-tab sync', () => {
    test('mute toggle stops the engine and is remembered', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Drive', cell: 40 }, { title: 'Later', cell: 90 }]) });
        const btn = page.locator('#soundBtn');
        await expect(btn).toHaveText('🔊');

        // Engine sound comes on while driving...
        await listItem(page, 'Drive').locator('input[type=checkbox]').click();
        await expect.poll(() => page.evaluate(() => engineMode), { timeout: 3000 }).not.toBe('off');
        await waitForCar(page, 40);
        await expect.poll(() => page.evaluate(() => engineMode), { timeout: 3000 }).toBe('off');

        // ...and stays off when muted.
        await btn.click();
        await expect(btn).toHaveText('🔇');
        await listItem(page, 'Drive').locator('input[type=checkbox]').click(); // untick -> snake back
        const modes = await page.evaluate(async () => {
            const seen = new Set();
            for (let i = 0; i < 20; i++) {
                seen.add(engineMode);
                await new Promise((r) => setTimeout(r, 100));
            }
            return [...seen];
        });
        expect(modes).toEqual(['off']);

        await page.reload();
        await expect(btn).toHaveText('🔇');
        expect((await readState(page)).muted).toBe(true);
    });

    test('two open tabs stay in sync without reloading', async ({ page, context }) => {
        await openApp(page, { state: makeState([{ title: 'Shared', cell: 20 }]) });
        const other = await context.newPage();
        await other.goto(APP_URL);
        await expect(listItem(other, 'Shared')).toHaveCount(1);

        // Tab B adds a task and finishes one...
        await other.fill('#taskInput', 'From tab B');
        await other.press('#taskInput', 'Enter');
        await listItem(other, 'Shared').locator('input[type=checkbox]').click();

        // ...tab A sees both live, and its car follows.
        await expect(listItem(page, 'From tab B')).toHaveCount(1);
        await expect(listItem(page, 'Shared')).toHaveClass(/done/);
        // B's new task got a random square, so ask the app where the car belongs.
        await expect.poll(() => page.evaluate(() => state.tasks.filter((t) => t.done).length)).toBe(1);
        await waitForCar(page, await other.evaluate(() => carCell()));

        // A change in tab A must not overwrite tab B's work.
        await page.fill('#rewardInput', 'Synced reward');
        await expect(other.locator('#rewardInput')).toHaveValue('Synced reward');
        const saved = await readState(other);
        expect(saved.tasks.map((t) => t.title).sort()).toEqual(['From tab B', 'Shared']);
    });
});

const { test, expect, openApp, readState, carAt, waitForCar, square, listItem, makeState } = require('../helpers');

const tick = (page, title) => listItem(page, title).locator('input[type=checkbox]').click();

test.describe('Car movement, ladders, snakes and the finish', () => {
    test('completing a task drives the car to that square, one square at a time', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'First', cell: 7 }, { title: 'Second', cell: 50 }]) });
        expect(await carAt(page)).toBe(1);
        await expect(square(page, 7)).toHaveClass(/next/);

        const visited = [];
        await page.exposeFunction('__visit', (c) => visited.push(c));
        await page.evaluate(() => new MutationObserver(() => window.__visit(tokenAt)).observe(els.token, { attributes: true }));

        await tick(page, 'First');
        await waitForCar(page, 7);
        // Square by square, passing over the 4->14 ladder bottom without climbing it.
        expect([...new Set(visited)]).toEqual([2, 3, 4, 5, 6, 7]);

        await expect(square(page, 7)).toHaveClass(/done/);
        await expect(square(page, 50)).toHaveClass(/next/);
        await expect(page.locator('#progressText')).toHaveText('1 / 2 tasks · square 7');
    });

    test('finishing a task out of order: the car still goes to the next square on the board', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Near', cell: 12 }, { title: 'Far', cell: 60 }]) });
        await tick(page, 'Far');
        await waitForCar(page, 12);
        const saved = await readState(page);
        // The finished task takes the square the car landed on; the other one moves to 60.
        expect(saved.tasks.find((t) => t.title === 'Far')).toMatchObject({ cell: 12, done: true });
        expect(saved.tasks.find((t) => t.title === 'Near')).toMatchObject({ cell: 60, done: false });
    });

    test('a task on a ladder bottom climbs the ladder (4 -> 14)', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Ladder task', cell: 4 }, { title: 'Later', cell: 20 }]) });
        await expect(page.locator('.ladder.live')).toHaveCount(1);
        await expect(square(page, 14)).toHaveClass(/ladder-top/);

        await tick(page, 'Ladder task');
        await waitForCar(page, 14);
        await expect(page.locator('#progressText')).toHaveText('1 / 2 tasks · square 14');
        // Squares jumped over by the ladder are behind the car now.
        await expect(square(page, 10)).toHaveClass(/passed/);
    });

    test('unticking summons a snake and slides the car back', async ({ page }) => {
        const state = makeState([
            { title: 'Early', cell: 6, done: true },
            { title: 'Late', cell: 30, done: true },
            { title: 'Todo', cell: 70 },
        ]);
        await openApp(page, { state });
        expect(await carAt(page)).toBe(30);

        await tick(page, 'Late');
        await expect(page.locator('#snakes .snake')).toHaveCount(1);
        await waitForCar(page, 6);
        await expect(page.locator('#snakes .snake')).toHaveCount(0, { timeout: 3000 });
        expect((await readState(page)).tasks.filter((t) => t.done)).toHaveLength(1);
    });

    test('finishing every task drives to 100 and shows the reward once', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Only task', cell: 95 }], { reward: 'Ice cream 🍦' }) });
        await tick(page, 'Only task');
        await waitForCar(page, 100);
        await expect(page.locator('#rewardModal')).toBeVisible();
        await expect(page.locator('#rewardText')).toHaveText('Ice cream 🍦');
        await expect(page.locator('#confetti i').first()).toBeAttached();
        await page.locator('#closeModal').click();
        await expect(page.locator('#rewardModal')).toBeHidden();
        expect((await readState(page)).rewardShown).toBe(true);

        await page.reload();
        await expect(page.locator('#board .cell')).toHaveCount(100);
        await waitForCar(page, 100);
        await expect(page.locator('#rewardModal')).toBeHidden();
    });

    test('the car faces the way it drives and straightens when parked', async ({ page }) => {
        // Row 1 (squares 1-10) runs left-to-right; row 2 (11-20) runs right-to-left.
        await openApp(page, { state: makeState([{ title: 'Row 1', cell: 8 }, { title: 'Row 2', cell: 15 }]) });
        const carTransform = () => page.evaluate(() => els.car.style.transform);

        await tick(page, 'Row 1');
        await waitForCar(page, 8);
        await expect.poll(carTransform).toContain('scaleX(-1)'); // mirrored = facing right

        await tick(page, 'Row 2');
        await waitForCar(page, 15);
        await expect.poll(carTransform).toBe('rotate(0deg)'); // emoji's natural left-facing
    });

    test('exhaust smoke trails while driving', async ({ page }) => {
        await openApp(page, { state: makeState([{ title: 'Far away', cell: 60 }, { title: 'Later', cell: 90 }]) });
        await tick(page, 'Far away');
        await expect.poll(() => page.locator('.puff.driving').count(), { timeout: 4000 }).toBeGreaterThan(3);
        await expect(page.locator('#token')).toHaveClass(/driving/);
        await waitForCar(page, 60);
        await expect(page.locator('#token')).not.toHaveClass(/driving/, { timeout: 3000 });
    });
});

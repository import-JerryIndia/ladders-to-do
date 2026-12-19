const { test, expect, openApp, TOUR_KEY } = require('../helpers');

test.describe('Show us around (first-time tour)', () => {
    test('starts on first visit and walks through every feature, including the card', async ({ page }) => {
        await openApp(page, { tourSeen: false });
        const tour = page.locator('#tour');
        const count = page.locator('#tourCount');
        const next = page.locator('#tourNext');

        await expect(tour).toBeVisible();
        await expect(count).toHaveText('1 / 12');
        await expect(page.locator('#tourTitle')).toContainText('Welcome');
        await expect(page.locator('#tourBack')).toBeDisabled();

        // Steps 2-4: add form, board, ladders.
        for (const n of [2, 3, 4]) {
            await next.click();
            await expect(count).toHaveText(`${n} / 12`);
        }

        // Step 5: the board was empty, so the tour adds a sample task to demonstrate the card.
        await next.click();
        await expect(count).toHaveText('5 / 12');
        await expect(page.locator('#taskList li')).toHaveCount(1);
        await expect(page.locator('#taskList')).toContainText('Try me');

        // Step 6: card opened on its front. Step 7: card flipped to the edit form.
        await next.click();
        await expect(page.locator('#cardModal')).toBeVisible();
        await expect(page.locator('#tradingCard')).not.toHaveClass(/flipped/);
        await next.click();
        await expect(page.locator('#tradingCard')).toHaveClass(/flipped/);
        await expect(page.locator('#tourTitle')).toContainText('details');

        // Back goes back to the card front.
        await page.locator('#tourBack').click();
        await expect(page.locator('#tradingCard')).not.toHaveClass(/flipped/);
        await next.click();

        // Step 8: card actions; step 9 closes the card again.
        await next.click();
        await expect(count).toHaveText('8 / 12');
        await next.click();
        await expect(page.locator('#cardModal')).toBeHidden();

        for (const n of [10, 11, 12]) {
            await next.click();
            await expect(count).toHaveText(`${n} / 12`);
        }
        await expect(next).toHaveText('Done 🎉');
        await next.click();

        await expect(tour).toBeHidden();
        expect(await page.evaluate((k) => localStorage.getItem(k), TOUR_KEY)).toBe('1');

        await page.reload();
        await expect(page.locator('#board .cell')).toHaveCount(100);
        await page.waitForTimeout(900); // the tour would auto-start after ~600ms
        await expect(tour).toBeHidden();
    });

    test('can be skipped, stays skipped, and can be replayed with the ❔ button', async ({ page }) => {
        await openApp(page, { tourSeen: false });
        await expect(page.locator('#tour')).toBeVisible();
        await page.locator('#tourSkip').click();
        await expect(page.locator('#tour')).toBeHidden();

        await page.reload();
        await page.waitForTimeout(900);
        await expect(page.locator('#tour')).toBeHidden();

        await page.locator('#tourBtn').click();
        await expect(page.locator('#tour')).toBeVisible();
        await expect(page.locator('#tourCount')).toHaveText('1 / 12');
    });

    test('keyboard: arrows navigate and Escape skips', async ({ page }) => {
        await openApp(page, { tourSeen: false });
        await expect(page.locator('#tour')).toBeVisible();
        await page.keyboard.press('ArrowRight');
        await expect(page.locator('#tourCount')).toHaveText('2 / 12');
        await page.keyboard.press('ArrowLeft');
        await expect(page.locator('#tourCount')).toHaveText('1 / 12');
        await page.keyboard.press('Escape');
        await expect(page.locator('#tour')).toBeHidden();
    });

    test('spotlight wraps the highlighted element', async ({ page }) => {
        await openApp(page, { tourSeen: false });
        await page.locator('#tourNext').click(); // step 2: the add-task form
        await page.waitForTimeout(800);
        const spot = await page.locator('#tourSpot').boundingBox();
        const form = await page.locator('#taskForm').boundingBox();
        expect(spot.x).toBeLessThanOrEqual(form.x);
        expect(spot.y).toBeLessThanOrEqual(form.y);
        expect(spot.x + spot.width).toBeGreaterThanOrEqual(form.x + form.width);
        expect(spot.y + spot.height).toBeGreaterThanOrEqual(form.y + form.height);
    });
});

// @ts-check
const { defineConfig, devices } = require('@playwright/test');

// Tests open index.html straight from disk (file://), exactly how the app is meant to be used:
// no server is involved.
module.exports = defineConfig({
    testDir: './specs',
    timeout: 30_000,
    expect: { timeout: 8_000 },
    fullyParallel: true,
    reporter: [['list']],
    use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 900 },
    },
});

# 🏎️ Ladder To-Do

A daily to-do list played as a Hot Wheels snakes & ladders race. Add tasks, and each one lands on a random square of a 1–100 board. Finishing a task drives your car to the next task's square, ladders send you up, and unticking a task sends a snake to slide you back. Finish everything to reach 🏁 100 and claim your reward.

Tasks are split into **To do** and **Completed** sections; drag pending tasks to reorder them. The board tracks your race time and completion streak, and an optional idle reminder honks after 30 minutes without progress.

## Run it

Play online at [Ladder To-Do](https://import-jerryindia.github.io/ladders-to-do/) or open `index.html` in a browser; no build or server is needed. Data is saved in the browser (`localStorage`) and stays in sync across open tabs. The hosted and local versions have separate storage.

First-time visitors get a skippable **Show us around** tour; replay it any time with the ❔ button.

## Screenshots

### Game board

![Ladder To-Do game board with tasks, progress, and ladders](docs/screenshots/board.png)

### Task card

![Task card with its car image, schedule, square, and description](docs/screenshots/task-card.png)

## Files

Scripts are plain `<script>` files (not ES modules) so the page works from `file://`. They share one global scope and load in the order listed in `index.html`.

| File           | What it does                                                      |
| -------------- | ----------------------------------------------------------------- |
| `js/state.js`  | DOM handles, dates, streaks, load/save, cross-tab sync            |
| `js/art.js`    | Hot Wheels photos (Wikimedia Commons) for task squares |
| `js/board.js`  | Board model, ladder placement rules, task actions      |
| `js/render.js` | Grouped task lists, the board, ladders, progress bar   |
| `js/car.js`    | Car steering, engine rumble, exhaust, driving routes   |
| `js/snakes.js` | Snake animation when going backwards                   |
| `js/reward.js` | Reward modal and confetti                              |
| `js/card.js`   | WWF-style task card (view / edit)                      |
| `js/sound.js`  | Synthesized honk, engine and effects; mute toggle      |
| `js/alerts.js` | Timed honk alerts                                      |
| `js/race.js`   | Race status and optional idle reminder                 |
| `js/tour.js`   | First-time "Show us around" tour                       |
| `js/main.js`   | Event wiring and start-up (loaded last)                |
| `css/*.css`    | Styles: `base`, `board`, `card`, `tour`                |

**Ladder rule:** when a task sits on a ladder's bottom square, no other task may sit on the squares the ladder jumps over or on its top, so a climb never skips a task (`canPlace` in `js/board.js`).

## Tests

End-to-end tests use [Playwright](https://playwright.dev) and open `index.html` from disk, just like a user would. Car photos are stubbed so the tests run offline. Everything test-related lives in `tests/` (its own `package.json`, config, `helpers.js` and `specs/`), so the app itself has no dependencies.

```sh
cd tests
npm install
npx playwright install chromium   # first time only
npm test                          # or: npm run test:headed
```

## Author

Built with 🏎️ by **[Aniket Koli](https://github.com/import-jerryindia)**

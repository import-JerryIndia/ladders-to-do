// The car: where it should stop, steering, engine rumble, exhaust and route driving.

/* ---------- Car movement ---------- */

let tokenAt = null;
let walkId = 0;

// Squares the car visits: the last completed task, the top of its ladder if it sits on
// one, and the finish once everything is done.
function tokenStops() {
    const stops = [lastDoneCell()];
    if (LADDER_FROM.has(stops[0])) stops.push(LADDER_FROM.get(stops[0]));
    if (allDone()) stops.push(FINISH);
    return stops;
}

/* ---------- Car sprite: steering, engine rumble, exhaust ---------- */

// The 🏎️ emoji (Apple/macOS artwork) points left; mirror it to face right.
let heading = { x: 1, y: 0 };
let facingRight = true;
let carXY = null; // last top-left the token was sent to
let drivingUntil = 0; // while now < this, the car is "driving" (bouncier, more smoke)

function steer(dx, dy, ms) {
    const len = Math.hypot(dx, dy);
    if (len < 0.5) return;
    heading = { x: dx / len, y: dy / len };
    // Purely vertical moves keep the current left/right facing so the car doesn't flip.
    if (Math.abs(heading.x) > 0.05) facingRight = heading.x > 0;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    let transform;
    if (facingRight) {
        transform = `rotate(${deg}deg) scaleX(-1)`;
    } else {
        let d = deg - 180;
        if (d < -180) d += 360;
        transform = `rotate(${d}deg)`;
    }
    els.car.style.transition = `transform ${Math.min(ms, 220)}ms ease-out`;
    els.car.style.transform = transform;
}

// When parked, straighten up and face the way this row runs (rows alternate direction).
function parkFacing(cellNo) {
    const row = Math.floor((cellNo - 1) / COLS);
    steer(row % 2 === 0 ? 1 : -1, 0, 300);
}

function moveCarTo(x, y, ms, steering = true) {
    if (carXY && steering) steer(x - carXY.x, y - carXY.y, ms);
    carXY = { x, y };
    if (ms > 0) drivingUntil = performance.now() + ms + 150;
    els.token.style.transition = `transform ${ms}ms ease-in-out`;
    els.token.style.transform = `translate(${x}px, ${y}px)`;
}

function placeToken(cellNo, ms, steering = true) {
    const r = cellRect(cellNo);
    if (!r) return;
    const size = Math.round(r.w * 0.55);
    Object.assign(els.token.style, { width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.62}px` });
    const x = r.x + r.w - size - 2;
    const y = r.y + r.h - size - 2;
    // Re-placing on the same square (resize, re-render) shouldn't change the heading.
    if (cellNo === tokenAt) carXY = { x, y };
    moveCarTo(x, y, ms, steering);
    tokenAt = cellNo;
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let lastPuff = 0;

function puff(driving) {
    const wrap = els.wrap.getBoundingClientRect();
    const tok = els.token.getBoundingClientRect();
    const size = tok.width;
    // Exhaust comes out of the back of the car, opposite to its heading.
    const x = tok.left - wrap.left + size / 2 - heading.x * size * 0.5;
    const y = tok.top - wrap.top + size / 2 - heading.y * size * 0.5 + size * 0.15;
    const p = document.createElement('i');
    p.className = `puff${driving ? ' driving' : ''}`;
    const d = size * (driving ? 0.32 : 0.22) * (0.8 + Math.random() * 0.4);
    Object.assign(p.style, {
        left: `${x - d / 2}px`,
        top: `${y - d / 2}px`,
        width: `${d}px`,
        height: `${d}px`,
    });
    p.style.setProperty('--dx', `${-heading.x * size * 0.5 + (Math.random() - 0.5) * size * 0.4}px`);
    p.style.setProperty('--dy', `${-heading.y * size * 0.5 - size * (0.3 + Math.random() * 0.3)}px`);
    p.addEventListener('animationend', () => p.remove());
    els.wrap.append(p);
}

function engineLoop(now) {
    const driving = now < drivingUntil;
    els.token.classList.toggle('driving', driving);
    updateEngineSound(driving, now);
    if (tokenAt !== null && !reducedMotion.matches && now - lastPuff > (driving ? 60 : 900)) {
        lastPuff = now;
        puff(driving);
    }
    requestAnimationFrame(engineLoop);
}

// Drive square by square between stops; a stop that is a ladder top is reached by climbing.
function buildPath(from, stops) {
    const path = [];
    let c = from;
    for (const stop of stops) {
        if (stop > c && LADDER_FROM.get(c) === stop) {
            c = stop;
            path.push({ cell: c, climb: true });
        }
        while (c < stop) path.push({ cell: ++c, climb: false });
        path.push({ cell: c, pause: true });
    }
    return path;
}

function syncToken(animate) {
    const stops = tokenStops();
    const target = stops.at(-1);
    const id = ++walkId;
    const arrive = () => {
        parkFacing(target);
        if (target === FINISH && allDone() && !state.rewardShown) {
            state.rewardShown = true;
            save();
            showReward();
        }
    };

    if (!animate || tokenAt === null || target === tokenAt) {
        placeToken(target, 0);
        arrive();
        return;
    }
    if (target < tokenAt) {
        snakeSlide(tokenAt, target, id, arrive);
        return;
    }

    const path = buildPath(tokenAt, stops);
    const stepMs = Math.max(55, Math.min(160, 1800 / path.length));
    const step = (i) => {
        if (id !== walkId) return;
        if (i >= path.length) return arrive();
        const s = path[i];
        if (s.pause) return setTimeout(() => step(i + 1), 350);
        const ms = s.climb ? 650 : stepMs;
        if (s.climb) soundCue('climb');
        placeToken(s.cell, ms);
        setTimeout(() => step(i + 1), ms + 20);
    };
    step(0);
}

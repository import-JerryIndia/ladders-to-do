// Snakes: going backwards summons a snake the car slides down.

/* ---------- Snakes ---------- */

// Going backwards (unticking a task) summons a snake: head on the car, tail on the square
// to return to. The car slides down its body, then the snake slithers away.
function snakeSlide(from, to, id, done) {
    const svg = els.snakes;
    const ns = 'http://www.w3.org/2000/svg';
    const cellSize = cellRect(START).w;
    const head = cellCenter(from);
    const tail = cellCenter(to);
    const len = Math.hypot(tail.x - head.x, tail.y - head.y) || 1;
    const u = { x: (tail.x - head.x) / len, y: (tail.y - head.y) / len };
    const n = { x: -u.y, y: u.x };
    const waves = Math.max(1.5, Math.round(len / (cellSize * 1.4)));
    const amp = cellSize * 0.32;

    const pts = [];
    for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        // Wiggle fades out near the head so it sits neatly on the square.
        const w = Math.sin(t * Math.PI * waves) * amp * Math.min(1, t * 4);
        pts.push({ x: head.x + u.x * len * t + n.x * w, y: head.y + u.y * len * t + n.y * w });
    }
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    const g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'snake');
    const mk = (tag, attrs) => {
        const el = document.createElementNS(ns, tag);
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        g.append(el);
        return el;
    };
    const bodyW = cellSize * 0.3;
    mk('path', { d, fill: 'none', stroke: '#000', 'stroke-opacity': 0.35, 'stroke-width': bodyW + 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'translate(3 4)' });
    mk('path', { d, fill: 'none', stroke: '#14532d', 'stroke-width': bodyW + 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const body = mk('path', { d, fill: 'none', stroke: '#22c55e', 'stroke-width': bodyW, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    mk('path', { d, fill: 'none', stroke: '#fde047', 'stroke-width': bodyW * 0.35, 'stroke-dasharray': `${bodyW * 0.5} ${bodyW * 0.9}`, 'stroke-linecap': 'round' });

    // Head: points back toward where the car came from, with eyes and a flicking tongue.
    const angle = (Math.atan2(-u.y, -u.x) * 180) / Math.PI;
    const hg = document.createElementNS(ns, 'g');
    hg.setAttribute('transform', `translate(${head.x} ${head.y}) rotate(${angle})`);
    const r = bodyW * 0.95;
    hg.innerHTML = `
        <path class="tongue" d="M${r * 0.9} 0 L${r * 1.8} 0 M${r * 1.8} 0 L${r * 2.2} ${-r * 0.3} M${r * 1.8} 0 L${r * 2.2} ${r * 0.3}" stroke="#ef4444" stroke-width="2" stroke-linecap="round" fill="none"/>
        <ellipse rx="${r * 1.25}" ry="${r}" fill="#16a34a" stroke="#14532d" stroke-width="2"/>
        <circle cx="${r * 0.35}" cy="${-r * 0.45}" r="${r * 0.28}" fill="#fff"/><circle cx="${r * 0.45}" cy="${-r * 0.45}" r="${r * 0.14}" fill="#000"/>
        <circle cx="${r * 0.35}" cy="${r * 0.45}" r="${r * 0.28}" fill="#fff"/><circle cx="${r * 0.45}" cy="${r * 0.45}" r="${r * 0.14}" fill="#000"/>`;
    g.append(hg);
    svg.append(g);

    const total = body.getTotalLength();
    const tokenSize = els.token.offsetWidth;
    const slideMs = Math.min(1800, 600 + len * 2.5);
    soundCue('hiss');

    const cleanup = () => {
        g.classList.add('leaving');
        setTimeout(() => g.remove(), 500);
    };

    // 1) snake appears, 2) car slides head -> tail, 3) snap into the square, snake leaves.
    setTimeout(() => {
        if (id !== walkId) return cleanup();
        soundCue('slide', slideMs);
        const t0 = performance.now();
        const frame = (now) => {
            if (id !== walkId) return cleanup();
            const k = Math.min(1, (now - t0) / slideMs);
            const eased = k * k * (3 - 2 * k);
            const p = body.getPointAtLength(eased * total);
            // Follow the snake's body: carXY tracks the path so the car steers along its curves.
            moveCarTo(p.x - tokenSize / 2, p.y - tokenSize / 2, 0);
            drivingUntil = now + 150;
            if (k < 1) return requestAnimationFrame(frame);
            placeToken(to, 250, false);
            cleanup();
            done();
        };
        requestAnimationFrame(frame);
    }, 550);
}

// Finishing the board: reward text, modal and confetti.

function currentReward() {
    return state.reward.trim() || state.defaultReward || (state.defaultReward = DEFAULT_REWARDS[randInt(0, DEFAULT_REWARDS.length - 1)]);
}

/* ---------- Win ---------- */

function showReward() {
    if (!state.muted) honk();
    els.rewardText.textContent = currentReward();
    els.modal.classList.remove('hidden');
    burstConfetti();
}

function burstConfetti() {
    const colors = ['#22c55e', '#f59e0b', '#3b82f6', '#ef4444', '#a855f7', '#fde047'];
    for (let i = 0; i < 120; i++) {
        const p = document.createElement('i');
        p.style.left = `${Math.random() * 100}vw`;
        p.style.background = colors[i % colors.length];
        p.style.animationDuration = `${2 + Math.random() * 2}s`;
        p.style.animationDelay = `${Math.random() * 0.5}s`;
        els.confetti.append(p);
    }
    setTimeout(() => (els.confetti.innerHTML = ''), 5000);
}

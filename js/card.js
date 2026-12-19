// WWF-style trading card: view a task on the front, edit it on the back.

/* ---------- Trading card ---------- */

let cardTaskId = null;
const fmtDate = (iso) => (iso ? new Date(`${iso}T00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : '—');

function openCard(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    cardTaskId = id;
    fillCard(task);
    els.tradingCard.classList.remove('flipped');
    els.cardModal.classList.remove('hidden');
}

function closeCard() {
    cardTaskId = null;
    els.cardModal.classList.add('hidden');
}

function fillCard(task) {
    const top = LADDER_FROM.get(task.cell);
    els.tcSquare.textContent = task.cell;
    els.tcStatus.textContent = task.done ? '✔ DONE' : isOverdue(task) ? '⏰ OVERDUE' : 'TO DO';
    els.tcStatus.className = `tc-status ${task.done ? 'done' : isOverdue(task) ? 'overdue' : ''}`;
    els.tcImage.style.backgroundImage = task.img ? `url("${task.img.url}")` : '';
    els.tcImage.title = task.img ? `Photo: ${task.img.artist} (${task.img.license}), Wikimedia Commons` : '';
    els.tcName.textContent = task.title;
    els.tcStatDate.textContent = fmtDate(task.date);
    els.tcStatTime.textContent = task.time || '—';
    els.tcStatSquare.textContent = `#${task.cell}`;
    els.tcStatLadder.textContent = top ? `🪜 → ${top}` : '—';
    els.tcDesc.textContent = task.desc || 'No description yet. Click the card to add details.';
    els.tcDesc.classList.toggle('empty', !task.desc);
    els.tcToggleDone.textContent = task.done ? '↩ Mark not done' : '✔ Mark done';

    els.tcTitleInput.value = task.title;
    els.tcDescInput.value = task.desc || '';
    els.tcDateInput.value = task.date || todayKey();
    els.tcTimeInput.value = task.time || '';
}

function saveCard(e) {
    e.preventDefault();
    const task = state.tasks.find((t) => t.id === cardTaskId);
    if (!task) return;
    const title = els.tcTitleInput.value.trim();
    if (!title) return;
    const time = els.tcTimeInput.value;
    const date = els.tcDateInput.value || todayKey();
    // Re-arm the alert whenever its time changes.
    if (time !== task.time || date !== task.date) task.alerted = false;
    Object.assign(task, { title, desc: els.tcDescInput.value.trim(), date, time });
    if (time) askNotificationPermission();
    commit();
    fillCard(task);
    els.tradingCard.classList.remove('flipped');
    checkAlerts();
}

// Wiring: event listeners and app start-up. Loaded last.

// A little signature for anyone who opens the developer tools.
console.log(
  "%c🏎️💨  Ladder To-Do%c\nBuilt with 🏎️ by Aniket Koli · https://github.com/import-jerryindia\n",
  "font: 900 20px system-ui; color: #ff6a00;",
  "font: 13px system-ui; color: #94a3b8;",
);

/* ---------- Events ---------- */

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = els.input.value.trim();
  if (!title) return;
  addTask(title);
  els.input.value = "";
  els.input.focus();
});

els.reward.addEventListener("input", () => {
  state.reward = els.reward.value;
  save();
  const finish = els.board.lastElementChild;
  if (finish) finish.title = `Reward: ${currentReward()}`;
});

els.shuffle.addEventListener("click", shuffleRemaining);
els.reroll.addEventListener("click", rerollArt);
els.reset.addEventListener("click", newDay);
els.closeModal.addEventListener("click", () =>
  els.modal.classList.add("hidden"),
);

els.tcFront.addEventListener("click", () =>
  els.tradingCard.classList.add("flipped"),
);
els.tcBack.addEventListener("click", () =>
  els.tradingCard.classList.remove("flipped"),
);
els.tcForm.addEventListener("submit", saveCard);
els.tcClose.addEventListener("click", closeCard);
els.tcHonk.addEventListener("click", honk);
els.soundBtn.addEventListener("click", () => {
  state.muted = !state.muted;
  save();
  renderSoundBtn();
  if (!state.muted) getAudio().resume();
});
// Animation frames pause in background tabs, so silence the engine directly when hidden.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && engine) {
    engine.out.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
    engineMode = "off";
  }
});
els.tcToggleDone.addEventListener("click", () => {
  const id = cardTaskId;
  closeCard();
  toggleTask(id);
});
els.cardModal.addEventListener(
  "click",
  (e) => e.target === els.cardModal && closeCard(),
);
document.addEventListener("keydown", (e) => e.key === "Escape" && closeCard());
// Browsers only allow sound after a user gesture, so warm up audio on the first interaction.
document.addEventListener(
  "pointerdown",
  () => {
    getAudio().resume();
    requestPersistentStorage();
  },
  { once: true },
);
window.addEventListener("storage", syncFromOtherTab);
window.addEventListener("resize", () => {
  drawLadders();
  if (tokenAt !== null) placeToken(tokenAt, 0);
});

els.today.textContent = new Date().toLocaleDateString(undefined, {
  weekday: "long",
  month: "short",
  day: "numeric",
});
els.reward.value = state.reward;
renderSoundBtn();
repairBoard();
normalize();
fillArt();
commit();
checkAlerts();
requestAnimationFrame(engineLoop);
$("tourBtn").addEventListener("click", startTour);
// First visit: show the tour once the board has rendered.
if (!localStorage.getItem(TOUR_KEY)) setTimeout(startTour, 600);
setInterval(() => {
  checkAlerts();
  renderList(); // keeps overdue markers fresh
}, 15 * 1000);

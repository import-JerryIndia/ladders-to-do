// "Show us around": a skippable guided tour for first-time users (replay with the ❔ button).

const TOUR_KEY = "ladderTodo.tourSeen";
const SAMPLE_TITLE = "👋 Try me: open my card";

const tourEls = {
  root: $("tour"),
  spot: $("tourSpot"),
  tip: $("tourTip"),
  count: $("tourCount"),
  title: $("tourTitle"),
  text: $("tourText"),
  skip: $("tourSkip"),
  back: $("tourBack"),
  next: $("tourNext"),
};

let tourIndex = -1;
let tourSettle = 0;

// The card steps need a task to show, so make sure one exists (and return it).
function tourTask() {
  let task = state.tasks.find((t) => !t.done) || state.tasks[0];
  if (!task) {
    addTask(SAMPLE_TITLE);
    task = state.tasks.find((t) => t.title === SAMPLE_TITLE);
  }
  return task;
}

const TOUR_STEPS = [
  {
    title: "Welcome to Ladder To-Do 🏎️",
    text: "Turn today's tasks into a snakes & ladders race. Finish every task to drive your car to square 100 and win your reward. This quick tour shows you around; skip it any time.",
  },
  {
    target: "#taskForm",
    title: "Add your tasks",
    text: "Type a task and press +. Each task lands on a random square ahead of your car.",
  },
  {
    target: "#boardWrap",
    title: "Your race track",
    text: "Squares 1 to 100, zig-zagging up from the bottom-left. Task squares show a Hot Wheels car. The next task to finish pulses green.",
  },
  {
    target: () =>
      document.querySelector(".ladder.live") ||
      document.querySelector(".ladder"),
    title: "Ladders 🪜",
    text: "When a task sits on a ladder's bottom square, finishing it sends your car straight up the ladder. Ladders that will be used glow gold, and the square they land on gets a gold outline.",
  },
  {
    before: () => closeCard(),
    target: () => document.querySelector(`[data-task-id="${tourTask().id}"]`),
    title: "Every task is a card",
    text: "Click any task square (or a task name in the list) to open its card.",
  },
  {
    before: () => {
      openCard(tourTask().id);
      els.tradingCard.classList.remove("flipped");
    },
    target: "#tradingCard",
    title: "The task card 🃏",
    text: "The front shows the task like a collectible card: its car, square, date, time, ladder and description.",
  },
  {
    before: () => {
      if (els.cardModal.classList.contains("hidden")) openCard(tourTask().id);
      els.tradingCard.classList.add("flipped");
    },
    target: "#tradingCard",
    title: "Add details on the back",
    text: "Click the card to flip it. Add a description, a date and a ⏰ time, then Save. At that time you get a honk alert while this page is open.",
  },
  {
    before: () => {
      if (els.cardModal.classList.contains("hidden")) openCard(tourTask().id);
      els.tradingCard.classList.remove("flipped");
    },
    target: ".card-actions",
    title: "Card actions",
    text: "Mark the task done right from its card, or test the honk sound.",
  },
  {
    before: () => closeCard(),
    target: "#taskList",
    title: "Finish tasks, move forward",
    text: "Tick a task to complete it and your car drives to the next task square. Untick by mistake? A 🐍 snake slides you back.",
  },
  {
    target: "#rewardInput",
    title: "Today's reward 🎁",
    text: "Pick something to look forward to. It pops up with confetti when you reach 100.",
  },
  {
    target: ".actions",
    title: "Board tools",
    text: "🎲 re-rolls unfinished task squares, 🏎️ deals new car photos, and ↺ starts a fresh day.",
  },
  {
    target: () => document.querySelector(".game-header .progress"),
    title: "Progress, sound & help",
    text: "Track your progress here. 🔊 toggles car sounds and ❔ replays this tour. Everything is saved in this browser. Have a great race! 🏁\n\nBuilt with 🏎️ by Aniket Koli.",
  },
];

function startTour() {
  tourEls.root.classList.remove("hidden");
  showTourStep(0);
}

function endTour() {
  if (tourIndex < 0) return;
  tourIndex = -1;
  localStorage.setItem(TOUR_KEY, "1");
  tourEls.root.classList.add("hidden");
  closeCard();
}

function resolveTarget(step) {
  if (!step.target) return null;
  return typeof step.target === "function"
    ? step.target()
    : document.querySelector(step.target);
}

function showTourStep(i) {
  tourIndex = i;
  const step = TOUR_STEPS[i];
  step.before?.();
  tourEls.count.textContent = `${i + 1} / ${TOUR_STEPS.length}`;
  tourEls.title.textContent = step.title;
  tourEls.text.textContent = step.text;
  tourEls.back.disabled = i === 0;
  tourEls.next.textContent = i === TOUR_STEPS.length - 1 ? "Done 🎉" : "Next →";
  // Let any re-render / card flip settle before measuring the target, then re-measure once
  // the card's deal/flip animations (~0.6s) have finished.
  requestAnimationFrame(() => requestAnimationFrame(positionTour));
  clearTimeout(tourSettle);
  tourSettle = setTimeout(positionTour, 700);
}

function positionTour() {
  if (tourIndex < 0) return;
  const target = resolveTarget(TOUR_STEPS[tourIndex]);
  const tip = tourEls.tip;
  const pad = 8;
  const margin = 14;

  if (!target) {
    // No target: a centred dialog over a fully dimmed page.
    Object.assign(tourEls.spot.style, {
      left: "50%",
      top: "50%",
      width: "0px",
      height: "0px",
    });
    tip.style.left = `${(innerWidth - tip.offsetWidth) / 2}px`;
    tip.style.top = `${(innerHeight - tip.offsetHeight) / 2}px`;
    return;
  }

  const r = target.getBoundingClientRect();
  Object.assign(tourEls.spot.style, {
    left: `${r.left - pad}px`,
    top: `${r.top - pad}px`,
    width: `${r.width + pad * 2}px`,
    height: `${r.height + pad * 2}px`,
  });

  // Place the tip beside the target where there is room: below, above, right, then left.
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  const spots = [
    {
      left: r.left,
      top: r.bottom + pad + margin,
      fits: r.bottom + pad + margin + h < innerHeight,
    },
    {
      left: r.left,
      top: r.top - pad - margin - h,
      fits: r.top - pad - margin - h > 0,
    },
    {
      left: r.right + pad + margin,
      top: r.top,
      fits: r.right + pad + margin + w < innerWidth,
    },
    {
      left: r.left - pad - margin - w,
      top: r.top,
      fits: r.left - pad - margin - w > 0,
    },
  ];
  const spot = spots.find((s) => s.fits) || {
    left: (innerWidth - w) / 2,
    top: innerHeight - h - margin,
  };
  tip.style.left = `${Math.min(Math.max(margin, spot.left), innerWidth - w - margin)}px`;
  tip.style.top = `${Math.min(Math.max(margin, spot.top), innerHeight - h - margin)}px`;
}

tourEls.skip.addEventListener("click", endTour);
tourEls.back.addEventListener(
  "click",
  () => tourIndex > 0 && showTourStep(tourIndex - 1),
);
tourEls.next.addEventListener("click", () =>
  tourIndex < TOUR_STEPS.length - 1 ? showTourStep(tourIndex + 1) : endTour(),
);
// Capture phase so the tour's keys win over the app's own Escape handler.
document.addEventListener(
  "keydown",
  (e) => {
    if (tourIndex < 0) return;
    if (e.key === "Escape") endTour();
    else if (e.key === "ArrowRight" || e.key === "Enter") tourEls.next.click();
    else if (e.key === "ArrowLeft") tourEls.back.click();
    else return;
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);
window.addEventListener("resize", positionTour);

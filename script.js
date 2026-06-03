const TOTAL_BOXES = QUESTIONS.length;
const selectedBoxes = new Set();
const revealedAnswers = new Set();
const passClickCounts = new Map();
let activeQuestion = null;

let timerDuration = 60;
let timeLeft = 60;
let timerInterval = null;
let isTimedOut = false;
let audioCtx = null;

function getAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function playComedyBeep(ctx, start, freq, duration, volume = 0.18, type = "square") {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.connect(gain);
  gain.connect(ctx.destination);
  const end = start + duration;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  osc.start(start);
  osc.stop(end + 0.05);
}

function playSlideWhistle(ctx, start, duration, fromFreq, toFreq, volume = 0.16) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(fromFreq, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(toFreq, 40), start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.05);
  gain.gain.linearRampToValueAtTime(volume * 0.85, start + duration * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

function playSadTrombone(ctx, start) {
  const notes = [349.23, 329.63, 311.13, 293.66, 277.18];
  notes.forEach((freq, i) => {
    const t = start + i * 0.38;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    osc.connect(gain);
    gain.connect(ctx.destination);
    const dur = 0.34;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.04);
    gain.gain.setValueAtTime(0.1, t + dur * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  });
}

function playTimeoutAlarm() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const t0 = ctx.currentTime;

  playSlideWhistle(ctx, t0, 0.55, 280, 1200, 0.14);
  playSlideWhistle(ctx, t0 + 0.5, 0.7, 1400, 180, 0.17);

  playComedyBeep(ctx, t0 + 1.35, 523, 0.12, 0.2);
  playComedyBeep(ctx, t0 + 1.52, 392, 0.12, 0.2);
  playComedyBeep(ctx, t0 + 1.69, 311, 0.12, 0.2);

  playSadTrombone(ctx, t0 + 2.0);

  const boings = [880, 1047, 784, 1175, 659, 988, 523];
  boings.forEach((freq, i) => {
    playComedyBeep(ctx, t0 + 3.95 + i * 0.11, freq, 0.09, 0.15, "triangle");
  });

  playComedyBeep(ctx, t0 + 4.85, 110, 0.55, 0.22, "sawtooth");
  playComedyBeep(ctx, t0 + 5.05, 90, 0.45, 0.2, "square");
}

document.addEventListener(
  "click",
  () => getAudioContext(),
  { once: true, capture: true }
);

const OPTION_LABELS = ["A", "B", "C", "D"];

const GROUP_COUNT = 5;
const GROUP_NAMES = ["Group 1", "Group 2", "Group 3", "Group 4", "Group 5"];
const groupScores = Array(GROUP_COUNT).fill(0);

function getCorrectAnswerText(num) {
  const data = QUESTIONS[num - 1];
  return `${OPTION_LABELS[data.correct]}. ${data.options[data.correct]}`;
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function clearTimeOut() {
  isTimedOut = false;
  const msg = document.getElementById("timeoutMsg");
  msg.hidden = true;
  document.getElementById("timerDisplay").classList.remove("timed-out");
}

function showTimeOut() {
  isTimedOut = true;
  const el = document.getElementById("timerDisplay");
  el.textContent = "TIME OUT";
  el.classList.remove("timer-warn", "timer-low");
  el.classList.add("timed-out");
  document.getElementById("timeoutMsg").hidden = false;
  document.getElementById("questionPanel").classList.add("timed-out-panel");
  playTimeoutAlarm();
}

function updateTimerDisplay() {
  if (isTimedOut) return;
  const el = document.getElementById("timerDisplay");
  el.textContent = timeLeft;
  el.classList.remove("timed-out");
  el.classList.toggle("timer-warn", timeLeft <= 10 && timeLeft > 5);
  el.classList.toggle("timer-low", timeLeft <= 5);
}

function runCountdown(seconds) {
  stopTimer();
  clearTimeOut();
  document.getElementById("questionPanel").classList.remove("timed-out-panel");
  timeLeft = seconds;
  updateTimerDisplay();

  timerInterval = setInterval(() => {
    timeLeft -= 1;
    updateTimerDisplay();
    if (timeLeft <= 0) {
      stopTimer();
      showTimeOut();
    }
  }, 1000);
}

function startTimer() {
  runCountdown(timerDuration);
}

function updatePassBtnState() {
  const btn = document.getElementById("passBtn");
  if (!activeQuestion) {
    btn.textContent = "Pass → 30s";
    btn.disabled = true;
    return;
  }
  const count = passClickCounts.get(activeQuestion) || 0;
  if (count === 0) {
    btn.textContent = "Pass → 30s";
    btn.disabled = false;
  } else if (count === 1) {
    btn.textContent = "Pass → 15s";
    btn.disabled = false;
  } else {
    btn.textContent = "Pass Used";
    btn.disabled = true;
  }
}

function setTimerDuration(sec) {
  timerDuration = sec;
  document.querySelectorAll(".btn-timer").forEach((btn) => {
    btn.classList.toggle("active", parseInt(btn.dataset.sec, 10) === sec);
  });
  if (activeQuestion && (isTimedOut || (passClickCounts.get(activeQuestion) || 0) === 0)) {
    startTimer();
  } else if (!activeQuestion) {
    timeLeft = sec;
    updateTimerDisplay();
  }
}

function handlePassClick() {
  if (!activeQuestion) return;

  const num = activeQuestion;
  const count = passClickCounts.get(num) || 0;

  if (count === 0) {
    passClickCounts.set(num, 1);
    runCountdown(30);
  } else if (count === 1) {
    passClickCounts.set(num, 2);
    runCountdown(15);
  }

  updatePassBtnState();
}

function syncBoxState(num, el) {
  el.classList.remove("answered-correct", "answered-wrong");
  if (revealedAnswers.has(num)) {
    el.classList.add("answered-correct");
  }
}

function updateAnswerUI(num) {
  const btn = document.getElementById("showAnswerBtn");
  const answerEl = document.getElementById("answerText");

  if (!num) {
    btn.hidden = true;
    answerEl.hidden = true;
    return;
  }

  if (revealedAnswers.has(num)) {
    btn.hidden = true;
    answerEl.textContent = getCorrectAnswerText(num);
    answerEl.hidden = false;
  } else {
    btn.hidden = false;
    answerEl.hidden = true;
    answerEl.textContent = "";
  }
}

function renderBoxes() {
  const grid = document.getElementById("boxGrid");

  for (let i = 1; i <= TOTAL_BOXES; i++) {
    const box = document.createElement("button");
    box.type = "button";
    box.className = "quiz-box";
    box.dataset.number = i;
    box.textContent = i;
    box.style.animationDelay = `${(i % 15) * 18}ms`;
    box.setAttribute("aria-label", `Question ${i}`);
    box.addEventListener("click", () => toggleBox(i, box));
    grid.appendChild(box);
  }
}

function setActiveBoxHighlight(num) {
  document.querySelectorAll(".quiz-box.active-q").forEach((box) => {
    box.classList.remove("active-q");
  });
  if (num) {
    document.querySelector(`.quiz-box[data-number="${num}"]`)?.classList.add("active-q");
  }
}

function showQuestion(num) {
  activeQuestion = num;
  passClickCounts.set(num, 0);
  clearTimeOut();
  document.getElementById("questionPanel").classList.remove("timed-out-panel");
  document.getElementById("questionBadge").textContent = `Q ${num}`;
  document.getElementById("questionText").textContent = QUESTIONS[num - 1].q;
  updateAnswerUI(num);
  setActiveBoxHighlight(num);
  document.getElementById("questionPanel").classList.add("active");
  updatePassBtnState();
  startTimer();
}

function revealAnswer(num) {
  if (!num || revealedAnswers.has(num)) return;

  revealedAnswers.add(num);
  passClickCounts.delete(num);

  const box = document.querySelector(`.quiz-box[data-number="${num}"]`);
  if (box) {
    if (!selectedBoxes.has(num)) {
      selectedBoxes.add(num);
      box.classList.add("selected");
    }
    syncBoxState(num, box);
  }

  stopTimer();
  clearTimeOut();
  document.getElementById("questionPanel").classList.remove("timed-out-panel");
  updateAnswerUI(num);
  updatePassBtnState();
  updateStats();
}

function toggleBox(num, el) {
  if (selectedBoxes.has(num)) {
    selectedBoxes.delete(num);
    el.classList.remove("selected");
  } else {
    selectedBoxes.add(num);
    el.classList.add("selected");
  }
  showQuestion(num);
  updateStats();
}

function updateStats() {
  const count = selectedBoxes.size;
  const pct = Math.round((count / TOTAL_BOXES) * 100);

  document.getElementById("selectedCount").textContent = count;
  document.getElementById("totalCount").textContent = TOTAL_BOXES;
  document.getElementById("progressFill").style.width = `${pct}%`;
  document.getElementById("progressLabel").textContent = `${pct}%`;
}

function changeGroupScore(groupIndex, delta) {
  groupScores[groupIndex] = Math.max(0, groupScores[groupIndex] + delta);
  renderScoreboard();
}

function createMarkButton(name, groupIndex, label, delta, className) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `btn-mark ${className}`;
  btn.textContent = label;
  btn.setAttribute("aria-label", `${name} ${label} mark${Math.abs(delta) === 1 ? "" : "s"}`);
  btn.addEventListener("click", () => changeGroupScore(groupIndex, delta));
  return btn;
}

function renderScoreboard() {
  const grid = document.getElementById("scoreboardGrid");
  grid.innerHTML = "";
  const maxScore = Math.max(...groupScores);

  GROUP_NAMES.forEach((name, i) => {
    const card = document.createElement("div");
    card.className = `score-card score-card-${i}`;
    if (groupScores[i] === maxScore && maxScore > 0) {
      card.classList.add("leading");
    }

    const head = document.createElement("div");
    head.className = "score-card-head";

    const label = document.createElement("span");
    label.className = "score-card-name";
    label.textContent = name;

    const value = document.createElement("span");
    value.className = "score-card-value";
    value.textContent = groupScores[i];
    value.setAttribute("aria-live", "polite");

    head.appendChild(label);
    head.appendChild(value);

    const actions = document.createElement("div");
    actions.className = "score-card-actions";
    actions.append(
      createMarkButton(name, i, "+10", 10, "btn-mark-plus-xl"),
      createMarkButton(name, i, "−10", -10, "btn-mark-minus-xl")
    );

    card.append(head, actions);
    grid.appendChild(card);
  });
}

document.querySelectorAll(".btn-timer").forEach((btn) => {
  btn.addEventListener("click", () => setTimerDuration(parseInt(btn.dataset.sec, 10)));
});

document.getElementById("passBtn").addEventListener("click", handlePassClick);
document.getElementById("showAnswerBtn").addEventListener("click", () => {
  if (activeQuestion) revealAnswer(activeQuestion);
});

renderBoxes();
renderScoreboard();
updateTimerDisplay();
updatePassBtnState();
updateStats();

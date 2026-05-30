const TOTAL_BOXES = QUESTIONS.length;
const selectedBoxes = new Set();
const userAnswers = new Map();
const passClickCounts = new Map();
let activeQuestion = null;

let timerDuration = 60;
let timeLeft = 60;
let timerInterval = null;
let isTimedOut = false;

const OPTION_LABELS = ["A", "B", "C", "D"];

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
  if (userAnswers.has(num)) {
    const isCorrect = userAnswers.get(num) === QUESTIONS[num - 1].correct;
    el.classList.add(isCorrect ? "answered-correct" : "answered-wrong");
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

function renderOptions(num) {
  const optionsGrid = document.getElementById("optionsGrid");
  optionsGrid.innerHTML = "";

  const data = QUESTIONS[num - 1];
  const savedAnswer = userAnswers.get(num);

  data.options.forEach((text, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";
    btn.dataset.index = index;

    const label = document.createElement("span");
    label.className = "option-label";
    label.textContent = OPTION_LABELS[index];

    const optionText = document.createElement("span");
    optionText.className = "option-text";
    optionText.textContent = text;

    btn.appendChild(label);
    btn.appendChild(optionText);

    if (savedAnswer !== undefined) {
      if (index === savedAnswer) btn.classList.add("picked");
      if (index === data.correct) btn.classList.add("correct");
      else if (index === savedAnswer) btn.classList.add("wrong");
    }

    btn.addEventListener("click", () => selectOption(num, index));
    optionsGrid.appendChild(btn);
  });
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
  renderOptions(num);
  setActiveBoxHighlight(num);
  document.getElementById("questionPanel").classList.add("active");
  updatePassBtnState();
  startTimer();
}

function selectOption(num, index) {
  userAnswers.set(num, index);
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
  renderOptions(num);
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

document.querySelectorAll(".btn-timer").forEach((btn) => {
  btn.addEventListener("click", () => setTimerDuration(parseInt(btn.dataset.sec, 10)));
});

document.getElementById("passBtn").addEventListener("click", handlePassClick);

renderBoxes();
updateTimerDisplay();
updatePassBtnState();
updateStats();

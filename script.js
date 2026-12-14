const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const resultDurationMs = 5000;
let roundTimer;

const state = {
  players: ["Player One", "Player Two"],
  marks: ["X", "O"],
  current: 0,
  board: Array(9).fill(null),
  scores: [0, 0],
  round: 1,
  sound: true,
  locked: false,
};

const wins = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const screen = (id) => {
  $$(".screen").forEach((item) => item.classList.remove("active"));
  $(id).classList.add("active");
};

function showMark(mark) { return mark === "X" ? "✕" : "○"; }
function safeName(value, fallback) { return value.trim().replace(/\s+/g, " ").slice(0, 16) || fallback; }

function tone(frequency, duration, type = "sine", volume = 0.05, delay = 0) {
  if (!state.sound) return;
  try {
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, context.currentTime + delay);
    gain.gain.setValueAtTime(0.0001, context.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(volume, context.currentTime + delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + delay + duration);
    oscillator.connect(gain).connect(context.destination); oscillator.start(context.currentTime + delay); oscillator.stop(context.currentTime + delay + duration + .02);
  } catch (_) { /* sound is optional */ }
}

function playMoveSound(mark) { tone(mark === "X" ? 410 : 560, .13, "triangle", .045); }
function playDrawSound() { tone(330, .12, "triangle", .04); tone(280, .22, "triangle", .04, .11); }
function playBackground() {
  if (!state.sound) return;
  const music = $("#gameMusic");
  music.volume = .22;
  music.play().catch(() => {});
}
function stopBackground() { const music = $("#gameMusic"); music.pause(); music.currentTime = 0; }
function stopCheer() { const cheer = $("#winnerCheer"); cheer.pause(); cheer.currentTime = 0; }

function updateSetupPreviews() {
  $("#previewOne").textContent = showMark(state.marks[0]);
  $("#previewTwo").textContent = showMark(state.marks[1]);
  $$(".symbol-choice").forEach((button) => button.classList.toggle("selected", button.dataset.symbol === state.marks[0]));
}

function updateGameUI() {
  const current = state.current;
  $("#turnAvatar").textContent = showMark(state.marks[current]);
  $("#turnAvatar").className = `turn-avatar ${current === 0 ? "coral" : "violet"}`;
  $("#turnLabel").textContent = `${state.players[current].toUpperCase()}'S TURN`;
  $("#turnName").textContent = `${state.players[current]}, make your move`;
  $("#scoreOneMark").textContent = showMark(state.marks[0]);
  $("#scoreTwoMark").textContent = showMark(state.marks[1]);
  $("#scoreOneName").textContent = state.players[0];
  $("#scoreTwoName").textContent = state.players[1];
  $("#scoreOne").textContent = state.scores[0];
  $("#scoreTwo").textContent = state.scores[1];
  $("#roundNumber").textContent = String(state.round).padStart(2, "0");
}

function clearBoard() {
  state.board = Array(9).fill(null); state.current = (state.round - 1) % 2; state.locked = false;
  $$(".cell").forEach((cell, i) => {
    cell.textContent = ""; cell.disabled = false; cell.className = "cell";
    cell.setAttribute("aria-label", `Empty cell ${i + 1}`);
  });
  $("#winLine").className = "win-line";
  updateGameUI();
}

function winningCombo() { return wins.find((combo) => combo.every((index) => state.board[index] === state.marks[state.current])); }

function showWinLine(combo) {
  const board = $("#board"); const line = $("#winLine");
  const first = $(`.cell[data-cell="${combo[0]}"]`).getBoundingClientRect();
  const last = $(`.cell[data-cell="${combo[2]}"]`).getBoundingClientRect();
  const bounds = board.getBoundingClientRect();
  const x1 = first.left + first.width / 2 - bounds.left, y1 = first.top + first.height / 2 - bounds.top;
  const x2 = last.left + last.width / 2 - bounds.left, y2 = last.top + last.height / 2 - bounds.top;
  const length = Math.hypot(x2 - x1, y2 - y1);
  line.style.width = `${length}px`; line.style.left = `${x1}px`; line.style.top = `${y1}px`;
  line.style.setProperty("--line-angle", `${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI}deg`);
  line.classList.add("show");
}

function finishRound(winner, combo) {
  state.locked = true; $$(".cell").forEach((cell) => cell.disabled = true);
  if (winner !== null) {
    combo.forEach((index) => $(`.cell[data-cell="${index}"]`).classList.add("winner"));
    showWinLine(combo); state.scores[winner] += 1;
  } else playDrawSound();
  roundTimer = setTimeout(() => showResult(winner), winner === null ? 550 : 1000);
}

function placeMark(event) {
  const cell = event.currentTarget; const index = Number(cell.dataset.cell);
  if (state.locked || state.board[index]) return;
  const mark = state.marks[state.current];
  state.board[index] = mark; cell.textContent = showMark(mark); cell.classList.add(mark.toLowerCase(), "marked"); cell.disabled = true;
  cell.setAttribute("aria-label", `${mark} in cell ${index + 1}`); playMoveSound(mark);
  const combo = winningCombo();
  if (combo) { finishRound(state.current, combo); return; }
  if (state.board.every(Boolean)) { finishRound(null); return; }
  state.current = state.current === 0 ? 1 : 0; updateGameUI();
}

function showResult(winner) {
  const resultScreen = $("#resultScreen");
  stopBackground();
  $("#resultScoreOne").textContent = state.scores[0]; $("#resultScoreTwo").textContent = state.scores[1];
  if (winner === null) {
    resultScreen.classList.add("draw");
    $("#resultKicker").textContent = "ROUND COMPLETE";
    $("#winnerText").textContent = "Neither of you gave an inch.";
    $("#winnerMark").textContent = "↔"; $("#winnerMark").className = "winner-mark violet";
  } else {
    resultScreen.classList.remove("draw");
    $("#resultKicker").textContent = "THE CARNIVAL CHEERS FOR";
    $("#winnerName").textContent = state.players[winner];
    $("#winnerText").textContent = "wins this round!";
    $("#winnerMark").textContent = showMark(state.marks[winner]);
    $("#winnerMark").className = `winner-mark ${winner === 0 ? "coral" : "violet"}`;
    if (state.sound) { const cheer = $("#winnerCheer"); cheer.currentTime = 0; cheer.play().catch(() => {}); }
  }
  screen("#resultScreen"); burstConfetti();
  roundTimer = setTimeout(returnHome, resultDurationMs);
}

function burstConfetti() {
  const canvas = $("#confettiCanvas"), context = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect(); const ratio = window.devicePixelRatio || 1;
  canvas.width = rect.width * ratio; canvas.height = rect.height * ratio; context.scale(ratio, ratio);
  const colors = ["#ff6e72", "#7568e8", "#ffca5d", "#52c6b8", "#ff9f54"];
  const pieces = Array.from({ length: 115 }, () => ({ x: rect.width / 2 + (Math.random() - .5) * 80, y: rect.height * .17 + Math.random() * 40, size: 5 + Math.random() * 6, color: colors[Math.floor(Math.random() * colors.length)], vx: (Math.random() - .5) * 8, vy: -2 - Math.random() * 6, gravity: .11 + Math.random() * .05, rotation: Math.random() * 6.2, spin: (Math.random() - .5) * .25 }));
  let frame = 0;
  function draw() {
    context.clearRect(0, 0, rect.width, rect.height);
    pieces.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += p.gravity; p.rotation += p.spin; context.save(); context.translate(p.x, p.y); context.rotate(p.rotation); context.fillStyle = p.color; context.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * .66); context.restore(); });
    frame += 1; if (frame < 150) requestAnimationFrame(draw); else context.clearRect(0, 0, rect.width, rect.height);
  } draw();
}

$("#playerForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.players[0] = safeName($("#playerOne").value, "Player One");
  state.players[1] = safeName($("#playerTwo").value, "Player Two");
  $("#playerOne").value = state.players[0]; $("#playerTwo").value = state.players[1];
  stopCheer(); state.scores = [0, 0]; state.round = 1; clearBoard(); screen("#gameScreen"); playBackground(); tone(530, .1, "triangle", .04);
});

$$(".symbol-choice").forEach((button) => button.addEventListener("click", () => {
  state.marks = button.dataset.symbol === "X" ? ["X", "O"] : ["O", "X"]; updateSetupPreviews(); tone(500, .08, "triangle", .035);
}));
$$(".cell").forEach((cell) => cell.addEventListener("click", placeMark));
$("#resetRound").addEventListener("click", () => {
  if (state.locked) return returnHome();
  clearBoard();
  tone(360, .1, "triangle", .035);
});
function returnHome() {
  clearTimeout(roundTimer);
  stopBackground();
  stopCheer();
  if (state.locked) {
    $("#playerForm").reset();
    state.players = [$("#playerOne").value, $("#playerTwo").value];
    state.marks = ["X", "O"];
    updateSetupPreviews();
    $("#winnerName").textContent = "";
    $("#resultScoreOne").textContent = $("#resultScoreTwo").textContent = "0";
  }
  state.scores = [0, 0];
  state.round = 1;
  clearBoard();
  screen("#setupScreen");
}
$("#playAgain").addEventListener("click", returnHome);
$("#backToSetup").addEventListener("click", returnHome);
$("#soundButton").addEventListener("click", () => {
  state.sound = !state.sound;
  $("#soundButton").classList.toggle("sound-on", state.sound);
  $("#soundButton span").textContent = state.sound ? "♬" : "♩";
  if (!state.sound) { $("#winnerCheer").pause(); $("#gameMusic").pause(); }
  else { if ($("#gameScreen").classList.contains("active")) playBackground(); tone(600, .08, "triangle", .035); }
});

updateSetupPreviews();

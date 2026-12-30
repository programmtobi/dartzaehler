// Oberfläche der Handy-App
"use strict";

const $ = (id) => document.getElementById(id);
const MAX_PLAYERS = 6;
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* privater Modus */ } },
};

let game = null;

// ---------- Zahlenfeld ----------
let mult = 1; // 1 = Single, 2 = Double, 3 = Triple; gilt nur für den nächsten Pfeil
const numberKeys = [];

function enter(dart) {
  mult = 1;
  game.throwDart(dart);
  update();
}

for (let n = 1; n <= 20; n++) {
  const key = document.createElement("button");
  key.className = "key";
  key.onclick = () => enter(makeDart(mult, n));
  $("numbers").append(key);
  numberKeys.push(key);
}
$("bull").onclick = () => enter(makeDart(mult, 25));
$("miss").onclick = () => enter(MISS);

const multKeys = [...document.querySelectorAll(".mult")];
for (const key of multKeys) {
  key.onclick = () => {
    const m = Number(key.dataset.mult);
    mult = mult === m ? 1 : m; // nochmal drücken = wieder Single
    renderPad();
  };
}

function renderPad() {
  const locked = game.turnComplete;
  $("pad").dataset.mult = mult;
  numberKeys.forEach((key, i) => {
    key.textContent = ["", "", "D", "T"][mult] + (i + 1);
    key.disabled = locked;
  });
  $("bull").textContent = mult === 2 ? "BULL" : "25";
  $("bull").disabled = locked || mult === 3; // Triple 25 gibt es nicht
  $("miss").disabled = locked;
  for (const key of multKeys) {
    key.setAttribute("aria-pressed", String(Number(key.dataset.mult) === mult));
    key.disabled = locked;
  }
}

// ---------- Anzeige ----------
function element(cls, text) {
  const el = document.createElement("div");
  el.className = cls;
  el.textContent = text;
  return el;
}

function renderPlayers() {
  const { players, current } = game.state;
  const box = $("players");
  box.classList.toggle("many", players.length > 3);
  box.style.gridTemplateColumns = `repeat(${players.length > 4 ? 3 : players.length}, minmax(0, 1fr))`;
  box.replaceChildren(...players.map((p, i) => {
    const card = element("player" + (i === current ? " active" : ""), "");
    if (i === current) card.setAttribute("aria-current", "true");
    const avg = average(p).toFixed(1).replace(".", ",");
    const legs = players.length > 2 ? `L ${p.legs}` : `Legs ${p.legs}`;
    card.append(element("name", p.name), element("rest", p.rest), element("stats", `Ø ${avg}  ${legs}`));
    return card;
  }));
}

/** Finish-Empfehlung für die restlichen Pfeile der Aufnahme, sonst null. */
function currentHint() {
  if (game.turnComplete || game.needsDouble) return null;
  return finishHint(game.player.rest, 3 - game.state.turn.darts.length, game.state.doubleOut);
}

function renderTurn() {
  const { darts } = game.state.turn;
  const hint = currentHint() || [];
  document.querySelectorAll("#turn .slot").forEach((slot, i) => {
    const tip = darts[i] ? undefined : hint[i - darts.length];
    slot.textContent = darts[i] ? darts[i].label : tip || "";
    slot.classList.toggle("hint", Boolean(tip));
    slot.classList.toggle("filled", Boolean(darts[i]));
    slot.classList.toggle("ignored", Boolean(darts[i] && darts[i].ignored));
  });
  $("total").textContent = game.turnTotal;
}

function renderMessage() {
  const s = game.state;
  let text = "", strong = true;
  if (s.winner !== null) text = `${s.players[s.winner].name} gewinnt das Leg!`;
  else if (s.turn.bust) text = `Überworfen, zurück auf ${game.player.rest}`;
  else if (game.needsDouble) {
    strong = false;
    text = "Zum Start ein Double treffen";
  } else {
    strong = false;
    if (currentHint()) text = "Finish-Empfehlung";
  }
  $("message").textContent = text;
  $("message").classList.toggle("strong", strong);
}

function update() {
  const s = game.state;
  renderPlayers();
  renderTurn();
  renderMessage();
  renderPad();
  $("undo").disabled = !game.history.length;
  $("next").disabled = !s.turn.darts.length;
  $("next").textContent = s.winner !== null ? "Nächstes Leg" : "Weiter";
  $("next").classList.toggle("primary", game.turnComplete);
  store.set("dart.game", game.save());
}

$("undo").onclick = () => { mult = 1; game.undo(); update(); };
$("next").onclick = () => {
  mult = 1;
  if (game.state.winner !== null) game.newLeg(); else game.nextPlayer();
  update();
};
$("menu").onclick = () => showSetup();

// ---------- Neues Spiel ----------
function nameRows() { return [...document.querySelectorAll("#names input")]; }

function refreshNames() {
  const rows = nameRows();
  rows.forEach((input, i) => {
    input.placeholder = `Spieler ${i + 1}`;
    input.setAttribute("aria-label", `Name Spieler ${i + 1}`);
    input.nextElementSibling.disabled = rows.length === 1;
    input.nextElementSibling.setAttribute("aria-label", `Spieler ${i + 1} entfernen`);
  });
  $("addPlayer").disabled = rows.length >= MAX_PLAYERS;
}

function addName(name = "") {
  const row = element("nameRow", "");
  const input = document.createElement("input");
  Object.assign(input, { type: "text", className: "text", value: name, maxLength: 20, autocomplete: "off" });
  input.setAttribute("autocorrect", "off");
  const remove = document.createElement("button");
  remove.textContent = "×";
  remove.onclick = () => { row.remove(); refreshNames(); };
  row.append(input, remove);
  $("names").append(row);
  refreshNames();
  return input;
}

const getChoice = (name) => document.querySelector(`input[name=${name}]:checked`).value;
const setChoice = (name, value) => {
  document.querySelector(`input[name=${name}][value="${value}"]`).checked = true;
};

function refreshCustom() {
  $("customBox").hidden = getChoice("start") !== "custom";
  $("customError").textContent = "";
}
for (const radio of document.querySelectorAll("input[name=start]")) {
  radio.onchange = () => {
    refreshCustom();
    if (radio.value === "custom") $("custom").focus();
  };
}
$("custom").oninput = () => { $("customError").textContent = ""; };

/** Gewählte Startpunkte oder null bei ungültiger Eingabe. */
function chosenStart() {
  const choice = getChoice("start");
  if (choice !== "custom") return Number(choice);
  const text = $("custom").value.trim();
  return /^\d{1,4}$/.test(text) && Number(text) >= 2 ? Number(text) : null;
}

function showSetup() {
  let last = null;
  try { last = JSON.parse(store.get("dart.setup")); } catch { /* Standardwerte */ }
  last = last || { names: ["", ""], start: 501, doubleOut: true, doubleIn: false };
  $("names").replaceChildren();
  last.names.forEach((n) => addName(n));
  const preset = last.start === 301 || last.start === 501;
  setChoice("start", preset ? String(last.start) : "custom");
  $("custom").value = preset ? "" : last.start;
  refreshCustom();
  setChoice("in", last.doubleIn ? "double" : "any");
  setChoice("out", last.doubleOut ? "double" : "any");
  $("back").hidden = !game;
  $("play").hidden = true;
  $("setup").hidden = false;
}

function showPlay() {
  $("setup").hidden = true;
  $("play").hidden = false;
  update();
  keepAwake();
}

$("addPlayer").onclick = () => addName().focus();
$("back").onclick = showPlay;
$("start").onclick = () => {
  const names = nameRows().map((input) => input.value.trim());
  const start = chosenStart();
  if (start === null) {
    $("customError").textContent = "Bitte eine Zahl von 2 bis 9999 eingeben.";
    $("custom").focus();
    return;
  }
  const doubleOut = getChoice("out") === "double";
  const doubleIn = getChoice("in") === "double";
  store.set("dart.setup", JSON.stringify({ names, start, doubleOut, doubleIn }));
  mult = 1;
  game = new Game(names.map((n, i) => n || `Spieler ${i + 1}`), start, doubleOut, doubleIn);
  showPlay();
};

// ---------- Bildschirm anlassen und Offline-Betrieb (beides nur über https möglich) ----------
let wakeLock = null;
async function keepAwake() {
  if (!navigator.wakeLock || (wakeLock && !wakeLock.released) || $("play").hidden) return;
  try { wakeLock = await navigator.wakeLock.request("screen"); } catch { /* nicht erlaubt */ }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) keepAwake(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

// ---------- Start ----------
try {
  const saved = store.get("dart.game");
  if (saved) game = Game.load(saved);
} catch { game = null; }
if (game) showPlay(); else showSetup();

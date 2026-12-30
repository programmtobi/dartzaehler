// Spiellogik der Handy-App. Regeln wie in der Laptop-App (Dartscheibe/game.py), ohne Oberfläche.
"use strict";

const MISS = { label: "0", value: 0, mult: 0 };

function makeDart(mult, seg) {
  if (seg === 25) return mult === 2 ? { label: "BULL", value: 50, mult: 2 } : { label: "25", value: 25, mult: 1 };
  return { label: ["", "", "D", "T"][mult] + seg, value: mult * seg, mult };
}

class Game {
  constructor(names, start = 501, doubleOut = true, doubleIn = false) {
    this.state = {
      start, doubleOut, doubleIn,
      players: names.map((name) => ({ name, rest: start, legs: 0, thrown: 0, points: 0, opened: false })),
      current: 0,
      starter: 0,
      turn: Game.newTurn(start),
      winner: null, // Index des Gewinners
    };
    this.history = [];
  }

  static newTurn(start) { return { darts: [], start, bust: false, checkout: false, opened: false }; }

  static load(text) {
    const data = JSON.parse(text);
    const game = Object.create(Game.prototype);
    game.state = data.state;
    game.history = data.history;
    return game;
  }

  save() { return JSON.stringify({ state: this.state, history: this.history }); }

  get player() { return this.state.players[this.state.current]; }
  get turnTotal() { return this.state.turn.darts.reduce((sum, d) => sum + d.value, 0); }
  get turnComplete() {
    const t = this.state.turn;
    return t.bust || t.checkout || t.darts.length >= 3;
  }

  /** Double-Start: true, solange der Spieler noch kein Double getroffen hat. */
  get needsDouble() { return Boolean(this.state.doubleIn && !this.player.opened); }

  _remember() { this.history.push(JSON.stringify(this.state)); }

  undo() {
    if (!this.history.length) return false;
    this.state = JSON.parse(this.history.pop());
    return true;
  }

  /** Pfeil verbuchen: "ok", "bust", "checkout" oder "ignored". */
  throwDart(dart) {
    const s = this.state;
    if (s.winner !== null || this.turnComplete) return "ignored";
    this._remember();
    const p = this.player;
    if (this.needsDouble) {
      if (dart.mult === 2) p.opened = s.turn.opened = true;
      else dart = { ...dart, value: 0, ignored: true }; // zählt noch nicht
    }
    s.turn.darts.push(dart);
    p.thrown += 1;
    const rest = p.rest - dart.value;

    if (rest < 0 || (s.doubleOut && (rest === 1 || (rest === 0 && dart.mult !== 2)))) {
      s.turn.bust = true;
      p.points -= s.turn.start - p.rest; // Punkte der Aufnahme zurücknehmen
      p.rest = s.turn.start;
      if (s.turn.opened) p.opened = false; // auch das Start-Double verfällt
      return "bust";
    }
    p.rest = rest;
    p.points += dart.value;
    if (rest === 0) {
      s.turn.checkout = true;
      s.winner = s.current;
      p.legs += 1;
      return "checkout";
    }
    return "ok";
  }

  nextPlayer() {
    const s = this.state;
    if (s.winner !== null || !s.turn.darts.length) return false;
    this._remember();
    // Nicht geworfene Pfeile zählen für den Average mit
    if (!s.turn.bust) this.player.thrown += 3 - s.turn.darts.length;
    s.current = (s.current + 1) % s.players.length;
    s.turn = Game.newTurn(this.player.rest);
    return true;
  }

  /** Nächstes Leg, der Anwurf wechselt reihum. */
  newLeg() {
    const s = this.state;
    this._remember();
    for (const p of s.players) { p.rest = s.start; p.thrown = 0; p.points = 0; p.opened = false; }
    s.starter = (s.starter + 1) % s.players.length;
    s.current = s.starter;
    s.turn = Game.newTurn(s.start);
    s.winner = null;
  }
}

function average(player) { return player.thrown ? 3 * player.points / player.thrown : 0; }

// ---------- Finish-Tabelle (Double-Out) ----------
// Rest und empfohlene Pfeile. Gerade Zahlen bis 40 fehlen: dort direkt das Double.
const FINISH_TABLE = new Map(`
  170 T20 T20 BULL|167 T20 T19 BULL|164 T20 T18 BULL|161 T20 T17 BULL|160 T20 T20 D20|
  158 T20 T20 D19|157 T20 T19 D20|156 T20 T20 D18|155 T20 T19 D19|154 T20 T18 D20|
  153 T20 T19 D18|152 T20 T20 D16|151 T20 T17 D20|150 T20 T18 D18|149 T20 T19 D16|
  148 T20 T20 D14|147 T20 T17 D18|146 T20 T18 D16|145 T20 T19 D14|144 T20 T20 D12|
  143 T20 T17 D16|142 T20 T14 D20|141 T20 T19 D12|140 T20 T20 D10|139 T20 T13 D20|
  138 T20 T18 D12|137 T20 T19 D10|136 T20 T20 D8|135 T20 T17 D12|134 T20 T14 D16|
  133 T20 T19 D8|132 T20 T16 D12|131 T20 T13 D16|130 T20 T20 D5|129 T19 T16 D12|
  128 T18 T14 D16|127 T20 T17 D8|126 T19 T19 D6|125 T20 T19 D4|124 T20 T16 D8|
  123 T19 T16 D9|122 T18 T18 D7|121 T20 T11 D14|120 T20 20 D20|119 T19 T12 D13|
  118 T20 18 D20|117 T20 17 D20|116 T20 16 D20|115 T20 15 D20|114 T20 14 D20|
  113 T20 13 D20|112 T20 12 D20|111 T20 11 D20|110 T20 10 D20|109 T20 9 D20|
  108 T20 16 D16|107 T19 10 D20|106 T20 6 D20|105 T20 5 D20|104 T18 10 D20|
  103 T19 6 D20|102 T20 10 D16|101 T17 10 D20|100 T20 D20|99 T19 10 D16|
  98 T20 D19|97 T19 D20|96 T20 D18|95 T19 D19|94 T18 D20|93 T19 D18|92 T20 D16|
  91 T17 D20|90 T18 D18|89 T19 D16|88 T16 D20|87 T17 D18|86 T18 D16|85 T15 D20|
  84 T20 D12|83 T17 D16|82 T14 D20|81 T19 D12|80 T20 D10|79 T13 D20|78 T18 D12|
  77 T19 D10|76 T20 D8|75 T17 D12|74 T14 D16|73 T19 D8|72 T16 D12|71 T13 D16|
  70 T18 D8|69 T19 D6|68 T20 D4|67 T17 D8|66 T10 D18|65 T19 D4|64 T16 D8|
  63 T13 D12|62 T10 D16|61 T15 D8|60 20 D20|59 19 D20|58 18 D20|57 17 D20|
  56 16 D20|55 15 D20|54 14 D20|53 13 D20|52 12 D20|51 11 D20|50 10 D20|
  49 9 D20|48 16 D16|47 15 D16|46 6 D20|45 13 D16|44 12 D16|43 11 D16|
  42 10 D16|41 9 D16|39 7 D16|37 5 D16|35 3 D16|33 1 D16|31 15 D8|
  29 13 D8|27 11 D8|25 9 D8|23 7 D8|21 5 D8|19 3 D8|17 1 D8|15 7 D4|
  13 5 D4|11 3 D4|9 1 D4|7 3 D2|5 1 D2|3 1 D1|
`.split("|").map((row) => row.trim().split(" ")).filter((row) => row.length > 1)
  .map(([rest, ...path]) => [Number(rest), path]));

/** Empfehlung für den Rest mit den noch übrigen Pfeilen, oder null. */
function finishHint(rest, darts, doubleOut = true) {
  const path = doubleOut && FINISH_TABLE.get(rest);
  if (path && path.length <= darts) return path;
  return checkout(rest, darts, doubleOut); // z. B. 110 mit nur 2 Pfeilen: T20 BULL
}

// ---------- Berechneter Weg, wenn die Tabelle nicht passt ----------
const FAVOURITE_DOUBLES = [20, 16, 18, 12, 10, 8, 4, 14, 6, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1];
const ALL_DARTS = (() => {
  const list = [makeDart(1, 25), makeDart(2, 25)];
  for (let seg = 1; seg <= 20; seg++) for (let m = 1; m <= 3; m++) list.push(makeDart(m, seg));
  return list;
})();

// Je kleiner, desto lieber: Singles vor Triples, hohe Triples und beliebte Doubles zuerst.
function setupCost(d) {
  if (d.label === "BULL") return 9;
  if (d.label === "25") return 4;
  return d.mult === 1 ? 1 + (20 - d.value) / 100 : d.mult === 3 ? 5 + (60 - d.value) / 30 : 8;
}
function finishCost(d, doubleOut) {
  if (d.label === "BULL") return 8;
  if (d.mult === 2) return 3 + FAVOURITE_DOUBLES.indexOf(d.value / 2) / 5;
  return doubleOut ? Infinity : setupCost(d);
}

/** Kürzester Weg auf 0 mit höchstens `darts` Pfeilen, oder null. */
function checkout(rest, darts, doubleOut = true) {
  const best = (left, n) => {
    if (left <= 0 || left > 60 * n) return null;
    let result = null;
    for (const d of ALL_DARTS) {
      let cost, path;
      if (n === 1) {
        if (d.value !== left) continue;
        cost = finishCost(d, doubleOut);
        path = [d.label];
      } else {
        const tail = best(left - d.value, n - 1);
        if (!tail) continue;
        cost = setupCost(d) + tail.cost;
        path = [d.label, ...tail.path];
      }
      if (cost < Infinity && (!result || cost < result.cost)) result = { cost, path };
    }
    return result;
  };
  for (let n = 1; n <= darts; n++) {
    const found = best(rest, n);
    if (found) return found.path;
  }
  return null;
}

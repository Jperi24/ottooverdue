// Written by site/build.py from streamer/web: table-rules.js, slot-engine.js, slot-art.js, reels.js. Do not edit: run the script again.
(() => {
"use strict";
const M = {};
M["table-rules.js"] = (() => {
// Rules of the games that aren't slots. streamer/tables.py holds the same ones, and the tests compare them.
const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const colour = (n) => n === 0 ? "green" : RED.includes(n) ? "red" : "black";
const COVERS = {
  red: [18, (n) => RED.includes(n)], black: [18, (n) => n > 0 && !RED.includes(n)], odd: [18, (n) => n % 2 === 1], even: [18, (n) => n > 0 && n % 2 === 0],
  low: [18, (n) => n > 0 && n < 19], high: [18, (n) => n > 18], first: [12, (n) => n > 0 && n < 13], second: [12, (n) => n > 12 && n < 25], third: [12, (n) => n > 24],
};
const covers = (on, n) => COVERS[on] ? COVERS[on][1](n) : Number(on) === n;
function roulettePay(bets, number) {
  return bets.reduce((t, b) => t + (covers(b.on, number) ? Math.floor(b.stake * 36 / (COVERS[b.on]?.[0] ?? 1)) : 0), 0);
}
function checkBets(bets) {
  for (const b of bets) if (!(COVERS[b.on] || (/^\d{1,2}$/.test(b.on) && Number(b.on) <= 36)) || !Number.isInteger(b.stake) || b.stake < 1) throw new Error(`no such bet: ${JSON.stringify(b)}`);
}

// A slip in Otto's Book: the line it was written at, the stake back on a tie or a game called off, or nothing.
const slipPay = (stake, line, side, winner) => winner === side ? Math.floor(stake * line / 100) : winner === "tie" || winner === "off" ? stake : 0;

// Cards are written like "10H" and "AS".
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const DECK = ["S", "H", "D", "C"].flatMap((s) => RANKS.map((r) => r + s));
function shuffled(cards, randomInt) {
  const d = [...cards];
  for (let i = d.length - 1; i > 0; i--) { const j = randomInt(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
function total(cards) {
  const n = cards.reduce((t, c) => t + Math.min(10, RANKS.indexOf(c.slice(0, -1)) + 1), 0), soft = n <= 11 && cards.some((c) => c[0] === "A");
  return [n + (soft ? 10 : 0), soft];
}
function blackjackPay(bet, player, dealer) {
  const [mine] = total(player), [theirs] = total(dealer), natural = player.length === 2 && mine === 21, beaten = dealer.length === 2 && theirs === 21;
  if (mine > 21) return [0, "bust"];
  if (natural || beaten) return natural && beaten ? [bet, "push"] : natural ? [Math.floor(bet * 5 / 2), "blackjack"] : [0, "lost"];
  if (theirs > 21 || mine > theirs) return [bet * 2, "won"];
  return mine === theirs ? [bet, "push"] : [0, "lost"];
}
const FIRST = ["4", "6", "8", "10", "Q"];
const rank = (card) => { const n = RANKS.indexOf(card.slice(0, -1)) + 1; return n === 1 ? 14 : n; };
const winning = (first, side) => side === "higher" ? 14 - rank(first) : rank(first) - 2;
function higherPay(bet, first, side, second) {
  const gap = rank(second) - rank(first);
  return (side === "higher" ? gap > 0 : gap < 0) ? Math.floor(bet * 12 / winning(first, side)) : 0;
}

// Ten balls, eight rows of pegs. A path is eight steps, 1 for right.
const SLOTS = [28, 4, 1, 0, 1, 0, 1, 4, 28];
const landed = (path) => path.reduce((t, step) => t + step, 0);
const dropPay = (bet, paths) => paths.reduce((t, p) => t + SLOTS[landed(p)] * bet / 10, 0);

const DUCKS = ["Gerald", "Invoice", "Soup", "Brenda", "Late Fee", "Admiral"];
const racePay = (bet, on, order) => order[0] === on ? bet * 57 / 10 : 0;

// Lost Property: six columns of five. Eight or more of one thing anywhere pay and go, the rest fall, and each fall is worth more.
const RISING = [1, 2, 3, 5, 8, 10];
const heap = (n) => n >= 12 ? 160 : n >= 10 ? 10 : n >= 8 ? 2 : 0;        // tenths of the bet
function tumble(bet, next) {
  let pay = 0; const steps = [], grid = Array.from({ length: 6 }, (_, c) => Array.from({ length: 5 }, () => next(c)));     // each column from the bottom up
  for (;;) {
    const n = Array(7).fill(0); grid.flat().forEach((s) => n[s]++);
    const hits = [0, 1, 2, 3, 4, 5, 6].filter((s) => heap(n[s])), times = RISING[Math.min(steps.length, 5)], won = hits.reduce((t, s) => t + heap(n[s]), 0) * times;
    steps.push({ grid: grid.map((c) => [...c]), hits, times, won }); if (!hits.length) return { win: bet * pay / 10, steps };
    pay += won; grid.forEach((col, c) => { const kept = col.filter((s) => !hits.includes(s)); while (kept.length < 5) kept.push(next(c)); grid[c] = kept; });
  }
}

// One-Armed Grudge: three reels of 32 places, one line.
const REEL = "77BBBBLLLLLMMMMMMCCCCC----------";
const LINE = { 7: 300, B: 50, L: 25, M: 15, C: 20 };
function gripe(bet, s) {
  if (s[0] === s[1] && s[1] === s[2]) return bet * (LINE[s[0]] ?? 0);
  return bet * [0, 1, 3][[...s].filter((k) => k === "C").length];
}

// Cold Storage: fifteen places. Five or more blocks at the start and they stay, with three tries that begin again whenever another lands.
const BLOCKS = [[2, 35], [4, 30], [6, 18], [10, 11], [20, 5], [50, 1]];       // tenths of the bet, chances in a hundred
function freezer(bet, first, tries) {
  const all = [...first, ...tries.flat()];
  return first.length < 5 ? 0 : bet * (all.reduce((t, [, v]) => t + v, 0) + (all.length === 15 ? 1000 : 0)) / 10;
}
return { WHEEL, RED, colour, covers, roulettePay, checkBets, slipPay, RANKS, DECK, shuffled, total, blackjackPay, FIRST, rank, winning, higherPay, SLOTS, landed, dropPay, DUCKS, racePay, RISING, heap, tumble, REEL, LINE, gripe, BLOCKS, freezer };
})();
M["slot-engine.js"] = (() => {
// Rules, wallet and random numbers for our own slot games.
// The wallet lives in this browser's localStorage, separate from the show's
// ledger, so the two can be checked against each other after every spin.

const { BLOCKS, DECK, DUCKS, REEL, FIRST, blackjackPay, checkBets, dropPay, freezer, gripe, higherPay, racePay, roulettePay, shuffled, slipPay, total, tumble } = M["table-rules.js"];

const ROWS = 3;
const LINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
];
const BETS = [10000, 20000, 50000, 100000, 200000, 500000];
const FACTOR = 1000;      // what every amount in a wallet from before 23 December 2026 is multiplied by, once
const KEEP_ROUNDS = 500;

function randomInt(n) {
  // Rejection sampling: no modulo bias.
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}

function gridFor(game, stops) {
  return game.strips.map((strip, r) =>
    Array.from({ length: ROWS }, (_, row) => strip[(stops[r] + row) % strip.length]));
}

function linePay(game, symbols) {
  const top = Object.keys(game.pays).reduce((a, b) => (game.pays[b][2] > game.pays[a][2] ? b : a));
  let target = symbols.find((s) => s !== "W") ?? top;
  if (target === "S") target = top;
  let count = 0;
  for (const s of symbols) {
    if (s !== target && s !== "W") break;
    count += 1;
  }
  return { pay: count >= 3 ? game.pays[target][count - 3] : 0, count, target };
}

function evaluate(game, stops) {
  const grid = gridFor(game, stops);
  const wins = [];
  LINES.forEach((line, index) => {
    const { pay, count, target } = linePay(game, line.map((row, reel) => grid[reel][row]));
    if (pay) wins.push({ line: index, pay, count, symbol: target });
  });
  return {
    stops, wins,
    pay: wins.reduce((t, w) => t + w.pay, 0),
    scatters: grid.filter((col) => col.includes("S")).length,
  };
}

const randomStops = (game) => game.strips.map((s) => randomInt(s.length));

class Wallet {
  constructor(season, bankroll) {
    this.key = `wallet:${season}`;
    const saved = localStorage.getItem(this.key);
    this.data = saved ? JSON.parse(saved)
      : { balance: bankroll, opening: bankroll, nextRound: 1, held: [], rounds: [], unit: FACTOR };
    if (this.data.unit !== FACTOR) this.enlarge();
    if (!saved) this.save();
  }

  // All of it is worked out before any of it is saved, so it happens once or not at all.
  enlarge() {
    const d = structuredClone(this.data), times = (o, ...keys) => { for (const k of keys) if (o?.[k]) o[k] *= FACTOR; };
    times(d, "balance", "opening"); times(d.hand, "bet"); d.held.forEach((h) => times(h, "bet"));
    for (const r of d.rounds) {
      times(r, "bet", "stake", "win", "base_win", "balance_before", "balance_after"); times(r.held, "bet"); times(r.bonus, "win");
      r.bonus?.spins.forEach((s) => times(s, "win")); r.table?.bets?.forEach((b) => times(b, "stake"));
    }
    this.data = { ...d, unit: FACTOR }; this.save();
  }

  save() { localStorage.setItem(this.key, JSON.stringify(this.data)); }

  playFree(game, unit, count) {
    const spins = [];
    for (let i = 0; i < count; i++) {
      const r = evaluate(game, randomStops(game));
      spins.push({ stops: r.stops, wins: r.wins, win: r.pay * unit * game.free_multiplier });
    }
    return { spins, multiplier: game.free_multiplier, win: spins.reduce((t, s) => t + s.win, 0) };
  }

  record(round) {
    // Balance, round log and round number are written together, in one step.
    round.round_id = this.data.nextRound++;
    round.balance_before = this.data.balance;
    this.data.balance += round.win - round.bet;
    round.balance_after = this.data.balance;
    this.data.rounds.push(round);
    if (this.data.rounds.length > KEEP_ROUNDS) this.data.rounds.shift();
    this.save();
    return round;
  }

  spin(game, bet, holdBonus = false) {
    if (!BETS.includes(bet)) throw new Error(`bet ${bet} is not offered`);
    if (bet > this.data.balance) throw new Error("not enough credits");
    const unit = bet / LINES.length;
    const base = evaluate(game, randomStops(game));
    const round = {
      kind: "spin", game: game.id, bet, stops: base.stops, wins: base.wins,
      base_win: base.pay * unit, win: base.pay * unit, scatters: base.scatters, bonus: null, held: null,
    };
    const count = game.free_spins[base.scatters] ?? 0;
    if (count && holdBonus) {
      round.held = { id: crypto.randomUUID(), game: game.id, bet, count };
      this.data.held.push(round.held);
    } else if (count) {
      round.bonus = this.playFree(game, unit, count);
      round.win += round.bonus.win;
    }
    return this.record(round);
  }

  // Chips on the cloth, then the ball. The number is drawn here and nowhere else.
  wheel(bets) {
    checkBets(bets);
    const bet = bets.reduce((t, b) => t + b.stake, 0);
    if (!BETS.includes(bet)) throw new Error(`bet ${bet} is not offered`);
    if (bet > this.data.balance) throw new Error("not enough credits");
    const number = randomInt(37), win = roulettePay(bets, number);
    return this.record({ kind: "spin", game: "roulette", bet, stops: null, wins: [], base_win: win, win, scatters: 0, bonus: null, held: null, table: { bets, number } });
  }

  // A hand of cards takes more than one step. The whole deck is shuffled before the first card is seen, so no choice can
  // change what comes next, and the hand is saved after each step. Nothing is on the books until it is over.
  stake(bet) {
    if (!BETS.includes(bet)) throw new Error(`bet ${bet} is not offered`);
    if (bet > this.data.balance) throw new Error("not enough credits");
  }

  settleCards(game, bet, win, table) {
    this.data.hand = null;
    return this.record({ kind: "spin", game, bet, stops: null, wins: [], base_win: win, win, scatters: 0, bonus: null, held: null, table });
  }

  // Otto's Book. The stake goes when the slip is written, and the slip is kept here as it was written. What it pays is worked out from
  // that copy when the real game is over. `line` is in hundredths, `winner` is home, away, tie or off.
  wager(bet, slip) {
    const slips = this.data.slips ??= [];
    this.stake(bet);
    if (slips.some((s) => s.slip === slip.slip)) throw new Error("that slip is already written");
    if (!["home", "away"].includes(slip.side) || !Number.isInteger(slip.line) || slip.line <= 100) throw new Error("no such slip");
    slips.push({ slip: slip.slip, side: slip.side, line: slip.line, bet });
    return this.record({ kind: "wager", game: "book", bet, win: 0, stops: null, wins: [], base_win: 0, scatters: 0, bonus: null, held: null, table: slip });
  }

  settleSlip(id, winner, score) {
    const slips = this.data.slips ?? [], i = slips.findIndex((s) => s.slip === id);
    if (i < 0) throw new Error("no such open slip");
    if (!["home", "away", "tie", "off"].includes(winner)) throw new Error(`no such result: ${winner}`);
    const [s] = slips.splice(i, 1), win = slipPay(s.bet, s.line, s.side, winner);
    return this.record({ kind: "settle", game: "book", bet: 0, stake: s.bet, win, stops: null, wins: [], base_win: win, scatters: 0, bonus: null, held: null, table: { slip: id, winner, score } });
  }

  // What may be known while the hand is open: never the dealer's second card.
  seen(h) { return { open: true, bet: h.bet, player: h.player, dealer: [h.dealer[0], "?"], balance: this.data.balance - h.bet }; }

  deal(bet) {
    if (this.data.hand?.game !== "blackjack") {
      this.stake(bet);
      const deck = shuffled(DECK, randomInt);
      this.data.hand = { game: "blackjack", bet, player: [deck.pop(), deck.pop()], dealer: [deck.pop(), deck.pop()], deck };
      this.save();
    }
    const h = this.data.hand;
    return total(h.player)[0] === 21 && h.player.length === 2 ? this.play("stand", 2) : this.seen(h);
  }

  // `cards` is how many he held when he decided, so a move that is sent twice is made once.
  play(move, cards) {
    const h = this.data.hand;
    if (h?.game !== "blackjack") return null;
    if (!["hit", "stand"].includes(move)) throw new Error(`no such move: ${move}`);
    if (h.player.length !== cards) return this.seen(h);
    if (move === "hit") { h.player.push(h.deck.pop()); this.save(); if (total(h.player)[0] < 21) return this.seen(h); }
    if (total(h.player)[0] <= 21) while (total(h.dealer)[0] < 17) h.dealer.push(h.deck.pop());
    const [win, how] = blackjackPay(h.bet, h.player, h.dealer);
    return { open: false, player: h.player, dealer: h.dealer, balance: this.data.balance - h.bet, round: this.settleCards("blackjack", h.bet, win, { player: h.player, dealer: h.dealer, how }) };
  }

  // Left open by a crash: he stands on what he has.
  finishHand() {
    const h = this.data.hand;
    if (h?.game === "blackjack") this.play("stand", h.player.length); else if (h) { this.data.hand = null; this.save(); }
  }

  drop(bet) {
    this.stake(bet);
    const paths = Array.from({ length: 10 }, () => Array.from({ length: 8 }, () => randomInt(2)));
    return this.settleCards("drop", bet, dropPay(bet, paths), { paths });
  }

  race(on, bet) {
    if (!Number.isInteger(on) || on < 0 || on >= DUCKS.length) throw new Error(`no such duck: ${on}`);
    this.stake(bet);
    const order = shuffled(DUCKS.map((_, i) => i), randomInt);
    return this.settleCards("race", bet, racePay(bet, on, order), { on, order });
  }

  tumble(bet) {
    this.stake(bet);
    const columns = Array(6).fill(""), { win } = tumble(bet, (c) => { const s = randomInt(7); columns[c] += s; return s; });
    return this.settleCards("tumble", bet, win, { columns });
  }

  pull(bet) {
    this.stake(bet);
    const shown = REEL[randomInt(32)] + REEL[randomInt(32)] + REEL[randomInt(32)];
    return this.settleCards("classic", bet, gripe(bet, shown), { shown });
  }

  freeze(bet) {
    this.stake(bet);
    const empty = new Set(Array(15).keys()), tries = [];
    const land = (oneIn) => [...empty].filter(() => randomInt(oneIn) === 0).map((cell) => {
      let n = randomInt(100); empty.delete(cell); return [cell, BLOCKS.find(([, w]) => (n -= w) < 0)[0]];
    });
    const first = land(5);
    if (first.length >= 5) for (let left = 3; left && empty.size;) { const more = land(15); tries.push(more); left = more.length ? 3 : left - 1; }
    return this.settleCards("freezer", bet, freezer(bet, first, tries), { first, tries });
  }

  turn() {
    const first = shuffled(DECK.filter((c) => FIRST.includes(c.slice(0, -1))), randomInt)[0], second = shuffled(DECK.filter((c) => c !== first), randomInt)[0];
    this.data.hand = { game: "higher", first, second }; this.save();
    return { first, balance: this.data.balance };
  }

  guess(side, bet) {
    const h = this.data.hand;
    if (h?.game !== "higher") return null;
    if (!["higher", "lower"].includes(side)) throw new Error(`no such call: ${side}`);
    this.stake(bet);
    return this.settleCards("higher", bet, higherPay(bet, h.first, side, h.second), { first: h.first, second: h.second, side });
  }

  openBonus(game, id) {
    const index = this.data.held.findIndex((h) => h.id === id);
    if (index < 0) throw new Error("no such held bonus");
    const [held] = this.data.held.splice(index, 1);
    if (held.game !== game.id) throw new Error("held bonus belongs to another game");
    const bonus = this.playFree(game, held.bet / LINES.length, held.count);
    // The stake was paid when the bonus landed, so opening it costs nothing.
    return this.record({
      kind: "bonus_open", game: game.id, bet: 0, stake: held.bet, held_id: id, stops: null, wins: [],
      base_win: 0, win: bonus.win, scatters: 0, bonus, held: null,
    });
  }
}
return { ROWS, LINES, BETS, randomInt, gridFor, linePay, evaluate, Wallet };
})();
M["slot-art.js"] = (() => {
// What is on the reels. Each slot has its own eight things, wild, free-spins sign and backdrop. Pictures only: the strips and pays are elsewhere.
const TAU = Math.PI * 2, INK = "#1a1420";

// Coordinates run from -100 to 100. `p` is a path of SVG commands.
function shape(c, p, fill, line = 7) { const path = new Path2D(p); if (fill) { c.fillStyle = fill; c.fill(path); } if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(path); } }
function dot(c, x, y, r, fill, line = 0) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } }
function oval(c, x, y, rx, ry, fill, line = 7, turn = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } }
function box(c, x, y, w, h, r, fill, line = 7) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } }
function streak(c, p, colour, width) { c.lineWidth = width; c.strokeStyle = colour; c.lineCap = "round"; c.stroke(new Path2D(p)); c.lineCap = "butt"; }
const eye = (c, x, y, r = 9) => { dot(c, x, y, r, "#fff", 4); dot(c, x + r * 0.2, y, r * 0.5, INK); };
const word = (c, text, y, size, fill, ink = INK) => { c.font = `400 ${size}px Caprasimo, "Trebuchet MS", serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = size * 0.24; c.strokeStyle = ink; c.strokeText(text, 0, y); c.fillStyle = fill; c.fillText(text, 0, y); };

function fish(c, body, patch) {
  shape(c, "M40 0 C70 -45 98 -48 96 -40 C84 -12 84 12 96 40 C98 48 70 45 40 0Z", patch);
  shape(c, "M-95 4 C-70 -52 10 -58 52 -2 C10 56 -70 54 -95 4Z", body);
  shape(c, "M-30 -40 C-10 -84 30 -74 26 -34Z", patch); shape(c, "M-52 -34 C-20 -46 -14 -8 -40 2 C-62 6 -70 -20 -52 -34Z M2 -36 C30 -30 34 4 12 10 C-6 8 -14 -24 2 -36Z", patch, 0);
  streak(c, "M-92 8 q10 8 18 2", INK, 6); eye(c, -66, -6);
}
function moth(c, top, low, spot, tails) {
  for (const s of [-1, 1]) { c.save(); c.scale(s, 1);
    if (tails) shape(c, "M10 16 C54 14 62 44 44 62 C42 82 66 90 58 104 C36 104 24 84 22 60 C10 48 6 34 10 16Z", low); else shape(c, "M8 10 C40 6 76 34 62 72 C44 92 12 62 6 30Z", low); shape(c, "M6 -8 C24 -78 88 -92 98 -58 C102 -14 60 24 8 20Z", top);
    dot(c, 62, -40, 17, spot, 5); dot(c, 62, -40, 7, INK); dot(c, tails ? 34 : 42, tails ? 40 : 48, 9, spot, 4); streak(c, "M4 -44 C10 -72 22 -84 34 -86", INK, 6); c.restore(); }
  oval(c, 0, 4, 15, 50, "#f6ead2"); streak(c, "M-11 10 H11 M-11 26 H11", INK, 5); eye(c, -6, -28, 6); eye(c, 7, -28, 6);
}
function head(c, face, light) {
  streak(c, "M0 -66 V-90", INK, 9); dot(c, 0, -92, 11, "#ff5a43", 6); box(c, -88, -26, 22, 46, 8, "#8b6a52"); box(c, 66, -26, 22, 46, 8, "#8b6a52");
  box(c, -70, -66, 140, 128, 22, face); box(c, -52, -40, 104, 44, 16, INK, 0); dot(c, -24, -18, 14, light); dot(c, 24, -18, 14, light);
  box(c, -40, 22, 80, 24, 6, "#f5ead0", 6); streak(c, "M-20 22 V46 M0 22 V46 M20 22 V46", INK, 5); box(c, -32, 66, 64, 24, 6, "#8b6a52");
}
const cog = (c, r, teeth, fill) => { c.beginPath(); for (let i = 0; i < teeth * 4; i++) { const a = ((i - 0.5) / (teeth * 4)) * TAU, q = i % 4 < 2 ? r : r * 0.76; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); };
const leaf = (c, fill) => { shape(c, "M0 88 C-74 40 -66 -44 0 -92 C66 -44 74 40 0 88Z", fill); streak(c, "M0 74 V-62 M0 40 L-34 14 M0 40 L34 14 M0 2 L-32 -24 M0 2 L32 -24", "rgba(20,30,20,.55)", 6); };

const ART = {
  koi: {
    A: (c) => fish(c, "#fff4e2", "#ff5a36"),
    B: (c) => { for (const a of [-1.15, -0.6, 0.6, 1.15, 0]) { c.save(); c.translate(0, 52); c.rotate(a); shape(c, "M0 0 C-36 -44 -26 -100 0 -132 C26 -100 36 -44 0 0Z", a ? "#ff9ec4" : "#ffd3e4"); c.restore(); } oval(c, 0, 58, 72, 18, "#3fae6a"); },
    C: (c) => { box(c, -48, 58, 96, 26, 8, "#6b7684"); box(c, -40, -26, 80, 84, 8, "#fff0b8"); streak(c, "M-14 -26 V58 M14 -26 V58 M-40 14 H40", INK, 6); shape(c, "M-86 -24 C-46 -34 -22 -58 0 -92 C22 -58 46 -34 86 -24Z", "#d8432f"); },
    D: (c) => { oval(c, 0, 14, 74, 60, "#7b52c7"); shape(c, "M-74 14 C-50 -10 50 -10 74 14 C50 30 -50 30 -74 14Z", "#b795f0", 6); dot(c, 0, 6, 25, "#fff8ff", 6); dot(c, -8, -2, 8, "#fff"); shape(c, "M-74 10 C-58 -86 58 -86 74 10 C46 -14 -46 -14 -74 10Z", "#9169dd"); streak(c, "M-32 -40 L-20 -10 M0 -58 V-14 M32 -40 L20 -10", INK, 5); },
    E: (c) => { shape(c, "M-90 34 C-80 -36 -20 -62 24 -40 C70 -84 104 -20 66 -4 C54 -4 48 -14 52 -22 C30 -20 40 34 90 34Z", "#3f8df0"); streak(c, "M-62 28 C-50 -12 -14 -30 12 -20 M-26 28 C-18 8 -4 -2 12 0", "#d9f0ff", 9); shape(c, "M-94 40 q23 -20 47 0 t47 0 t47 0 t47 0 V72 H-94Z", "#7fc4ff"); },
    F: (c) => { oval(c, 0, 20, 78, 52, "#61c24a"); for (const s of [-1, 1]) { dot(c, 38 * s, -34, 25, "#61c24a", 7); eye(c, 38 * s, -36, 14); oval(c, 62 * s, 62, 26, 15, "#4aa337"); } streak(c, "M-42 20 Q0 54 42 20", INK, 8); dot(c, -52, 18, 9, "#ff9ec4"); dot(c, 52, 18, 9, "#ff9ec4"); },
    G: (c) => { c.save(); c.rotate(0.3); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 86, 0.2, TAU - 0.34); c.closePath(); c.fillStyle = "#2f9e6e"; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); streak(c, "M0 0 L-70 0 M0 0 L-36 -60 M0 0 L-36 60 M0 0 L34 -62 M0 0 L30 64", "#8fe0b5", 6); c.restore(); dot(c, 30, -20, 16, "#d8f7ff", 5); },
    H: (c) => { oval(c, 0, 58, 88, 28, "#66788b"); oval(c, -4, 18, 66, 25, "#8ea1b4"); oval(c, 6, -20, 46, 21, "#aebfce"); oval(c, 0, -54, 28, 17, "#d3dfe8"); },
  },
  robots: {
    A: (c) => { head(c, "#ffd33d", "#7dfcff"); shape(c, "M-60 -66 L-66 -108 L-30 -86 L0 -114 L30 -86 L66 -108 L60 -66Z", "#ffef9e"); },
    B: (c) => head(c, "#ff6b35", "#fff27a"),
    C: (c) => { streak(c, "M-30 -70 L-44 -98 M30 -70 L44 -98", INK, 9); dot(c, -46, -98, 9, "#ffe14d", 5); dot(c, 46, -98, 9, "#ffe14d", 5); shape(c, "M-78 60 V-4 C-78 -98 78 -98 78 -4 V60Z", "#39bfb4"); dot(c, 0, -14, 38, "#f5ead0", 7); dot(c, 6, -12, 19, "#e23b3b", 5); dot(c, 0, -20, 6, "#fff"); streak(c, "M-40 42 H40", INK, 9); for (const x of [-52, 0, 52]) box(c, x - 16, 62, 32, 22, 6, "#5b6470", 6); },
    D: (c) => { c.save(); c.rotate(0.7); box(c, -17, -40, 34, 124, 14, "#dfe5ea"); shape(c, "M-17 -26 C-58 -44 -56 -94 -24 -106 V-66 H24 V-106 C56 -94 58 -44 17 -26Z", "#dfe5ea"); dot(c, 0, 62, 8, INK); c.restore(); },
    E: (c) => { cog(c, 88, 9, "#c98046"); dot(c, 0, 0, 44, "#e7a86c", 7); dot(c, 0, 0, 18, "#2b1206", 6); },
    F: (c) => { box(c, -56, -62, 112, 146, 16, "#76a867"); box(c, -26, -84, 52, 22, 6, "#c7d3da"); box(c, -40, -40, 80, 30, 6, "#f4f0d8", 5); shape(c, "M12 -4 L-28 40 H-4 L-14 74 L30 24 H4Z", "#ffe14d", 6); },
    G: (c) => { streak(c, "M-58 -66 H20 A33 33 0 0 1 20 0 H-20 A33 33 0 0 0 -20 66 H60", INK, 46); streak(c, "M-58 -66 H20 A33 33 0 0 1 20 0 H-20 A33 33 0 0 0 -20 66 H60", "#c96a80", 32); box(c, -88, -92, 30, 52, 6, "#8d5a68"); box(c, 58, 40, 30, 52, 6, "#8d5a68"); },
    H: (c) => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * TAU / 6) * 84, Math.sin(i * TAU / 6) * 84); c.closePath(); c.fillStyle = "#94a3b6"; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); oval(c, 0, 0, 52, 52, "#c2cedb"); dot(c, 0, 0, 31, "#2b1206", 6); },
  },
  vault: {
    A: (c) => { box(c, -86, -82, 172, 164, 22, "#e8b63a"); oval(c, 0, 0, 60, 60, "#fff0b0"); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4 + 0.78); box(c, -8, -56, 16, 112, 8, "#9a6b14", 4); c.restore(); } dot(c, 0, 0, 20, "#e8b63a", 6); for (const x of [-68, 68]) for (const y of [-64, 64]) dot(c, x, y, 7, INK); },
    B: (c) => { shape(c, "M-62 6 H62 L44 86 H-44Z", "#ffb74a"); streak(c, "M-30 12 L-22 80 M0 12 V80 M30 12 L22 80", INK, 5); shape(c, "M-74 10 C-92 -26 -56 -40 -46 -38 C-46 -72 -8 -92 8 -78 C46 -82 54 -46 46 -40 C82 -40 90 -8 74 10Z", "#ff5d8f"); dot(c, 6, -84, 15, "#d8213c", 6); streak(c, "M-34 -14 L-22 -24 M6 -40 L20 -34 M32 -12 L44 -6", "#fff", 9); },
    C: (c) => { dot(c, 0, 0, 84, "#5fd6a4", 7); dot(c, 0, 0, 30, "#2a1d48", 7); c.save(); for (let i = 0; i < 11; i++) { c.save(); c.rotate(i * 2.4); c.translate(57 + (i % 3) * 5, 0); c.rotate(i); box(c, -10, -4, 20, 8, 4, ["#fff", "#ff5d8f", "#ffe08a"][i % 3], 0); c.restore(); } c.restore(); },
    D: (c) => { c.save(); c.rotate(-0.6); c.beginPath(); c.arc(-46, 0, 42, 0, TAU); c.moveTo(-28, 0); c.arc(-46, 0, 18, 0, TAU, true); c.fillStyle = "#8fc1ff"; c.fill("evenodd"); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); shape(c, "M-6 -13 H96 V44 H74 V18 H56 V36 H36 V13 H-6Z", "#8fc1ff"); c.restore(); },
    E: (c) => { shape(c, "M-88 -6 L84 -6 V72 H-88Z", "#ffe9c4"); shape(c, "M-88 22 H84 V44 H-88Z", "#ff5d8f", 5); shape(c, "M-88 -6 L36 -62 C70 -58 84 -34 84 -6 V8 q-14 18 -28 0 q-14 18 -29 0 q-14 18 -29 0 q-14 18 -29 0 q-14 18 -29 0 q-14 18 -28 0Z", "#d6a2e8"); dot(c, 34, -64, 17, "#d8213c", 6); },
    F: (c) => { shape(c, "M-92 44 C-96 -30 -40 -72 0 -72 C40 -72 96 -30 92 44 C78 60 56 44 52 22 C30 4 -30 4 -52 22 C-56 44 -78 60 -92 44Z", "#e99446"); streak(c, "M-62 -30 L-44 18 M-24 -62 L-20 6 M24 -62 L20 6 M62 -30 L44 18", "#8f4a14", 8); },
    G: (c) => { shape(c, "M-80 -20 C-90 -76 90 -76 80 -20 L66 -12 V74 H-66 V-12Z", "#c99a62"); shape(c, "M-58 -20 C-66 -56 66 -56 58 -20 L48 -14 V58 H-48 V-14Z", "#f7e3b6", 5); dot(c, -14, 4, 6, "#d8b67c"); dot(c, 20, 26, 7, "#d8b67c"); dot(c, 10, -26, 5, "#d8b67c"); },
    H: (c) => { for (const [x, y, s] of [[-40, 30, 40], [40, 40, 32], [4, -28, 34], [-58, -36, 16], [62, -18, 15], [0, 70, 14]]) shape(c, `M${x - s} ${y + s * 0.5} L${x - s * 0.7} ${y - s * 0.6} L${x + s * 0.2} ${y - s} L${x + s} ${y - s * 0.1} L${x + s * 0.6} ${y + s * 0.8}Z`, "#cfa878", 6); },
  },
  moth: {
    A: (c) => moth(c, "#ffe66b", "#ffb84d", "#fff7d1"),
    B: (c) => moth(c, "#f58ac0", "#b85ac9", "#ffe3f2", true),
    C: (c) => { box(c, -34, -70, 68, 18, 6, "#5d6b62"); oval(c, 0, -80, 20, 13, null, 7); box(c, -44, -52, 88, 118, 14, "rgba(255,236,140,.85)"); shape(c, "M0 -28 C32 6 26 44 0 46 C-26 44 -32 6 0 -28Z", "#ff9d3b", 6); shape(c, "M0 8 C12 22 10 38 0 40 C-10 38 -12 22 0 8Z", "#fff6c9", 0); box(c, -54, 66, 108, 20, 6, "#5d6b62"); },
    D: (c) => { box(c, -24, 0, 48, 84, 18, "#fdeed6"); shape(c, "M-86 14 C-84 -96 84 -96 86 14 C48 28 -48 28 -86 14Z", "#e5484d"); for (const [x, y, r] of [[-40, -20, 14], [6, -46, 16], [48, -14, 13], [2, 0, 9]]) dot(c, x, y, r, "#fff"); },
    E: (c) => { shape(c, "M34 -84 C-70 -84 -96 34 -20 74 C22 94 66 76 78 44 C6 58 -26 -30 34 -84Z", "#cfe6ff"); dot(c, -36, 4, 9, "#a3c4e8"); dot(c, -14, 46, 11, "#a3c4e8"); for (const [x, y] of [[44, -30], [70, -62], [66, 4]]) shape(c, `M${x} ${y - 13} L${x + 4} ${y - 4} L${x + 13} ${y} L${x + 4} ${y + 4} L${x} ${y + 13} L${x - 4} ${y + 4} L${x - 13} ${y} L${x - 4} ${y - 4}Z`, "#fff6b8", 0); },
    F: (c) => { streak(c, "M0 10 C6 40 -4 60 0 88", INK, 14); streak(c, "M0 10 C6 40 -4 60 0 88", "#5fa06b", 8); for (let i = 0; i < 6; i++) { c.save(); c.translate(0, -20); c.rotate(i * TAU / 6); shape(c, "M0 0 C-30 -22 -24 -66 0 -70 C24 -66 30 -22 0 0Z", "#c4b2ff", 6); c.restore(); } dot(c, 0, -20, 18, "#ffe08a", 6); },
    G: (c) => { shape(c, "M-10 -92 C20 -92 48 -54 46 0 C44 56 20 92 -4 90 C-34 88 -48 40 -46 -8 C-44 -56 -30 -90 -10 -92Z", "#c9b79d"); streak(c, "M-38 -48 C-8 -34 20 -40 38 -52 M-46 -10 C-12 6 20 2 46 -12 M-44 32 C-14 46 18 44 40 28", "#7d6b54", 8); streak(c, "M-10 -92 V-104", INK, 8); },
    H: (c) => leaf(c, "#6fa57a"),
  },
};

// The wild and the free-spins sign, each made of something from the same place.
const SIGNS = {
  koi: { W: (c) => { oval(c, 0, 0, 122, 66, "#ff5a36"); oval(c, 0, 0, 106, 51, null, 5); word(c, "WILD", 4, 66, "#fff"); }, S: (c) => { for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8); shape(c, "M0 -40 C-34 -62 -24 -104 0 -112 C24 -104 34 -62 0 -40Z", "#ffb3d1", 6); c.restore(); } dot(c, 0, 0, 66, "#fff6d8", 6); word(c, "FREE", 3, 46, "#ff5a8a", "#fff"); } },
  robots: { W: (c) => { box(c, -122, -58, 244, 116, 12, "#ffc22e"); c.save(); c.beginPath(); c.rect(-118, 34, 236, 20); c.rect(-118, -54, 236, 20); c.clip(); for (let x = -160; x < 160; x += 36) shape(c, `M${x} 60 L${x + 120} -60 h18 L${x + 18} 60Z`, INK, 0); c.restore(); word(c, "WILD", 2, 62, "#fff"); }, S: (c) => { cog(c, 112, 12, "#dfe5ea"); dot(c, 0, 0, 74, "#ff6b35", 6); word(c, "FREE", 3, 48, "#fff"); } },
  vault: { W: (c) => { shape(c, "M-124 -30 L-100 -58 H100 L124 -30 V44 L112 58 H-112 L-124 44Z", "#e8b63a"); streak(c, "M-104 -40 H104", "#fff3bd", 8); word(c, "WILD", 8, 64, "#fff"); }, S: (c) => { dot(c, 0, 0, 108, "#d99a4e", 7); for (const a of [0.3, 1.3, 2.1, 3.3, 4.2, 5.4]) dot(c, Math.cos(a) * 86, Math.sin(a) * 86, 12, "#5a2f14"); dot(c, 0, 0, 68, "#fff0cf", 6); word(c, "FREE", 3, 48, "#ff5d8f", "#fff"); } },
  moth: { W: (c) => { for (const s of [-1, 1]) { c.save(); c.scale(s, 1); shape(c, "M0 -20 C40 -96 122 -88 124 -40 C126 0 96 18 80 20 C104 50 60 82 0 40Z", "#9fd86b"); dot(c, 98, -40, 12, "#f3ffd6", 5); c.restore(); } word(c, "WILD", 0, 60, "#fff"); }, S: (c) => { const g = c.createRadialGradient(0, 0, 30, 0, 0, 118); g.addColorStop(0, "#fff8c4"); g.addColorStop(0.6, "rgba(217,249,157,.6)"); g.addColorStop(1, "rgba(217,249,157,0)"); c.fillStyle = g; c.fillRect(-120, -120, 240, 240); dot(c, 0, 0, 78, "#fff3b0", 7); dot(c, -44, -36, 11, "#ecd98a"); dot(c, 44, 40, 13, "#ecd98a"); word(c, "FREE", 3, 50, "#4d8a3a", "#fff"); } },
};

function paintSymbol(c, id, symbol, r) {
  const draw = SIGNS[id]?.[symbol] ?? ART[id]?.[symbol];
  if (!draw) return false;
  c.save(); c.scale(r / 100 * 1.2, r / 100 * 1.2); c.lineJoin = "round"; draw(c); c.restore();
  return true;
}

// Behind the reels, drawn once: the bottom of a pond, a riveted wall, a brick cellar, a wood at night.
function paintBackdrop(c, id, w, h) {
  const rnd = (i) => { const x = Math.sin(i * 91.7) * 4375.5; return x - Math.floor(x); };
  if (id === "koi") for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(rnd(i) * w, rnd(i + 50) * h, 40 + rnd(i + 9) * 90, 14 + rnd(i + 9) * 26, 0, 0, TAU); c.lineWidth = 3; c.strokeStyle = "rgba(150,240,235,.13)"; c.stroke(); }
  if (id === "robots") { c.strokeStyle = "rgba(255,190,120,.16)"; c.lineWidth = 3; for (let x = 0; x < w; x += 114) for (let y = 0; y < h; y += 121) { c.strokeRect(x, y, 114, 121); for (const [a, b] of [[12, 12], [102, 12], [12, 109], [102, 109]]) dot(c, x + a, y + b, 4, "rgba(255,190,120,.22)"); } }
  if (id === "vault") { c.strokeStyle = "rgba(220,190,255,.13)"; c.lineWidth = 4; for (let y = 0, k = 0; y < h; y += 54, k++) for (let x = -(k % 2) * 60; x < w; x += 120) c.strokeRect(x, y, 120, 54); }
  if (id === "moth") { c.fillStyle = "rgba(6,14,10,.55)"; for (let i = 0; i < 12; i++) { const x = rnd(i) * w, s = 60 + rnd(i + 7) * 90; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - s * (1 - k * 0.22), h - k * s * 0.9); c.lineTo(x, h - s * 1.5 - k * s * 0.9); c.lineTo(x + s * (1 - k * 0.22), h - k * s * 0.9); c.fill(); } } for (let i = 0; i < 40; i++) dot(c, rnd(i + 20) * w, rnd(i + 90) * h * 0.6, 1 + rnd(i) * 2, "rgba(230,255,200,.4)"); }
}
return { ART, paintSymbol, paintBackdrop };
})();
M["reels.js"] = (() => {
// Draws the reels on a canvas. Used by the playable game page and by the stream overlay.
const { LINES, ROWS, gridFor } = M["slot-engine.js"];
const { paintBackdrop, paintSymbol } = M["slot-art.js"];

const TAU = Math.PI * 2;

function poly(c, x, y, r, sides, turn = -Math.PI / 2, inner = 1) {
  c.beginPath();
  const steps = inner === 1 ? sides : sides * 2;
  for (let i = 0; i < steps; i++) {
    const rr = inner !== 1 && i % 2 ? r * inner : r;
    const a = turn + (i / steps) * TAU;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

// For a game with no drawings of its own: one silhouette per pay symbol, so the reels read without relying on colour.
const SHAPES = {
  A: (c, r) => { c.beginPath(); c.moveTo(-r, r * 0.6); c.lineTo(-r, -r * 0.5); c.lineTo(-r * 0.45, 0); c.lineTo(0, -r * 0.8); c.lineTo(r * 0.45, 0); c.lineTo(r, -r * 0.5); c.lineTo(r, r * 0.6); c.closePath(); },
  B: (c, r) => { c.beginPath(); c.moveTo(0, r * 0.85); c.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.65, -r * 1.15, 0, -r * 0.35); c.bezierCurveTo(r * 0.65, -r * 1.15, r * 1.5, -r * 0.2, 0, r * 0.85); c.closePath(); },
  C: (c, r) => poly(c, 0, 0, r, 5, -Math.PI / 2, 0.45),
  D: (c, r) => { c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.72, 0); c.lineTo(0, r); c.lineTo(-r * 0.72, 0); c.closePath(); },
  E: (c, r) => poly(c, 0, 0, r * 0.95, 6, 0),
  F: (c, r) => { c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * 1.1, 0, r * 0.75, r * 0.9, 0, r * 0.9); c.bezierCurveTo(-r * 0.75, r * 0.9, -r * 1.1, 0, 0, -r); c.closePath(); },
  G: (c, r) => { c.beginPath(); c.arc(0, 0, r * 0.85, 0, TAU); c.moveTo(r * 0.4, 0); c.arc(0, 0, r * 0.4, 0, TAU, true); c.closePath(); },
  H: (c, r) => { c.beginPath(); c.roundRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5, r * 0.3); },
};

class Reels {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d");
    this.game = null;
    this.anim = null;
    this.highlight = null;
    this.banner = "";
    this.last = null;
    this.onLand = null;        // (reel, scatters so far if this reel has one) => void
    this.alive = false;        // symbols sway while nothing turns
    this.landed = [0, 0, 0, 0, 0];
  }

  setGame(game) {
    if (this.game?.id === game.id) return;
    this.game = game;
    this.stops = game.strips.map((s, i) => (i * 7) % s.length);
    this.highlight = null;
    this.sprites = {}; this.wall = null;
    this.draw(performance.now());
  }

  layout() {
    const { width: w, height: h } = this.canvas;
    const pad = Math.round(w * 0.02);
    return { w, h, pad, cw: (w - pad * 2) / 5, ch: (h - pad * 2) / ROWS };
  }

  sprite(symbol) {
    const { cw, ch } = this.layout();
    const key = `${symbol}:${cw}:${ch}`;
    if (this.sprites[key]) return this.sprites[key];
    const s = document.createElement("canvas");
    s.width = Math.ceil(cw); s.height = Math.ceil(ch);
    const c = s.getContext("2d");
    const r = Math.min(cw, ch) * 0.37;
    c.translate(cw / 2, ch / 2);
    c.lineJoin = "round";
    if (symbol === "W" || symbol === "S") { c.shadowColor = this.game.look.accent; c.shadowBlur = r * 0.4; }
    if (paintSymbol(c, this.game.id, symbol, r)) return (this.sprites[key] = s);
    if (symbol === "W" || symbol === "S") {
      const wild = symbol === "W";
      c.shadowColor = this.game.look.accent; c.shadowBlur = r * 0.5;
      c.fillStyle = wild ? this.game.look.accent : "#fff";
      if (wild) { c.beginPath(); c.roundRect(-r * 1.25, -r * 0.7, r * 2.5, r * 1.4, r * 0.3); } else poly(c, 0, 0, r * 1.2, 12, 0, 0.8);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = "#14101c";
      c.font = `800 ${Math.round(r * (wild ? 0.82 : 0.52))}px Instrument, "Trebuchet MS", sans-serif`;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(wild ? "WILD" : "FREE", 0, r * 0.05);
    } else {
      const colour = this.game.look.colors[symbol];
      SHAPES[symbol](c, r);
      c.fillStyle = colour; c.fill("evenodd");
      c.lineWidth = r * 0.14; c.strokeStyle = "rgba(0,0,0,.45)"; c.stroke();
      c.save(); SHAPES[symbol](c, r); c.clip("evenodd");
      c.fillStyle = "rgba(255,255,255,.28)"; c.fillRect(-r * 2, -r * 2, r * 4, r * 1.75);
      c.restore();
    }
    return (this.sprites[key] = s);
  }

  // Resolves once the last reel has landed. `tease` is the first reel that turns for longer, by `teaseMs` more each.
  spinTo(stops, ms, tease = null, teaseMs = 0) {
    this.highlight = null;
    return new Promise((done) => {
      const from = this.stops.slice();
      this.anim = {
        start: performance.now(), done,
        reels: stops.map((stop, i) => {
          const len = this.game.strips[i].length;
          const extra = tease && i >= tease ? (i - tease + 1) * teaseMs : 0;
          const turns = Math.max(1, Math.round((ms / 1000) * 0.9)) + (i > 2 && ms > 1500 ? 1 : 0) + Math.round(extra / 700);
          // Strips travel downwards, so the stop position decreases.
          const travel = ((from[i] - stop + len) % len) + turns * len;
          return { from: from[i], travel, ms: ms * (0.55 + 0.1125 * i) + extra, stop, down: false, tease: extra > 0 };
        }),
      };
      this.loop();
    });
  }

  show(stops) { this.anim = null; this.stops = stops.slice(); this.draw(performance.now()); }

  // `big` darkens everything that did not pay. Only for more than was bet.
  showWins(wins, big = false) {
    this.highlight = wins.length ? { wins, big, start: performance.now() } : null;
    if (this.highlight) this.loop();
    else this.draw(performance.now());
  }

  setBanner(text) { this.banner = text; this.draw(performance.now()); }

  loop() {
    if (this.running) return;
    this.running = true;
    const tick = (now) => {
      this.draw(now);
      if (this.anim || this.highlight || this.alive || now < this.landed[4] + 260) requestAnimationFrame(tick);
      else this.running = false;
    };
    requestAnimationFrame(tick);
  }

  draw(now) {
    if (!this.game) return;
    const { c } = this;
    const { w, h, pad, cw, ch } = this.layout();
    if (!this.wall || this.wall.width !== w || this.wall.height !== h) {
      this.wall = document.createElement("canvas"); this.wall.width = w; this.wall.height = h;
      const b = this.wall.getContext("2d"), bg = b.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, this.game.look.bg[0]); bg.addColorStop(1, this.game.look.bg[1]);
      b.fillStyle = bg; b.fillRect(0, 0, w, h); paintBackdrop(b, this.game.id, w, h);
    }
    c.drawImage(this.wall, 0, 0);

    let finished = true;
    const waiting = this.anim?.reels.findIndex((r) => !r.down) ?? -1;   // the next reel to land
    for (let reel = 0; reel < 5; reel++) {
      const strip = this.game.strips[reel];
      let pos = this.stops[reel];
      if (this.anim) {
        const a = this.anim.reels[reel];
        const t = Math.min(1, Math.max(0, (now - this.anim.start) / a.ms));
        if (t < 1) { finished = false; pos = a.from - a.travel * (1 - (1 - t) ** 2.4); }
        else {
          pos = a.stop;
          if (!a.down) {
            a.down = true; this.landed[reel] = now;
            const has = (i) => [0, 1, 2].some((r) => this.game.strips[i][(this.anim.reels[i].stop + r) % this.game.strips[i].length] === "S");
            this.onLand?.(reel, has(reel) ? [0, 1, 2, 3, 4].filter((i) => i <= reel && has(i)).length : 0);
          }
        }
      }
      const turning = this.anim && !this.anim.reels[reel].down;
      const since = now - this.landed[reel], bounce = !turning && since < 240 ? Math.sin((since / 240) * Math.PI) * 0.13 * (1 - since / 240) : 0;
      pos -= bounce;
      c.save();
      c.beginPath(); c.rect(pad + reel * cw + 4, pad, cw - 8, h - pad * 2); c.clip();
      c.fillStyle = "rgba(0,0,0,.30)"; c.fillRect(pad + reel * cw + 4, pad, cw - 8, h - pad * 2);
      const base = Math.floor(pos), frac = pos - base;
      for (let row = -1; row <= ROWS; row++) {
        const i = (((base + row) % strip.length) + strip.length) % strip.length;
        const x = pad + reel * cw, y = pad + (row - frac) * ch, s = this.sprite(strip[i]);
        if (turning) { c.globalAlpha = 0.5; c.drawImage(s, x, y - ch * 0.12, cw, ch * 1.24); c.globalAlpha = 0.8; }
        else if (this.alive && !bounce) { const k = 1 + Math.sin(now / 260 + reel * 0.9 + row * 1.7) * 0.025; c.drawImage(s, x + cw * (1 - k) / 2, y + ch * (1 - k) / 2, cw * k, ch * k); continue; }
        c.drawImage(s, x, y); c.globalAlpha = 1;
      }
      if (turning && this.anim.reels[reel].tease && reel === waiting) {   // two scatters are down and this one may be the third
        c.lineWidth = 14; c.strokeStyle = this.game.look.accent; c.globalAlpha = 0.6 + 0.4 * Math.sin(now / 110); c.strokeRect(pad + reel * cw + 8, pad + 4, cw - 16, h - pad * 2 - 8); c.globalAlpha = 1;
      }
      c.restore();
    }
    if (this.anim && finished) {
      this.stops = this.anim.reels.map((r) => r.stop);
      const { done } = this.anim;
      this.anim = null;
      done();
    }
    if (this.highlight && !this.anim) this.drawWins(now);
    if (this.banner) {
      c.fillStyle = "rgba(10,8,18,.82)"; c.fillRect(0, h - ch * 0.36, w, ch * 0.36);
      c.fillStyle = this.game.look.accent;
      c.font = `700 ${Math.round(ch * 0.2)}px Instrument, "Trebuchet MS", sans-serif`;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(this.banner, w / 2, h - ch * 0.17);
    }
  }

  drawWins(now) {
    const { c } = this;
    const { pad, cw, ch } = this.layout();
    const { wins, start } = this.highlight;
    const win = wins[Math.floor(Math.max(0, now - start) / 380) % wins.length];
    const line = LINES[win.line];
    const point = (reel) => [pad + (reel + 0.5) * cw, pad + (line[reel] + 0.5) * ch];
    if (this.highlight.big) {
      c.fillStyle = "rgba(5,4,12,.62)"; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
      const k = 1.1 + Math.sin(now / 90) * 0.08;
      for (let reel = 0; reel < win.count; reel++) {
        const [x, y] = point(reel), strip = this.game.strips[reel];
        c.drawImage(this.sprite(strip[(this.stops[reel] + line[reel]) % strip.length]), x - cw * k / 2, y - ch * k / 2, cw * k, ch * k);
      }
    }
    c.lineWidth = 6; c.strokeStyle = this.game.look.accent; c.lineJoin = "round";
    for (let reel = 0; reel < win.count; reel++) {
      const [x, y] = point(reel);
      c.beginPath(); c.roundRect(x - cw / 2 + 10, y - ch / 2 + 6, cw - 20, ch - 12, 14); c.stroke();
    }
    c.globalAlpha = 0.45; c.lineWidth = 4; c.beginPath();
    for (let reel = 0; reel < 5; reel++) c.lineTo(...point(reel));
    c.stroke(); c.globalAlpha = 1;
  }
}

return { Reels, gridFor };
})();
window.OTTO_ENGINE = Object.assign({}, ...Object.values(M));
})();

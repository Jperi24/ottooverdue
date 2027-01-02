// Free play: the show's twelve games, drawn and paid by the show's own rules (engine.js), with credits that are worth nothing.
// The wallet is the show's Wallet class, kept in this browser. Nothing is bought, won, paid out or sent anywhere.
// Nothing here dresses a loss up: no near-miss effects, no slowed last reel, and the bright line is only for a round that gave back more than the bet.
(() => {
  "use strict";
  const E = window.OTTO_ENGINE, GAMES = window.OTTO_GAMES, SEASON = "site-free", STACK = 10000000;
  const $ = (id) => document.getElementById(id);
  const n = (x) => Math.round(x).toLocaleString("en-US");
  const el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text != null) e.textContent = text; return e; };
  const ordinal = (k) => k + (["th", "st", "nd", "rd"][k % 10 > 3 || (k % 100 >= 11 && k % 100 <= 13) ? 0 : k % 10]);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((done) => setTimeout(done, still ? 0 : ms));

  // The show's wallet writes to the browser's storage. Where a browser refuses that, the credits are kept for this visit only.
  try { localStorage.setItem("otto.try", "1"); localStorage.removeItem("otto.try"); } catch {
    const kept = {};
    try { Object.defineProperty(window, "localStorage", { configurable: true, value: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); }, removeItem: (k) => { delete kept[k]; } } }); } catch { /* said below, when the wallet cannot open */ }
  }

  let wallet = null, game = null, bet = 100000, busy = false, locked = false, leave = null, onBet = null;
  const open = () => { wallet = new E.Wallet(SEASON, STACK); wallet.finishHand(); };

  // ------------------------------------------------------------------ what is always showing: the credits and how they stand

  // While a hand of cards is open its stake is already on the table, so it is not shown as held.
  const paint = (balance = wallet.data.balance - (wallet.data.hand?.bet ?? 0)) => {
    const gap = wallet.data.balance - wallet.data.opening, rs = wallet.data.rounds, staked = rs.reduce((t, r) => t + r.bet, 0), back = rs.reduce((t, r) => t + r.win, 0);
    $("play-balance").textContent = $("play-held").textContent = n(balance);
    $("play-standing").textContent = gap > 0 ? `You are ${n(gap)} ahead of the House. The arithmetic says that will not last.` : gap < 0 ? `You are ${n(-gap)} behind the House, which is where the arithmetic puts everybody in the end.` : "You are level with the House.";
    $("play-session").textContent = rs.length ? `Over your last ${n(rs.length)} ${rs.length === 1 ? "round" : "rounds"}, ${(back / staked * 100).toFixed(1)}% of what you staked came back.` : "Nothing played yet.";
    for (const b of $("play-bets").children) { b.disabled = locked || busy || Number(b.value) > wallet.data.balance; b.setAttribute("aria-pressed", Number(b.value) === bet); }
    for (const b of $("play-moves").querySelectorAll("button")) b.disabled = busy;
    if (wallet.data.balance < E.BETS[0] && !locked && !busy) $("play-result").textContent = "The stack is gone. That is what a published return does, given time. A fresh one costs nothing, because none of it was ever worth anything.";
  };

  const say = (r, before = "") => {
    $("play-result").className = `result${r.win > r.bet ? " ahead" : ""}`;
    $("play-result").textContent = `${before} ${r.win === 0 ? `Nothing came back from ${n(r.bet)}.` : r.win < r.bet ? `${n(r.win)} came back from a bet of ${n(r.bet)}. That is ${n(r.bet - r.win)} gone.`
      : r.win === r.bet ? `Your ${n(r.bet)} came back. Nothing gained.` : `${n(r.win)} came back from a bet of ${n(r.bet)}.`}`.trim();
  };
  const SAID = { "not enough credits": "You do not hold enough credits for that bet. Choose a smaller one, or start again with a fresh stack." };

  // One press at a time: the buttons are off until the round is over and on the books.
  const move = (text, name, run) => {
    const b = el("button", name, text); b.type = "button";
    b.addEventListener("click", async () => {
      if (busy) return;
      busy = true; paint();
      try { await run(); } catch (e) { $("play-result").className = "result"; $("play-result").textContent = SAID[e.message] ?? `That did not go through: ${e.message}.`; }
      busy = false; paint();
    });
    return b;
  };

  // ------------------------------------------------------------------ the twelve games

  const SUITS = { S: ["♠", "spades"], H: ["♥", "hearts"], D: ["♦", "diamonds"], C: ["♣", "clubs"] }, FACES = { A: "ace", J: "jack", Q: "queen", K: "king" };
  const card = (c) => {
    if (c === "?") { const e = el("span", "card down", ""); e.setAttribute("aria-label", "a card face down"); return e; }
    const rank = c.slice(0, -1), [sign, suit] = SUITS[c.slice(-1)], e = el("span", `card${"HD".includes(c.slice(-1)) ? " redsuit" : ""}`);
    e.append(el("b", "", rank), el("span", "", sign)); e.setAttribute("aria-label", `${FACES[rank] ?? rank} of ${suit}`); return e;
  };

  const BOARDS = {
    slot(board, moves) {
      const canvas = el("canvas", "reels"); canvas.width = 960; canvas.height = 560; canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", `${game.name}: five reels, three rows`);
      board.append(canvas);
      const reels = new E.Reels(canvas); reels.setGame(game);
      leave = () => { reels.anim = null; reels.highlight = null; };
      moves.append(move("Spin", "button", async () => {
        const r = wallet.spin(game, bet);
        paint(r.balance_before - r.bet); reels.setBanner("");
        if (still) reels.show(r.stops); else await reels.spinTo(r.stops, 1100);          // every reel takes its usual time: none is held back to tease
        reels.showWins(r.wins, r.win > r.bet);
        if (r.bonus) reels.setBanner(`${r.bonus.spins.length} free spins paid ${n(r.bonus.win)}`);
        say(r, r.bonus ? `${r.scatters} scatters gave ${r.bonus.spins.length} free spins at ${r.bonus.multiplier}x.` : "");
      }));
    },

    roulette(board, moves) {
      const CHOICES = [["red", "Red"], ["black", "Black"], ["odd", "Odd"], ["even", "Even"], ["low", "1 to 18"], ["high", "19 to 36"], ["first", "1 to 12"], ["second", "13 to 24"], ["third", "25 to 36"]];
      let on = "red";
      const seen = [];
      const picks = el("div", "picks"), ball = el("div", "ball", "?"), past = el("p", "typed past", ""), number = el("input"), label = el("label", "", "or one number, 0 to 36 ");
      picks.setAttribute("role", "group"); picks.setAttribute("aria-label", "Where the bet goes");
      const mark = () => { for (const b of picks.querySelectorAll("button")) b.setAttribute("aria-pressed", b.value === on); if (/^\d+$/.test(on)) number.value = on; else number.value = ""; };
      for (const [value, text] of CHOICES) { const b = el("button", "chipbtn", text); b.type = "button"; b.value = value; b.addEventListener("click", () => { on = value; mark(); }); picks.append(b); }
      number.type = "number"; number.min = 0; number.max = 36; number.inputMode = "numeric";
      number.addEventListener("input", () => { if (/^\d{1,2}$/.test(number.value) && Number(number.value) <= 36) { on = String(Number(number.value)); for (const b of picks.querySelectorAll("button")) b.setAttribute("aria-pressed", false); } });
      label.append(number); picks.append(label); board.append(ball, picks, past); mark();
      moves.append(move("Spin the wheel", "button", async () => {
        const r = wallet.wheel([{ on, stake: bet }]), k = r.table.number;
        ball.textContent = k; ball.className = `ball ${E.colour(k)}`;
        past.textContent = `Before it: ${seen.slice(0, 10).join(", ") || "nothing yet"}`; seen.unshift(k);
        say(r, `The ball stopped on ${k}, ${E.colour(k)}. Your bet was on ${/^\d+$/.test(on) ? on : CHOICES.find(([v]) => v === on)[1].toLowerCase()}.`);
      }));
    },

    blackjack(board, moves) {
      const HOW = { bust: "You went past 21.", blackjack: "Twenty-one in two cards. It pays 3 to 2.", won: "You beat the dealer.", push: "A tie. The bet comes back.", lost: "The dealer has it." };
      const theirs = el("div", "handrow"), mine = el("div", "handrow"), felt = el("div", "felt");
      felt.append(el("p", "kicker", "Dealer"), theirs, el("p", "kicker", "You"), mine); board.append(felt);
      let cards = 0;
      const row = (at, hand, hidden) => at.replaceChildren(...hand.map(card), el("b", "typed", hidden ? "" : String(E.total(hand)[0])));
      const deal = move("Deal", "button", async () => show(wallet.deal(bet)));
      const hit = move("Hit", "button", async () => show(wallet.play("hit", cards))), stand = move("Stand", "button plain", async () => show(wallet.play("stand", cards)));
      const show = (h) => {
        row(theirs, h.dealer, h.open); row(mine, h.player, false); cards = h.player.length; locked = h.open;
        deal.hidden = h.open; hit.hidden = stand.hidden = !h.open;
        if (h.open) { $("play-result").className = "result"; $("play-result").textContent = `You hold ${E.total(h.player)[0]}. The dealer shows one card.`; }
        else say(h.round, HOW[h.round.table.how]);
      };
      hit.hidden = stand.hidden = true; moves.append(deal, hit, stand);
      theirs.append(card("?"), card("?")); mine.append(card("?"), card("?"));
      leave = () => { if (locked) { wallet.finishHand(); locked = false; } };          // walking away from a hand is a stand, not a way out of it
    },

    higher(board, moves) {
      const a = el("div", "handrow"), felt = el("div", "felt");
      felt.append(el("p", "kicker", "First card, then the next"), a); board.append(felt);
      let first;
      const up = move("", "button", async () => guess("higher")), down = move("", "button", async () => guess("lower")), next = move("Next card", "button plain", async () => turn());
      const pays = () => { up.textContent = `Higher pays ${n(E.higherPay(bet, first, "higher", "AS"))}`; down.textContent = `Lower pays ${n(E.higherPay(bet, first, "lower", "2S"))}`; };
      const turn = () => { first = wallet.turn().first; a.replaceChildren(card(first), card("?")); up.hidden = down.hidden = false; next.hidden = true; pays(); $("play-result").className = "result"; $("play-result").textContent = "Is the next card higher or lower? The same rank loses."; };
      const guess = (side) => {
        const r = wallet.guess(side, bet); a.replaceChildren(card(r.table.first), card(r.table.second)); up.hidden = down.hidden = true; next.hidden = false;
        say(r, `You called ${side}.`);
      };
      moves.append(up, down, next); onBet = pays; turn();
    },

    drop(board, moves) {
      const bins = el("ol", "bins");
      const show = (counts) => bins.replaceChildren(...E.SLOTS.map((x, i) => { const li = el("li"); li.append(el("span", "balls", "●".repeat(counts[i])), el("b", "typed", `${x}x`)); li.setAttribute("aria-label", `${counts[i]} in the ${x}x slot`); return li; }));
      board.append(el("p", "kicker", "Ten balls, a tenth of the bet on each"), bins); show(Array(9).fill(0));
      moves.append(move("Drop ten balls", "button", async () => {
        const r = wallet.drop(bet), counts = Array(9).fill(0);
        for (const p of r.table.paths) counts[E.landed(p)]++;
        show(counts); say(r);
      }));
    },

    race(board, moves) {
      let on = 0;
      const picks = el("div", "picks"), order = el("ol", "finish");
      picks.setAttribute("role", "group"); picks.setAttribute("aria-label", "Your duck");
      const mark = () => { for (const b of picks.children) b.setAttribute("aria-pressed", Number(b.value) === on); };
      E.DUCKS.forEach((name, i) => { const b = el("button", "chipbtn", name); b.type = "button"; b.value = i; b.addEventListener("click", () => { on = i; mark(); }); picks.append(b); });
      board.append(el("p", "kicker", "Choose a duck"), picks, order); mark();
      moves.append(move("Start the race", "button", async () => {
        const r = wallet.race(on, bet), came = r.table.order.indexOf(on) + 1;
        order.replaceChildren(...r.table.order.map((d) => el("li", d === on ? "yours" : "", `🦆 ${E.DUCKS[d]}${d === on ? ", yours" : ""}`)));
        say(r, came === 1 ? `${E.DUCKS[on]} won.` : `${E.DUCKS[r.table.order[0]]} won. ${E.DUCKS[on]} came ${ordinal(came)}.`);
      }));
    },

    tumble(board, moves) {
      const THINGS = ["🧤", "☂️", "🔑", "🧣", "👓", "🧢", "🧸"], grid = el("div", "cupboard"), told = el("p", "typed", "The cupboard is shut.");
      grid.setAttribute("role", "img");
      const show = (step) => {          // each column is kept from the bottom up, and drawn from the top down
        grid.replaceChildren(...[4, 3, 2, 1, 0].flatMap((row) => step.grid.map((col) => el("span", step.hits.includes(col[row]) ? "hit" : "", THINGS[col[row]]))));
        grid.setAttribute("aria-label", step.hits.length ? `Enough match: ${step.hits.map((s) => THINGS[s]).join(" ")}` : "Nothing matches");
      };
      board.append(grid, told);
      moves.append(move("Open the cupboard", "button", async () => {
        const r = wallet.tumble(bet), drawn = r.table.columns.map((s) => [...s].map(Number)), at = Array(6).fill(0);
        const { steps } = E.tumble(bet, (c) => drawn[c][at[c]++]);          // the same draws, played back to show each fall
        paint(r.balance_before - r.bet);
        for (const [i, step] of steps.entries()) {
          show(step);
          told.textContent = step.hits.length ? `Fall ${i + 1}, at ${step.times}x: ${n(bet * step.won / 10)} paid, and they go.` : i ? "Nothing else matches." : "Nothing matches.";
          if (i < steps.length - 1) await wait(750);
        }
        say(r);
      }));
    },

    classic(board, moves) {
      const FACE = { 7: "7", B: "BAR", L: "🔔", M: "🍋", C: "🍒", "-": "" }, NAME = { 7: "seven", B: "bar", L: "bell", M: "lemon", C: "cherry", "-": "blank" };
      const windows = el("div", "windows"); windows.setAttribute("role", "img");
      const show = (s) => { windows.replaceChildren(...[...s].map((k) => el("span", "", FACE[k]))); windows.setAttribute("aria-label", [...s].map((k) => NAME[k]).join(", ")); };
      board.append(windows); show("---");
      moves.append(move("Pull", "button", async () => { const r = wallet.pull(bet); show(r.table.shown); say(r); }));
    },

    freezer(board, moves) {
      const shelves = el("div", "shelves"), told = el("p", "typed", "Fifteen shelves, all empty.");
      shelves.setAttribute("role", "img");
      const show = (first, later) => {
        const at = new Map([...first.map(([c, v]) => [c, [v, ""]]), ...later.map(([c, v]) => [c, [v, " new"]])]);
        shelves.replaceChildren(...Array.from({ length: 15 }, (_, c) => el("span", at.has(c) ? `block${at.get(c)[1]}` : "", at.has(c) ? `${at.get(c)[0] / 10}x` : "")));
        shelves.setAttribute("aria-label", `${at.size} of 15 shelves hold a block`);
      };
      board.append(shelves, told); show([], []);
      moves.append(move("Open the freezer", "button", async () => {
        const r = wallet.freeze(bet), { first, tries } = r.table, later = tries.flat();
        show(first, later);
        told.textContent = first.length < 5 ? `${first.length} ${first.length === 1 ? "block" : "blocks"} landed. It takes 5 to hold, so they melt.`
          : `${first.length} blocks held. ${tries.length} more ${tries.length === 1 ? "try" : "tries"} brought ${later.length} more${first.length + later.length === 15 ? ", and all 15 adds 100x" : ""}.`;
        say(r);
      }));
    },
  };

  // ------------------------------------------------------------------ the lobby and the stage

  const TITLE = $("play-title").textContent, RULES = $("play-rules").textContent;
  const lobby = () => {
    leave?.(); leave = onBet = game = null; locked = false;
    $("play-stage").hidden = true; $("play-lobby").hidden = false; $("play-title").textContent = TITLE; $("play-rules").textContent = RULES;
    $("play-result").textContent = ""; paint();
  };
  const enter = (id) => {
    leave?.(); leave = onBet = null; locked = false;
    game = GAMES.find((g) => g.id === id);
    const free = game.kind === "slot" ? ` Ten lines, paid from the first reel across. ${Object.entries(game.free_spins).map(([k, v]) => `${k} scatters give ${v} free spins`).join(", ")}, each at ${game.free_multiplier}x.` : "";
    $("play-title").textContent = game.name; $("play-rules").textContent = `${game.blurb} ${game.rules}${free}`.trim();
    $("play-return").textContent = `Published return: ${game.shown}${game.note ? `, ${game.note}` : ""}. Over time the game keeps the rest, whatever you do.`;
    $("play-result").className = "result"; $("play-result").textContent = "";
    $("play-board").replaceChildren(); $("play-moves").replaceChildren();
    $("play-lobby").hidden = true; $("play-stage").hidden = false;
    (BOARDS[game.id] ?? BOARDS.slot)($("play-board"), $("play-moves"));
    paint(); $("play-stage").scrollIntoView({ block: "start" });
  };

  const start = () => {
    if (wallet) return;
    try { open(); } catch { $("play-lobby").replaceChildren(el("li", "", "Free play needs a browser that lets a page keep a small note of your credits, and this one refused.")); $("play-fresh").hidden = true; return; }
    for (const b of E.BETS) { const k = el("button", "chipbtn", n(b)); k.type = "button"; k.value = b; k.addEventListener("click", () => { bet = b; onBet?.(); paint(); }); $("play-bets").append(k); }
    $("play-lobby").replaceChildren(...GAMES.map((g) => {
      const li = el("li", "sheet"), b = el("button", "button", "Play"); b.type = "button"; b.setAttribute("aria-label", `Play ${g.name}`);
      b.addEventListener("click", () => enter(g.id));
      li.append(el("p", "kicker", g.kind === "slot" ? "Five reels" : "Table"), el("h2", "", g.name), el("p", "", g.blurb), el("p", "typed", `Published return ${g.shown}`), b); return li;
    }));
    $("play-back").addEventListener("click", lobby);
    $("play-fresh").addEventListener("click", () => {
      if (busy) return;
      const id = game?.id; leave = null; locked = false;
      localStorage.removeItem(wallet.key); open();
      id ? enter(id) : lobby();
      $("play-result").textContent = `A fresh ${n(STACK)}. It is worth exactly what the last one was.`;
    });
    paint();
  };
  addEventListener("otto:view", (e) => { if (e.detail === "free-play") start(); });
})();

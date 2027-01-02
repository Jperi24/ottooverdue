// The arithmetic machine: one of the show's games, played many times over, to show what its published return does to a stack.
// The rules are the show's own (engine.js). `quick` is the same line rule written for speed, and tests/test_site.py holds the two to the same answer.
(() => {
  "use strict";
  const E = window.OTTO_ENGINE, GAMES = window.OTTO_GAMES;
  const { LINES, ROWS, BLOCKS, DECK, DUCKS, FIRST, REEL } = E;

  // Random whole numbers below n, with no modulo bias, drawn from the browser's own source a block at a time.
  const pool = new Uint32Array(16384);
  let at = pool.length;
  function randomInt(n) {
    const limit = Math.floor(0x100000000 / n) * n;
    for (;;) {
      if (at >= pool.length) { crypto.getRandomValues(pool); at = 0; }
      const v = pool[at++];
      if (v < limit) return v % n;
    }
  }

  // One slot game, ready to be spun quickly. pay(stops) is what the ten lines pay in line units, scatters(stops) how many reels show one.
  function quick(game) {
    const names = [...Object.keys(game.pays), "W", "S"].filter((s, i, a) => a.indexOf(s) === i), W = names.indexOf("W"), S = names.indexOf("S");
    const top = names.indexOf(Object.keys(game.pays).reduce((a, b) => (game.pays[b][2] > game.pays[a][2] ? b : a)));
    const pays = names.map((s) => game.pays[s] ?? [0, 0, 0]), strips = game.strips.map((strip) => Int8Array.from(strip, (s) => names.indexOf(s)));
    const seen = new Int8Array(5 * ROWS);
    const look = (stops) => { for (let r = 0; r < 5; r++) { const strip = strips[r], len = strip.length; for (let row = 0; row < ROWS; row++) seen[r * ROWS + row] = strip[(stops[r] + row) % len]; } };
    return {
      lengths: strips.map((s) => s.length),
      pay(stops) {
        look(stops);
        let sum = 0;
        for (const line of LINES) {
          let target = -1;
          for (let r = 0; r < 5; r++) { const s = seen[r * ROWS + line[r]]; if (s !== W) { target = s; break; } }
          if (target < 0 || target === S) target = top;
          let count = 0;
          for (let r = 0; r < 5; r++) { const s = seen[r * ROWS + line[r]]; if (s !== target && s !== W) break; count++; }
          if (count >= 3) sum += pays[target][count - 3];
        }
        return sum;
      },
      scatters(stops) {
        look(stops);
        let k = 0;
        for (let r = 0; r < 5; r++) if (seen[r * ROWS] === S || seen[r * ROWS + 1] === S || seen[r * ROWS + 2] === S) k++;
        return k;
      },
    };
  }

  // What one round of a game gives back for a bet of `bet`. Each draws what engine.js draws for the show and pays by the same function.
  function rounds(game, bet, rnd = randomInt) {
    if (game.kind === "slot") {
      const q = quick(game), stops = [0, 0, 0, 0, 0], unit = bet / LINES.length;
      const draw = () => { for (let r = 0; r < 5; r++) stops[r] = rnd(q.lengths[r]); };
      return () => {
        draw();
        let win = q.pay(stops) * unit;
        const free = game.free_spins[q.scatters(stops)] ?? 0;
        for (let k = 0; k < free; k++) { draw(); win += q.pay(stops) * unit * game.free_multiplier; }
        return win;
      };
    }
    const first = DECK.filter((c) => FIRST.includes(c.slice(0, -1))), paths = Array.from({ length: 10 }, () => Array(8).fill(0)), ducks = DUCKS.map((_, i) => i);
    return {
      roulette: () => E.roulettePay([{ on: "red", stake: bet }], rnd(37)),
      higher: () => { const a = first[rnd(first.length)]; let b = DECK[rnd(52)]; while (b === a) b = DECK[rnd(52)]; return E.higherPay(bet, a, "higher", b); },
      drop: () => { for (const p of paths) for (let i = 0; i < 8; i++) p[i] = rnd(2); return E.dropPay(bet, paths); },
      race: () => E.racePay(bet, 0, E.shuffled(ducks, rnd)),
      tumble: () => E.tumble(bet, () => rnd(7)).win,
      classic: () => E.gripe(bet, REEL[rnd(32)] + REEL[rnd(32)] + REEL[rnd(32)]),
      freezer: () => {
        const empty = new Set(Array(15).keys()), tries = [];
        const land = (oneIn) => [...empty].filter(() => rnd(oneIn) === 0).map((cell) => { let k = rnd(100); empty.delete(cell); return [cell, BLOCKS.find(([, w]) => (k -= w) < 0)[0]]; });
        const start = land(5);
        if (start.length >= 5) for (let left = 3; left && empty.size;) { const more = land(15); tries.push(more); left = more.length ? 3 : left - 1; }
        return E.freezer(bet, start, tries);
      },
    }[game.id] ?? null;          // a hand of cards depends on how it is played, so the machine leaves that game out
  }
  const PLAYED = { roulette: "every bet on red", higher: "calling higher every time", race: "the same duck every race" };

  // A long run, kept as a handful of numbers and a line to draw. step(count) plays that many more rounds.
  function run(game, bet, stack, rnd = randomInt) {
    const play = rounds(game, bet, rnd), POINTS = 400;
    const s = { played: 0, staked: 0, back: 0, nothing: 0, less: 0, more: 0, best: 0, dry: 0, longest: 0, lasted: null, line: [0], every: 1 };
    s.step = (count) => {
      for (let i = 0; i < count; i++) {
        const win = play();
        s.played++; s.staked += bet; s.back += win;
        if (win === 0) { s.nothing++; if (++s.dry > s.longest) s.longest = s.dry; } else s.dry = 0;
        if (win > 0 && win < bet) s.less++;
        if (win > bet) s.more++;
        if (win > s.best) s.best = win;
        if (s.lasted === null && stack + s.back - s.staked < bet) s.lasted = s.played;
        if (s.played % s.every === 0) {
          s.line.push(s.back - s.staked);
          if (s.line.length > 2 * POINTS) { s.line = s.line.filter((_, k) => k % 2 === 0); s.every *= 2; }      // keep the line short enough to draw
        }
      }
      return s;
    };
    return s;
  }

  window.OTTO_MATHS = { randomInt, quick, rounds, run };
  if (typeof document === "undefined") return;

  // ------------------------------------------------------------------ the page

  const $ = (id) => document.getElementById(id);
  const n = (x) => Math.round(x).toLocaleString("en-US");
  const pct = (x) => `${(x * 100).toFixed(2)}%`;
  const el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text != null) e.textContent = text; return e; };
  const offered = GAMES.filter((g) => rounds(g, 10));
  for (const g of offered) $("maths-game").add(new Option(`${g.name} (${g.shown})`, g.id));
  for (const b of E.BETS) $("maths-bet").add(new Option(n(b), b, b === 100000, b === 100000));
  $("maths-left-out").textContent = GAMES.filter((g) => !offered.includes(g)).map((g) => `${g.name} is left out, because what a hand of cards gives back depends on how it is played.`).join(" ");

  let busy = false, shown = null;
  const about = () => {
    const g = offered.find((x) => x.id === $("maths-game").value);
    $("maths-about").textContent = [g.blurb, g.rules, `Published return: ${g.shown}${g.note ? `, ${g.note}` : ""}.`, PLAYED[g.id] ? `The machine plays it one way: ${PLAYED[g.id]}.` : ""].filter(Boolean).join(" ");
  };
  $("maths-game").addEventListener("change", about); about();

  const long = (seconds) => seconds < 90 ? "about a minute" : seconds < 5400 ? `${Math.round(seconds / 60)} minutes` : seconds < 36000 ? `${(seconds / 3600).toFixed(1)} hours` : `${n(seconds / 3600)} hours`;
  const figure = (big, small) => { const d = el("div", "stat"); d.append(el("b", "", big), el("span", "", small)); return d; };
  const draw = () => {
    if (!shown) return;
    const { s, game, bet, stack, seconds } = shown, chart = $("maths-chart"), W = chart.clientWidth, H = 260, NS = "http://www.w3.org/2000/svg";
    const kept = s.staked - s.back, edge = 1 - game.exact_rtp;
    $("maths-head").textContent = `${n(s.played)} ${game.kind === "slot" ? "spins" : "rounds"} of ${game.name} in ${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)} seconds`;
    $("maths-sum").textContent = `Of ${n(s.staked)} play credits staked, ${n(s.back)} came back. That is ${pct(s.back / s.staked)}, against a published ${game.shown}. The House kept ${kept >= 0 ? n(kept) : `nothing, and gave ${n(-kept)} on top`}.`;
    $("maths-stats").replaceChildren(
      figure(pct(s.nothing / s.played), "of rounds gave nothing back"),
      figure(pct(s.less / s.played), "gave back less than the bet"),
      figure(pct(s.more / s.played), "gave back more than the bet"),
      figure(`${n(s.best / bet)}x`, `the best single round, ${n(s.best)}`),
      figure(n(s.longest), "rounds in a row with nothing, at the worst"),
      figure(s.lasted ? n(s.lasted) : "All of them", s.lasted ? `rounds until a stack of ${n(stack)} could not cover a bet` : `rounds survived by a stack of ${n(stack)}`));
    $("maths-said").textContent = s.back > s.staked
      ? "This run finished ahead. It happens, and it is why people stay. Run it again and watch what it does next."
      : s.lasted ? `The stack lasted ${n(s.lasted)} rounds. At a round every three seconds, that is ${long(s.lasted * 3)} of the same result arriving slowly.`
      : "The stack survived this run. Run it again. The dashed line is where every run is heading.";
    if (!W) return;
    const v = s.line, last = v.length - 1, expect = -edge * bet * s.played, lo = Math.min(...v, expect), hi = Math.max(...v, 0);
    const y = (x) => 22 + (1 - (x - lo) / (hi - lo || 1)) * (H - 44), x = (i) => 4 + i / (last || 1) * (W - 8);
    const add = (tag, a, text) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (text) e.textContent = text; chart.append(e); };
    chart.replaceChildren(); chart.setAttribute("viewBox", `0 0 ${W} ${H}`);
    add("line", { x1: 4, x2: W - 4, y1: y(0), y2: y(0), stroke: "#1a1410", "stroke-width": 2 });
    add("line", { x1: 4, x2: W - 4, y1: y(0), y2: y(expect), stroke: "#1a1410", "stroke-width": 2, "stroke-dasharray": "6 6" });
    add("path", { d: v.map((b, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(b).toFixed(1)}`).join(""), fill: "none", stroke: v[last] < 0 ? "#d8412f" : "#23614e", "stroke-width": 3, "stroke-linejoin": "round" });
    add("circle", { cx: x(last), cy: y(v[last]), r: 6, fill: "#1a1410" });
    add("text", { x: 8, y: y(0) - 8, "font-size": 15, fill: "#1a1410" }, "Level");
    add("text", { x: W - 8, y: 16, "text-anchor": "end", "font-size": 15, fill: "#1a1410" }, W < 600 ? "Dashed: what the return predicts" : `Dashed: what the published return predicts, ${n(-expect)} behind`);
    chart.setAttribute("aria-label", `The result of this run, round by round. It ends ${n(Math.abs(v[last]))} ${v[last] < 0 ? "behind" : "ahead"}. The published return predicts ${n(-expect)} behind.`);
  };
  new ResizeObserver(draw).observe($("maths-chart"));

  $("maths-run").addEventListener("click", () => {
    if (busy) return;
    const game = offered.find((x) => x.id === $("maths-game").value), bet = Number($("maths-bet").value), stack = Number($("maths-stack").value), count = Number($("maths-count").value);
    const s = run(game, bet, stack), began = performance.now();
    let size = 2000;
    busy = true; $("maths-run").disabled = true;
    const more = () => {
      const t = performance.now();
      s.step(Math.min(size, count - s.played));
      size = Math.max(500, Math.round(size * 40 / Math.max(1, performance.now() - t)));      // about 40 thousandths of a second a piece, so the page stays awake
      $("maths-progress").textContent = `${n(s.played)} of ${n(count)}`;
      if (s.played < count) return setTimeout(more);
      busy = false; $("maths-run").disabled = false; $("maths-run").textContent = "Run it again";
      shown = { s, game, bet, stack, seconds: (performance.now() - began) / 1000 };
      $("maths-out").hidden = false; $("maths-progress").textContent = ""; draw();
    };
    more();
  });
})();

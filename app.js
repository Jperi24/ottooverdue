// Otto Overdue's site: the scoreboard, blind ranking, Beat Otto and every team, on one page. The arithmetic machine is maths.js and free play is play.js.
// Every figure comes from data.js, which the show's computer writes. A visitor's own lists, calls and credits stay in their browser. Nothing is sent anywhere.
(() => {
  "use strict";
  const D = window.OTTO, R = D.record;
  const $ = (id) => document.getElementById(id);
  const n = (x) => Math.round(x).toLocaleString("en-US");
  const el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text != null) e.textContent = text; return e; };
  const day = (ms, more) => new Date(ms).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "long", hour: "numeric", minute: "2-digit", ...more }) + " ET";
  const ordinal = (k) => k + (k % 100 >= 11 && k % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][k % 10] || "th");
  const kept = {};     // what this visit has written. The browser may refuse to keep anything longer, and the pages work without it
  const saved = {
    read(key, fallback) { if (key in kept) return kept[key]; try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
    write(key, value) { kept[key] = value; try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* kept for this visit only */ } },
  };

  // ------------------------------------------------------------------ which view is showing

  const VIEWS = { scoreboard: "view-home", "blind-ranking": "view-rank", "beat-otto": "view-beat", teams: "view-teams", team: "view-team", maths: "view-maths", "free-play": "view-play", gate: "view-gate", about: "view-about" };
  const ADULT = "otto.adult.v1", ASKED = ["maths", "free-play"];        // the two views about games of chance ask once whether the visitor is an adult
  const show = (jump) => {
    const hash = location.hash.slice(1), team = hash.startsWith("team-") && (D.teams || []).find((t) => t.id === hash.slice(5));
    const name = team ? "team" : hash in VIEWS && hash !== "team" && hash !== "gate" ? hash : "scoreboard", held = ASKED.includes(name) && saved.read(ADULT, false) !== true;
    for (const [view, id] of Object.entries(VIEWS)) $(id).hidden = view !== (held ? "gate" : name);
    for (const a of document.querySelectorAll("nav a[data-view]")) a.dataset.view === (team ? "teams" : name) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    if (name === "beat-otto") drawBeat();
    document.title = "Otto Overdue";
    if (team) drawTeam(team);
    if (jump) scrollTo(0, 0);
    if (!held) dispatchEvent(new CustomEvent("otto:view", { detail: name }));
  };
  addEventListener("hashchange", () => show(true));
  $("gate-yes").addEventListener("click", () => { saved.write(ADULT, true); show(true); });
  // Everything this site has kept in this browser, gone at a press: lists, calls, credits and the answer about age.
  $("forget").addEventListener("click", () => {
    for (const key of Object.keys(kept)) delete kept[key];
    try { for (const key of Object.keys(localStorage)) if (key.startsWith("otto.") || key.startsWith("wallet:site-")) localStorage.removeItem(key); } catch { /* nothing was kept */ }
    $("forgot").textContent = "Gone. This browser holds nothing of yours from this site now.";
    setTimeout(() => location.reload(), 1200);
  });

  if (D.sample) { $("sample").hidden = false; $("sample-text").textContent = D.sample; }

  // ------------------------------------------------------------------ the scoreboard

  const gap = R.balance - R.opened;
  $("head").textContent = gap > 0 ? "Otto is ahead of the House by" : gap < 0 ? "Otto is behind the House by" : "Otto is exactly level with the House";
  $("ahead").textContent = gap ? n(Math.abs(gap)) : "0";
  $("told").textContent = `play credits, all of them pretend. He started with ${n(R.opened)} and holds ${n(R.balance)}.`;
  $("mouth").setAttribute("d", gap > 0 ? "M122 178Q150 198 178 178" : "M124 186Q150 170 176 186");
  if (R.today) { $("today").hidden = false; $("today").textContent = `Since midnight he has ${R.today > 0 ? "gained" : "lost"} ${n(Math.abs(R.today))}.`; }
  $("screen-play").addEventListener("click", () => {          // nothing is asked of Kick until the visitor asks for it
    const frame = el("iframe"); frame.src = "https://player.kick.com/ottooverdue"; frame.title = "Otto Overdue, live on Kick"; frame.allow = "autoplay; fullscreen";
    $("screen").replaceChildren(frame); $("screen").classList.add("playing");
  });
  $("season").textContent = `${R.season}: ${n(R.spins)} of ${n(R.target)} spins`;
  // The seasons before this one, as they ended. Each began again from the same stack, so none of them carries over.
  const ended = (p) => `${p.name} ended on ${new Date(p.ended * 1000).toLocaleString("en-US", { timeZone: "America/New_York", month: "long", day: "numeric" })} after ${n(p.spins)} spins, `
    + (p.score > 0 ? `ahead of the House by ${n(p.score)}.` : p.score < 0 ? `behind the House by ${n(-p.score)}.` : "exactly level with the House.");
  if (R.past?.length) { $("past").hidden = false; $("past").textContent = `${R.past.slice(-3).reverse().map(ended).join(" ")} Every season starts again from ${n(R.opened)}.`; }

  const figure = (count, word) => { const e = el("div", `figure ${word}`); e.append(el("b", "", count), el("span", "", word)); return e; };
  const tally = (who, right, wrong) => { const e = el("div", "tallyrow"); if (who) e.append(el("span", "who", who)); e.append(figure(right, "right"), figure(wrong, "wrong")); return e; };
  $("score").append(tally("", R.calls.right, R.calls.wrong));
  $("calls").append(...R.calls.rows.map((c) => {
    const li = el("li"), w = c.score[0] > c.score[1] ? 0 : 1;
    li.append(el("span", "", `${c.teams[w]} ${c.score[w]}, ${c.teams[1 - w]} ${c.score[1 - w]}`),
      c.result ? el("b", c.good ? "right" : "wrong", `${c.result[w]} to ${c.result[1 - w]}, ${c.good ? "right" : "wrong"}`) : el("b", "", day(c.starts * 1000, { weekday: "short" })));
    return li;
  }));
  if (!R.calls.rows.length) $("calls").append(el("li", "", "None yet. A call counts only when it is public before the game."));
  $("slips").textContent = `On the stream he also takes a side in real games, with pretend credits: ${R.slips.won} right and ${R.slips.lost} wrong so far.`;
  $("back").textContent = `This season ${R.returned == null ? "nothing has" : `${R.returned.toFixed(2)}% of what he played has`} come back.${R.published == null ? "" : ` The published return of the games he chose is ${R.published.toFixed(2)}%.`} Every game on his show is built to keep a share over time, so the longer he plays, the more he should be behind.`;
  $("made").textContent = `Figures from ${day(R.made * 1000, { month: "long", day: "numeric" })}.`;

  $("today-list").textContent = D.lists[0].title;
  const starts = (g) => Date.parse(g.starts), games = [...D.games].sort((a, b) => starts(a) - starts(b));
  const tick = () => {
    const now = Date.now(), game = games.find((g) => starts(g) > now), s = R.shows.find((x) => x.at * 1000 > now);
    $("next-game").textContent = game ? `${game.teams[0]} at ${game.teams[1]}` : "No game on the sheet";
    $("next-game-when").textContent = game ? `${day(starts(game))}. Call it before he does.` : "He calls the big ones a few hours before they start.";
    if (!s) { $("nextname").textContent = "Next show"; $("count").textContent = "Every day"; $("when").textContent = "at 1 PM and 8 PM ET, or just before the day's big game."; return; }
    const left = Math.floor((s.at * 1000 - now) / 1000), m = Math.floor(left / 60);
    $("nextname").textContent = `Next show: ${s.name}`; $("count").textContent = m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min ${left % 60} s`; $("when").textContent = day(s.at * 1000);
  };
  tick(); setInterval(tick, 1000);

  // His credits over the season, against the level line he started on.
  const chart = $("chart"), draw = () => {
    const W = chart.clientWidth, H = 230; if (!W) return;
    const v = [...R.curve, R.balance], lo = Math.min(...v, R.opened), hi = Math.max(...v, R.opened), NS = "http://www.w3.org/2000/svg";
    const y = (x) => 24 + (1 - (x - lo) / (hi - lo || 1)) * (H - 48), x = (i) => i / (v.length - 1 || 1) * (W - 8);
    const add = (tag, a, text) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (text) e.textContent = text; chart.append(e); };
    chart.replaceChildren(); chart.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const p = v.map((b, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(b).toFixed(1)}`).join(""), base = y(R.opened), ink = gap < 0 ? "#d8412f" : "#23614e";
    add("path", { d: `${p}L${x(v.length - 1)} ${base}L0 ${base}Z`, fill: ink, opacity: 0.22 });
    add("path", { d: p, fill: "none", stroke: ink, "stroke-width": 4, "stroke-linejoin": "round" });
    add("line", { x1: 0, x2: W, y1: base, y2: base, stroke: "#1a1410", "stroke-width": 2, "stroke-dasharray": "6 6" });
    add("text", { x: W - 4, y: base > 40 ? base - 8 : base + 20, "text-anchor": "end", "font-size": 15, fill: "#1a1410" }, W < 600 ? "Level" : `Level with the House, ${n(R.opened)}`);
    add("circle", { cx: x(v.length - 1), cy: y(R.balance), r: 7, fill: "#1a1410" });
  };
  new ResizeObserver(draw).observe(chart);

  // ------------------------------------------------------------------ blind ranking

  const DONE = "otto.rank.v1", DOING = "otto.rank.doing.v1";       // finished lists, and the one in progress: for each line, the name filed on it
  const WORDS = { 5: "Five", 10: "Ten" };
  const VERDICTS = [      // his word on how far apart the two lists are, from none of the way to all of it
    [0, "Identical. One of us should be worried, and it isn't me."],
    [0.2, "Close. Suspiciously close. Have you been reading my desk?"],
    [0.45, "We disagree the way colleagues do. Quietly, and for years."],
    [0.7, "That is a different list. I respect it the way I respect a fire drill."],
    [1, "You have filed them upside down. I admire the commitment."],
  ];
  let list, placed;

  const sound = (lines, of) => Array.isArray(lines) && lines.length === of.items.length && lines.every((name, i) => name === null || (of.items.some((it) => it.name === name) && lines.indexOf(name) === i));
  const blank = (of) => of.items.map(() => null);
  const apart = (of, lines) => lines.map((name, i) => Math.abs(i + 1 - of.items.find((it) => it.name === name).place));
  const total = (of, lines) => apart(of, lines).reduce((a, b) => a + b, 0);
  const most = (of) => Math.floor(of.items.length ** 2 / 2);        // two lists cannot be further apart than one read backwards
  const places = (k) => k === 1 ? "1 place" : `${k} places`;

  const openList = (id) => {
    list = D.lists.find((l) => l.id === id) || D.lists[0];
    const done = saved.read(DONE, {})[list.id], doing = saved.read(DOING, {});
    placed = sound(done, list) && !done.includes(null) ? done : doing.id === list.id && sound(doing.placed, list) ? doing.placed : blank(list);
    $("rank-title").textContent = list.title;
    $("rank-rules").textContent = `${WORDS[list.items.length] || list.items.length} things, one at a time, in the order Otto got them. File each on a line before you see the next. No take-backs.`;
    $("form-name").textContent = "Ranked blind. No take-backs."; $("form-top").textContent = list.top;
    drawLists(); placed.includes(null) ? drawPlay() : drawResult();
  };

  const drawPlay = (fresh) => {
    const step = placed.filter(Boolean).length, item = list.items[step], memo = $("rank-item");
    $("rank-play").hidden = false; $("rank-result").hidden = true;
    memo.replaceChildren(el("p", "kicker", `On the desk: ${step + 1} of ${list.items.length}`), el("div", "art", item.art), el("h2", "", item.name));
    if (item.about) memo.append(el("p", "", item.about));
    if (item.fact) memo.append(el("p", "typed", item.fact));
    memo.append(el("p", "how", step === list.items.length - 1 ? "One line is left. It goes there." : "Where does it go? Choose a line. It stays there."));
    $("rank-form").replaceChildren(...placed.map((name, i) => {
      const li = el("li", name ? (i === fresh ? "filed fresh" : "filed") : "");
      if (name) { li.append(el("span", "num", i + 1), el("span", "typed name", `${list.items.find((it) => it.name === name).art} ${name}`), el("span", "stamp", "Filed")); return li; }
      const b = el("button"); b.type = "button"; b.setAttribute("aria-label", `File ${item.name} at number ${i + 1}`);
      b.append(el("span", "num", i + 1), el("span", "dots"), el("span", "here", "File it here"));
      b.addEventListener("click", () => file(i)); li.append(b); return li;
    }));
  };

  const file = (i) => {
    const item = list.items[placed.filter(Boolean).length];
    placed[i] = item.name;
    if (placed.includes(null)) {
      saved.write(DOING, { id: list.id, placed });
      drawPlay(i); $("rank-said").textContent = `${item.name} is filed at number ${i + 1}. Next: ${list.items[placed.filter(Boolean).length].name}.`;
      $("rank-form").querySelector("button")?.focus({ preventScroll: true });
    } else {
      saved.write(DONE, { ...saved.read(DONE, {}), [list.id]: placed }); saved.write(DOING, {});
      drawLists(); drawResult(); $("rank-said").textContent = `${item.name} is filed at number ${i + 1}. Your list is finished.`;
      $("rank-result").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };

  const drawResult = () => {
    const gaps = apart(list, placed), sum = total(list, placed), share = sum / most(list);
    $("rank-play").hidden = true; $("rank-result").hidden = false;
    $("apart").textContent = sum; $("apart-label").textContent = sum === 0 ? "places apart. The same list as Otto." : `${sum === 1 ? "place" : "places"} apart from Otto, over the whole list`;
    $("verdict").textContent = VERDICTS.find(([limit]) => share <= limit)[1];
    $("share-text").textContent = [`Blind ranking: ${list.title}`, gaps.map((g) => g === 0 ? "🟩" : g <= 2 ? "🟨" : "🟥").join(""),
      `${sum === 0 ? "The same list as Otto" : `${places(sum)} apart from Otto`}, an AI character`, "@OttoOverdue on Kick"].join("\n");
    $("share-done").textContent = ""; $("card").hidden = true;
    $("rank-rows").replaceChildren(...placed.map((name, i) => {
      const item = list.items.find((it) => it.name === name), li = el("li"), top = el("div", "row"), chips = el("span", "chips");
      chips.append(el("span", "chip", `Otto: ${ordinal(item.place)}`), el("span", `chip ${gaps[i] === 0 ? "good" : gaps[i] <= 2 ? "near" : "far"}`, gaps[i] === 0 ? "Same place" : `${gaps[i]} apart`));
      top.append(el("span", "num", i + 1), el("span", "typed name", `${item.art} ${name}`), chips);
      li.append(top, el("p", "quote", item.line)); return li;
    }));
    $("rank-video").hidden = !list.video; if (list.video) $("rank-video").href = list.video;
  };

  const drawLists = () => {
    const done = saved.read(DONE, {});
    $("rank-lists").replaceChildren(...D.lists.filter((l) => l !== list).map((l) => {
      const li = el("li"), b = el("button", "link", l.title); b.type = "button";
      b.addEventListener("click", () => { openList(l.id); $("view-rank").scrollIntoView({ block: "start" }); });
      li.append(b, el("b", "", sound(done[l.id], l) && !done[l.id].includes(null) ? `You: ${places(total(l, done[l.id]))} apart` : `${l.items.length} to rank`)); return li;
    }));
  };

  $("rank-again").addEventListener("click", () => {
    const done = saved.read(DONE, {}); delete done[list.id]; saved.write(DONE, done);
    placed = blank(list); drawLists(); drawPlay(); $("view-rank").scrollIntoView({ block: "start" });
  });
  // The same result as a picture, drawn here and saved by the visitor. It names him as an AI character and points only at his handle.
  $("share-card").addEventListener("click", () => {
    const card = $("card"), c = card.getContext("2d"), gaps = apart(list, placed), sum = total(list, placed), W = card.width, H = card.height;
    const font = (size, family, weight = 400) => { c.font = `${weight} ${size}px ${family}`; };
    const lines = (text, x, y, width, step) => { let row = ""; for (const word of text.split(" ")) { if (row && c.measureText(`${row} ${word}`).width > width) { c.fillText(row, x, y); y += step; row = word; } else row = row ? `${row} ${word}` : word; } c.fillText(row, x, y); return y + step; };
    c.fillStyle = "#143c33"; c.fillRect(0, 0, W, H); c.fillStyle = "#f4ead2"; c.fillRect(48, 48, W - 96, H - 96); c.strokeStyle = "#1a1410"; c.lineWidth = 8; c.strokeRect(48, 48, W - 96, H - 96);
    c.fillStyle = "#1a1410"; c.textBaseline = "top"; font(34, "'Instrument Sans', Arial, sans-serif", 700); c.fillText("BLIND RANKING. NO TAKE-BACKS.", 110, 120);
    font(84, "Caprasimo, Georgia, serif"); let y = lines(list.title, 110, 190, W - 220, 92) + 30;
    const size = Math.min(84, (W - 220) / gaps.length - 12);
    gaps.forEach((g, i) => { c.fillStyle = g === 0 ? "#23614e" : g <= 2 ? "#e6b04a" : "#d8412f"; c.fillRect(110 + i * (size + 12), y, size, size); c.strokeRect(110 + i * (size + 12), y, size, size); });
    y += size + 50; c.fillStyle = "#d8412f"; font(360, "Caprasimo, Georgia, serif"); c.fillText(String(sum), 100, y - 30);
    y += 350; c.fillStyle = "#1a1410"; font(52, "'Instrument Sans', Arial, sans-serif", 700); y = lines(sum === 0 ? "The same list as Otto." : `${sum === 1 ? "place" : "places"} apart from Otto, over the whole list`, 110, y, W - 220, 62);
    font(40, "'Courier Prime', 'Courier New', monospace"); lines(VERDICTS.find(([limit]) => sum / most(list) <= limit)[1], 110, y + 26, W - 220, 50);
    font(40, "'Instrument Sans', Arial, sans-serif", 700); c.fillText("Otto is an AI character", 110, H - 220); font(54, "Caprasimo, Georgia, serif"); c.fillText("@OttoOverdue on Kick", 110, H - 170);
    card.hidden = false;
    card.toBlob((blob) => {
      if (!blob) { $("share-done").textContent = "The card is below. Press and hold it to save it."; return; }
      const a = el("a"); a.href = URL.createObjectURL(blob); a.download = `blind-ranking-${list.id}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      $("share-done").textContent = "Saved as a picture. It is also below.";
    });
  });
  $("share-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("share-text").textContent); $("share-done").textContent = "Copied."; }
    catch { getSelection().selectAllChildren($("share-text")); $("share-done").textContent = "Selected. Copy it from here."; }
  });

  // ------------------------------------------------------------------ Beat Otto

  const CALLS = "otto.calls.v1";      // for each game, which side the visitor called: 0 is the away team, 1 the home team
  const ENDED = "otto.ended.v1";      // for each finished game the visitor called: whether they were right, and when it started. Kept after the game leaves the file
  const monday = (ms) => { const d = new Date(new Date(ms).toLocaleString("en-US", { timeZone: "America/New_York" })); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
  const week = (ms, now) => monday(ms) === monday(now);
  let unsealed = false;               // the sample's own switch: show calls whose videos are not out yet
  const won = (score) => score[0] > score[1] ? 0 : 1;
  const final = (g, score) => { const w = won(score); return `${g.teams[w]} ${score[w]}, ${g.teams[1 - w]} ${score[1 - w]}`; };

  function drawBeat() {
    const mine = saved.read(CALLS, {}), now = Date.now(), ended = { ...saved.read(ENDED, {}) };
    for (const g of games) if (g.result && mine[g.id] != null) ended[g.id] = { right: won(g.result) === mine[g.id], at: starts(g) };
    saved.write(ENDED, ended);
    const all = Object.values(ended), right = all.filter((e) => e.right).length, mineWeek = all.filter((e) => week(e.at, now)), hisWeek = R.calls.rows.filter((c) => c.result && week(c.starts * 1000, now));
    $("beat-tally").replaceChildren(tally("You", right, all.length - right), tally("Otto", R.calls.right, R.calls.wrong));
    $("beat-week").textContent = `This week: you ${mineWeek.filter((e) => e.right).length} right and ${mineWeek.filter((e) => !e.right).length} wrong, Otto ${hisWeek.filter((c) => c.good).length} right and ${hisWeek.filter((c) => !c.good).length} wrong. Your record is kept in this browser, so there is no table of everybody yet.`;
    $("beat-games").replaceChildren(...games.map((g) => {
      const li = el("li", "sheet game"), side = mine[g.id], early = now < starts(g), out = Boolean(g.call) && now >= Date.parse(g.public);
      li.append(el("p", "kicker", `${g.league}, ${day(starts(g), { month: "long", day: "numeric" })}`), el("h2", "", `${g.teams[0]} at ${g.teams[1]}`));
      if (g.result) li.append(el("p", "typed", `Final: ${final(g, g.result)}`));
      if (side != null) {
        const yours = el("p", "yours"); yours.append(el("span", "", `You called the ${g.teams[side]}.`), el("span", "stamp", "Locked"));
        if (g.result) yours.append(el("b", won(g.result) === side ? "right" : "wrong", won(g.result) === side ? "Right" : "Wrong"));
        li.append(yours);
      } else if (early) {
        const pair = el("div", "pair");
        g.teams.forEach((team, k) => { const b = el("button", "button", team); b.type = "button"; b.setAttribute("aria-label", `Call the ${team} to win`);
          b.addEventListener("click", () => { saved.write(CALLS, { ...saved.read(CALLS, {}), [g.id]: k }); drawBeat(); }); pair.append(b); });
        li.append(pair);
      } else li.append(el("p", "yours", "This one started without a call from you."));
      const his = el("p", "his");
      if (side == null && early && !unsealed) his.textContent = "His call is sealed until yours is in.";
      else if (!g.call) his.textContent = now < Date.parse(g.public) ? `His call is sealed until his video goes out, ${day(Date.parse(g.public))}.` : "His call is out. It shows here the next time this page is brought up to date.";
      else if (!out && !unsealed) his.textContent = `His call is sealed until his video goes out, ${day(Date.parse(g.public))}.`;
      else {
        his.append(el("span", "typed", `Otto says ${final(g, g.call)}.`));
        if (side != null) his.append(el("span", "", won(g.call) === side ? " You and the machine agree." : " You are against the machine."));
        if (g.result) his.append(el("b", won(g.result) === won(g.call) ? "right" : "wrong", won(g.result) === won(g.call) ? "Right" : "Wrong"));
        if (!out) his.append(el("span", "note", " Not posted yet."));
      }
      li.append(his); return li;
    }));
    if (!games.length) $("beat-games").append(el("li", "", "No game on the sheet yet. He calls the big ones a few hours before they start."));
    $("beat-unseal").hidden = !D.sample || unsealed || !games.some((g) => g.call && now < Date.parse(g.public));
  }
  $("beat-unseal-button").addEventListener("click", () => { unsealed = true; drawBeat(); });

  // ------------------------------------------------------------------ every team

  const TEAMS = D.teams || [];
  const moved = (t) => t.was == null || t.was === t.place ? "" : t.was > t.place ? `Up ${t.was - t.place}` : `Down ${t.place - t.was}`;
  const dated = (iso, more) => day(Date.parse(iso), { weekday: undefined, hour: undefined, minute: undefined, month: "long", day: "numeric", ...more }).replace(" ET", "");
  $("teams-none").hidden = TEAMS.length > 0;
  const LEAGUES = [...new Set(TEAMS.map((t) => t.league))];          // each league is a list of its own, numbered from 1
  $("teams-jump").hidden = LEAGUES.length < 2;
  $("teams-jump").replaceChildren(...LEAGUES.map((league) => { const b = el("button", "chipbtn", league); b.type = "button"; b.addEventListener("click", () => $(`league-${league}`).scrollIntoView({ block: "start" })); return b; }));
  $("teams-leagues").replaceChildren(...LEAGUES.flatMap((league) => {
    const mine = TEAMS.filter((t) => t.league === league), head = el("h2", "", `${league}, week of ${dated(`${mine[0].week}T12:00:00-05:00`)}`), list = el("ol", "teams");
    head.id = `league-${league}`;
    list.append(...mine.map((t) => {
      const li = el("li"), a = el("a", "teamrow"), top = el("span", "teamhead"), move = moved(t);
      a.href = `#team-${t.id}`;
      top.append(el("b", "name", t.name), el("span", "typed", t.record));
      if (move) top.append(el("span", `chip ${t.was > t.place ? "good" : "far"}`, move));
      if (t.video) top.append(el("span", "chip near", "Video"));
      a.append(el("span", "num", t.place), top, el("span", "quote", t.line)); li.append(a); return li;
    }));
    return [head, list];
  }));

  function drawTeam(t) {
    const told = games.filter((g) => g.teams.includes(t.name) && g.call && Date.now() >= Date.parse(g.public)), move = moved(t);
    $("team-kicker").textContent = `${t.league} power rankings`; $("team-name").textContent = t.name; $("team-place").textContent = ordinal(t.place);
    $("team-record").textContent = `${t.record} this season.${move ? ` ${move} from ${ordinal(t.was)} last week.` : t.was ? " The same place as last week." : ""}`;
    $("team-line").textContent = t.line; $("team-line").hidden = !t.line;
    $("team-video").hidden = !t.video; if (t.video) $("team-video").href = t.video;
    $("team-calls-head").textContent = `His calls on the ${t.name}`;
    $("team-calls").replaceChildren(...told.map((g) => {
      const li = el("li"), text = el("span", "", `${g.teams[0]} at ${g.teams[1]}, ${day(starts(g), { hour: undefined, minute: undefined, month: "long", day: "numeric" }).replace(" ET", "")}. He said ${final(g, g.call)}.${g.result ? ` Final: ${final(g, g.result)}.` : ""}`);
      li.append(text, g.result ? el("b", won(g.result) === won(g.call) ? "right" : "wrong", won(g.result) === won(g.call) ? "Right" : "Wrong") : el("b", "", "To come")); return li;
    }));
    if (!told.length) $("team-calls").append(el("li", "", "None yet. A call counts only when it is public before the game."));
    document.title = `${t.name}: Otto Overdue ranks them ${ordinal(t.place)}`;
  }

  openList(D.lists[0].id);
  show(false);
})();

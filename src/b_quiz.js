
/* ---------- question engine (train / exam / learn) ---------- */
const MODES = { train: "Тренировка", exam: "Экзамен", learn: "Учить" };
const MODE_HINT = {
  train: "Ответ проверяется сразу после выбора. Аудио можно слушать сколько угодно.",
  exam: "Как на экзамене: проверка в конце, аудио звучит один раз.",
  learn: "Правильные ответы уже отмечены. Читайте и запоминайте, нажимайте «Почему?», чтобы понять."
};
function letterOf(i) { return LET[i]; }
let LAST_QZ = null; // the quiz built by the latest render, picked up by the exam-paper Antwortbogen

function quiz(cfg) {
  const { vid, sec, items } = cfg;
  const mode = cfg.mode || "train";
  const per = cfg.per || 1;
  const st = {}; // key -> {val, done}
  const W = {};
  const resultBox = h("div", { class: "stack" });
  let finished = false;

  function optLabel(it, val) {
    if (it.kind === "rf") return val === "R" ? "Richtig" : "Falsch";
    if (it.kind === "mc") { const i = LET.indexOf(val); return `${val}) ${it.opts[i]}`; }
    if (it.kind === "gap") { const o = it.opts.find(o => o[0] === val); return o ? `${o[0]}) ${o[1]}` : val; }
    return val === "x" ? "X (нет подходящего)" : val;
  }

  function build(it) {
    const s = st[it.key] = { val: null, done: false };
    const verdict = h("span", { class: "small" });
    const foot = h("div", { class: "qfoot" }, verdict);
    const btns = [];
    let el;
    const choose = (val) => {
      if (s.done || finished) return;
      s.val = val;
      btns.forEach(b => b.classList.toggle("sel", b.dataset.v === val));
      if (it.kind === "gap") sel.classList.toggle("chosen", !!val);
      if (mode === "train") { reveal(it); afterTrain(); }
      paint(it);
      paintProgress();
      cfg.onChange && cfg.onChange();
    };
    let sel = null;
    if (it.kind === "gap") {
      sel = h("select", { id: `g-${vid}-${it.n}`, "aria-label": "Lücke " + it.n },
        h("option", { value: "" }, "…"), it.opts.map(o => h("option", { value: o[0] }, `${o[0]}) ${o[1]}`)));
      sel.onchange = () => choose(sel.value || null);
      const fix = h("span", { class: "fix", hidden: true });
      el = h("span", { class: "gap" }, h("span", { class: "gn" }, it.n), sel, fix);
      W[it.key] = { el, btns, sel, fix, verdict, foot, choose: (v) => { sel.value = v; choose(v); } };
      return el;
    }
    let optsEl;
    if (it.kind === "mc") {
      optsEl = h("div", { class: "opts" }, it.opts.map((o, i) => { const b = h("button", { class: "opt", "data-v": LET[i], onclick: () => choose(LET[i]) }, h("span", { class: "l" }, LET[i] + ")"), h("span", null, o)); btns.push(b); return b; }));
    } else if (it.kind === "rf") {
      optsEl = h("div", { class: "opts rf" }, ["R", "F"].map(v => { const b = h("button", { class: "opt", "data-v": v, onclick: () => choose(v) }, v === "R" ? "Richtig" : "Falsch"); btns.push(b); return b; }));
    } else {
      optsEl = h("div", { class: "letters" }, it.letters.map(l => { const b = h("button", { class: "lb", "data-v": l, onclick: () => choose(l), "aria-label": "Ответ " + l }, l === "x" ? "X" : l); btns.push(b); return b; }));
    }
    el = h("div", { class: "q" }, h("div", { class: "qh" }, h("span", { class: "qn" }, it.n), h("div", { class: "qt" }, it.textEl || it.text)), optsEl, foot);
    W[it.key] = { el, btns, verdict, foot, choose };
    return el;
  }

  function reveal(it) {
    const s = st[it.key], w = W[it.key];
    s.done = true;
    const ok = s.val === it.ans;
    if (it.kind === "gap") {
      w.el.classList.add(ok ? "good" : "badc"); w.sel.disabled = true;
      if (!ok) { w.fix.hidden = false; w.fix.textContent = "→ " + optLabel(it, it.ans); }
      w.el.title = ok ? "Верно" : "Правильно: " + optLabel(it, it.ans);
    } else {
      w.el.classList.add(ok ? "right" : "wrong");
      w.btns.forEach(b => { b.disabled = true; b.classList.remove("sel"); if (b.dataset.v === it.ans) b.classList.add("good"); else if (b.dataset.v === s.val) b.classList.add("badc"); });
      w.verdict.replaceChildren(mode === "learn" ? h("span", { class: "chip ok" }, "Ответ: " + optLabel(it, it.ans)) :
        ok ? h("span", { class: "chip ok" }, "Верно") : h("span", { class: "chip bad" }, s.val ? "Неверно · правильно: " + optLabel(it, it.ans) : "Нет ответа · правильно: " + optLabel(it, it.ans)));
    }
    paint(it);
    cfg.onReveal && cfg.onReveal(it, ok);
  }

  /* Antwortbogen: telc-style answer sheet rows (number · bubbles · number), in sync with the task */
  const marks = {};
  const choicesOf = (it) => it.kind === "rf" ? [["R", "richtig"], ["F", "falsch"]] : it.kind === "mc" ? it.opts.map((o, i) => [LET[i], LET[i]])
    : it.kind === "gap" ? it.opts.map(o => [o[0], o[0]]) : it.letters.map(l => [l, l]);
  function paint(it) {
    const m = marks[it.key]; if (!m) return;
    const s = st[it.key];
    m.forEach(b => { const v = b.dataset.v; b.classList.toggle("on", s.val === v);
      b.classList.toggle("good", s.done && v === it.ans); b.classList.toggle("badc", s.done && s.val === v && v !== it.ans); b.disabled = s.done || finished; });
  }
  function bogen() {
    return h("div", { class: "bg-rows" }, items.map((it, r) => {
      const bs = choicesOf(it).map(([v, l]) => h("button", { class: "bub" + (it.kind === "rf" ? " wide" : ""), "data-v": v, "aria-label": `${it.n}: ${l}`, onclick: () => W[it.key].choose(v) }, h("i"), h("span", null, l)));
      marks[it.key] = bs; paint(it);
      return h("div", { class: "bg-row" + (r % 2 ? "" : " alt") }, h("b", null, it.n), h("div", { class: "bubs" }, bs), h("b", null, it.n));
    }));
  }

  function score() { return items.reduce((n, it) => n + (st[it.key] && st[it.key].val === it.ans ? 1 : 0), 0); }
  function showResult() {
    finished = true;
    resetAttempt(cfg.vid);
    const sc = score(), mx = items.length;
    const pct = Math.round(sc / mx * 100);
    saveRes(vid, sc, mx);
    const changes = trackItems(items.map(it => ({ key: `${vid}:${it.key}`, n: it.n, ok: st[it.key].val === it.ans, vid, sec })));
    const pts = Math.round(sc * per * 10) / 10, pmx = Math.round(mx * per * 10) / 10;
    resultBox.replaceChildren(h("div", { class: "result" },
      h("div", { class: "sp-ring sp-score " + (pct >= 60 ? "ok" : pct >= 40 ? "warn" : "bad"), style: `--p:${pct}` }, h("i", { dir: "ltr" }, `${sc}/${mx}`)),
      h("span", { class: "chip " + (pct >= 60 ? "ok" : pct >= 40 ? "warn" : "bad") }, `${pct}% · ${pts} из ${pmx} баллов`),
      h("span", { class: "small muted", style: "flex:1;min-width:200px" }, pct >= 60 ? "Это уровень сдачи (60% и выше)." : "Пока ниже 60%. Посмотрите ошибки и повторите эти вопросы."),
      h("button", { class: "btn", onclick: () => cfg.restart && cfg.restart() }, "↻ Пройти заново"),
      cfg.next ? h("a", { class: "btn primary", href: cfg.next }, "Следующий вариант →") : null));
    const rn = repeatNote(changes); if (rn) resultBox.append(rn);
    checkBtn.hidden = true;
    bar.hidden = true;
    if (pct >= 60 && mode !== "learn") spBurst();
    cfg.onDone && cfg.onDone(sc, mx);
  }
  // progress of this task, always in reach at the bottom of the screen
  const count = h("span", { class: "qcount", dir: "ltr" }), fill = h("i");
  function paintProgress() {
    const n = items.filter(it => st[it.key] && st[it.key].val).length;
    count.textContent = `${n}/${items.length}`;
    fill.style.width = `${items.length ? Math.round(n / items.length * 100) : 0}%`;
  }
  function afterTrain() { if (items.every(it => st[it.key].done)) showResult(); }

  const checkBtn = h("button", { class: "btn primary", hidden: mode !== "exam", onclick: () => {
    const missing = items.filter(it => !st[it.key].val).length;
    if (missing && !checkBtn.dataset.sure) { checkBtn.dataset.sure = "1"; checkBtn.textContent = `Без ответа: ${missing}. Всё равно проверить`; return; }
    items.forEach(reveal); showResult();
  } }, "Проверить ответы");

  const els = {};
  items.forEach(it => { els[it.key] = build(it); });
  if (mode === "learn") items.forEach(it => { st[it.key].val = it.ans; if (W[it.key].sel) W[it.key].sel.value = it.ans; reveal(it); });
  const bar = h("div", { class: "qbar", hidden: mode === "learn" }, count, h("div", { class: "bar" }, fill), checkBtn);
  paintProgress();
  const footer = h("div", { class: "stack" }, bar, resultBox);
  const api = { el: (k) => els[k], footer, items, state: st, bogen };
  LAST_QZ = api;
  return api;
}

function modeSwitch(cur, onPick) {
  return h("div", { class: "row" },
    h("div", { class: "seg", role: "tablist" }, Object.entries(MODES).map(([k, v]) => h("button", { class: k === cur ? "on" : "", role: "tab", "aria-selected": k === cur ? "true" : "false", onclick: () => onPick(k) }, v))),
    h("span", { class: "modehint" }, MODE_HINT[cur]),
    cur === "learn" ? h("button", { class: "btn small primary", onclick: () => onPick("train") }, "▶ ", MODES.train) : null);
}
const srcNote = () => null;

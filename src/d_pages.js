
/* ---------- writing: Beschwerde-Antwort and Forumsbeitrag ---------- */
const REDEMITTEL = {
  beschwerde: [
    { h: "Начало и извинение", items: ["Sehr geehrte Frau …,", "Sehr geehrter Herr …,", "vielen Dank für Ihre E-Mail vom … und Ihre offene Rückmeldung.", "Wir bedauern die entstandenen Unannehmlichkeiten sehr und bitten Sie vielmals um Entschuldigung.", "Es tut uns sehr leid, dass Sie mit unserem Service nicht zufrieden waren."] },
    { h: "Причина", items: ["Ich habe mit unseren Mitarbeitern gesprochen und herausgefunden, dass …", "Der Grund dafür war, dass …", "Leider ist es aufgrund von … zu einer Verzögerung gekommen.", "Wie sich herausgestellt hat, …"] },
    { h: "Решение (поручения шефа)", items: ["Selbstverständlich werden wir …", "Ich möchte Ihnen versichern, dass so etwas nicht wieder vorkommen wird.", "Als Entschädigung bieten wir Ihnen einen Rabatt in Höhe von … % auf Ihre nächste Rechnung an.", "Wir würden uns freuen, wenn Sie uns noch bis … Zeit geben könnten.", "Alternativ können wir Ihnen ein ähnliches Modell anbieten, das wir auf Lager haben.", "Eine korrigierte Rechnung schicken wir Ihnen umgehend zu."] },
    { h: "Заключение", items: ["Wir hoffen, dass Sie mit dieser Lösung einverstanden sind.", "Wir freuen uns auf eine weitere gute Zusammenarbeit.", "Für Rückfragen stehe ich Ihnen gern zur Verfügung.", "Mit freundlichen Grüßen"] },
  ],
  forum: [
    { h: "Обращение и вступление", items: ["Liebe Kolleginnen und Kollegen,", "Hallo zusammen,", "habt ihr schon gehört, dass …", "viele von euch wissen wahrscheinlich schon, dass die Firma vorhat, … zu …", "ich möchte meine Meinung zu … mitteilen.", "Sehr geehrte Damen und Herren,", "Hallo Leute,", "Ich habe gehört / gelesen, dass … Dazu möchte ich meine Meinung äußern.", "Mir ist zu Ohren gekommen, dass … Auch ich möchte dazu etwas schreiben.", "Ich habe vor Kurzem erfahren, dass … Ich finde diesen Vorschlag (nicht) gut.", "Mich hat die Information erreicht, dass unsere Firma plant, …", "Ich habe mitbekommen, dass unsere Firma plant, … Dazu möchte ich Stellung nehmen.", "Wie wir alle wissen, möchte unsere Geschäftsleitung … Ich bin ehrlich gesagt überrascht."] },
    { h: "Плюсы", items: ["Einerseits finde ich es gut, dass …", "Ein klarer Vorteil wäre, dass …", "Dafür spricht aus meiner Sicht, dass …", "Positiv ist außerdem, dass …", "Einerseits hat diese Idee einige Vorteile.", "Zum Beispiel …", "Ein weiterer Vorteil ist, dass …", "Außerdem könnte es für viele Menschen praktisch oder hilfreich sein.", "Ich persönlich habe erlebt, dass …", "In meinem früheren Unternehmen war es so, dass …"] },
    { h: "Минусы", items: ["Andererseits muss man auch bedenken, dass …", "Dagegen spricht allerdings, dass …", "Ein Nachteil ist, dass …", "Ich frage mich außerdem, ob …", "Andererseits gibt es auch Nachteile.", "Viele Leute finden, dass …", "Besonders problematisch ist, dass …", "Das könnte dazu führen, dass …", "Aus eigener Erfahrung weiß ich, dass …"] },
    { h: "Мнение и вывод", items: ["Meiner Meinung nach …", "Persönlich halte ich … für eine gute / keine gute Idee.", "Ich würde vorschlagen, dass …", "Abschließend möchte ich sagen, dass …", "Wie seht ihr das?", "Viele Grüße", "Ich bin [dafür / dagegen], weil …", "Grundsätzlich befürworte ich den Vorschlag, weil …", "Ich bin geteilter Meinung: Einerseits … Andererseits …", "Deshalb schlage ich vor, dass …", "Ich schlage vor, dass wir gemeinsam eine Lösung finden, die für alle fair ist.", "Man könnte eine Testphase einführen und danach gemeinsam entscheiden.", "Am besten wäre es, wenn die Teilnahme freiwillig bliebe.", "Was [denkt ihr / denken Sie] darüber?", "Ich bin gespannt darauf, was ihr davon haltet.", "Ich würde mich über [eure / Ihre] Rückmeldungen freuen!"] },
  ],
};
const WMAX = { beschwerde: { inhalt: 7, sprache: 12 }, forum: { inhalt: 14, sprache: 15 } };

// Every check here is done by the trainer's own rules in the browser; nothing is sent to an AI service.
// the writing field looks like the Antwortbogen: page 5 (21, an e-mail form with An / Cc / Betreff) and page 7 (58, lined paper)
function writeSheet(t, ta) {
  if (t.kind !== "beschwerde" && t.kind !== "forum") return ta;
  const mailHead = t.kind === "beschwerde" ? h("div", { class: "ws-mail" },
    h("span", { class: "ws-send", "aria-hidden": "true" }, "➤", h("small", null, "Senden")),
    h("div", { class: "ws-fields" }, ["An…", "Cc…", "Betreff"].map(l => h("label", null, h("span", null, l), h("input", { class: "ws-in", autocomplete: "off", "aria-label": l }))))) : null;
  return h("div", { class: "ws" },
    h("div", { class: "ws-hd" }, h("span", { class: "ws-ico" }, icon("pencil")), h("b", null, t.kind === "beschwerde" ? "21  Lesen und Schreiben" : "58  Schreiben"), h("span", { class: "ws-nur" }, "Nur für die Bewertung")),
    h("div", { class: "ws-body" }, h("div", { class: "ws-paper" }, mailHead, ta), h("div", { class: "ws-side" })));
}
function writeTask(t) {
  const drafts = store.get("drafts", {});
  const ta = h("textarea", { class: "letter" + (t.speak ? " spoken" : ""), id: "ta-" + t.id, spellcheck: "false", lang: "de", placeholder: t.speak ? "Нажмите «Говорить» и отвечайте по-немецки или введите ответ здесь…" : t.kind === "forum" ? "Liebe Kolleginnen und Kollegen,\n…" : t.kind === "praesentation" ? "Guten Tag, ich möchte Ihnen heute … vorstellen.\n…" : "Sehr geehrte Frau …,\n…" });
  ta.value = drafts[t.id] || "";
  const counter = h("span", { class: "small mono" });
  const upd = () => { const n = words(ta.value); counter.textContent = `${n} слов` + (n < t.target[0] ? ` · цель ${t.target[0]}–${t.target[1]}` : n > t.target[1] + 40 ? " · многовато" : " ✓"); const d = store.get("drafts", {}); d[t.id] = ta.value; store.set("drafts", d); };
  ta.addEventListener("input", upd); upd();
  let sec = t.minutes * 60, iv = null;
  const tl = h("span", { class: "timer" }, `${t.minutes}:00`);
  const fmt = () => tl.textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  const tb = h("button", { class: "btn small" }, `⏱ ${t.minutes} мин`);
  tb.onclick = () => { if (iv) { clearInterval(iv); iv = null; tb.textContent = "⏱ Дальше"; return; } tb.textContent = "❚❚ Пауза"; iv = setInterval(() => { if (!document.body.contains(tl)) { clearInterval(iv); return; } sec--; fmt(); if (sec <= 0) { clearInterval(iv); iv = null; tl.textContent = "Время вышло"; tb.textContent = "⏱ Заново"; sec = t.minutes * 60; } }, 1000); };
  const insert = (s) => { const c = s.replace(/…/g, "").replace(/\s+/g, " ").trim(); const p = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, p) + c + " " + ta.value.slice(ta.selectionEnd ?? p); ta.focus(); ta.selectionStart = ta.selectionEnd = p + c.length + 1; upd(); };
  const rm = h("div", { class: "stack" }, h("div", { class: "eyebrow" }, "Redemittel · нажмите, чтобы вставить"), REDEMITTEL[t.kind].map((g, i) => h("details", { class: "rm", open: i < 2 }, h("summary", null, g.h), h("ul", null, g.items.map(s => h("li", { onclick: () => insert(s) }, s))))));
  const fb = h("div", { class: "stack" });
  // Sprechen: a microphone fills the field, and the answer is checked by rules
  const dict = t.speak ? dictation(ta) : null;
  const freeBtn = t.speak ? h("button", { class: "btn", onclick: () => {
    dict.stop();
    const text = ta.value.trim();
    if (words(text) < 15) { fb.replaceChildren(h("div", { class: "note" }, "Скажите хотя бы 15 слов, тогда проверка будет полезной.")); return; }
    const d = spCheck(text, { points: t.points, rede: REDEMITTEL[t.kind], model: t.modelText, target: t.target, seconds: dict.seconds(), conn: t.conn });
    const mx = WMAX[t.kind].inhalt + WMAX[t.kind].sprache, pts = Math.round(d.score / 100 * mx);
    fb.replaceChildren(spReport(d));
    saveRes(t.id, pts, mx);
    t.onDone && t.onDone(pts, mx);
    fb.scrollIntoView({ behavior: "smooth", block: "start" });
  } }, "Проверить ответ") : null;
  // letters: a rule check in the browser; its estimate is saved in the progress and counts in the mock exam
  const letter = !t.speak && (t.kind === "beschwerde" || t.kind === "forum");
  const lt = h("div", { class: "stack" });
  const chars = h("span", { class: "small mono muted" });
  const charN = h("span");
  chars.append(charN, " ", h("span", null, "знаков"));
  const updChars = () => { charN.textContent = String(ta.value.length); };
  ta.addEventListener("input", updChars); updChars();
  const runLetter = () => ltCheck(ta.value.trim(), { kind: t.kind, id: t.id.slice(2), target: t.target, topic: t.topic, known: t.context, rede: REDEMITTEL[t.kind].flatMap(g => g.items) });
  const grade = (d) => { saveRes(t.id, d.total, d.max); if (t.onDone) t.onDone(d.total, d.max, { letter: d }); };
  const ltBtn = letter ? h("button", { class: "btn primary", onclick: () => {
    if (words(ta.value) < 15) { lt.replaceChildren(h("div", { class: "note" }, "Напишите хотя бы 15 слов, тогда проверка будет полезной.")); return; }
    const d = runLetter();
    lt.replaceChildren(ltReport(d)); grade(d);
    lt.scrollIntoView({ behavior: "smooth", block: "start" });
  } }, "Проверить письмо") : null;
  // leaving the exam step checks the letter by itself, but only one written now: an untouched older draft earns nothing
  const draftBefore = ta.value;
  if (letter && t.onLeave) t.onLeave(() => { if (ta.value !== draftBefore && words(ta.value) >= 15) grade(runLetter()); });
  const models = h("div", { class: "stack", hidden: true }, t.modelNote ? h("p", { class: "small muted", style: "margin:0" }, t.modelNote) : null, (t.models || []).map(m => h("div", { class: "letterview" }, m)));
  const modelBtn = t.models && t.models.length ? h("button", { class: "btn" }, "Показать образец") : null;
  if (modelBtn) modelBtn.onclick = () => { models.hidden = !models.hidden; modelBtn.textContent = models.hidden ? "Показать образец" : "Скрыть образец"; };
  const skip = t.onSkip ? h("button", { class: "btn ghost", onclick: t.onSkip }, "Пропустить письмо") : null;
  return h("div", { class: "stack" },
    h("div", { class: "card stack" }, h("div", { class: "spread" }, h("h2", null, t.title), h("div", { class: "row" }, tb, tl)), t.taskEl),
    h("div", { class: "two" },
      h("div", { class: "stack" }, dict ? dict.el : null, writeSheet(t, ta), h("div", { class: "spread" }, h("div", { class: "row" }, counter, chars), h("div", { class: "row" }, freeBtn, ltBtn, modelBtn, skip)),
        letter ? h("p", { class: "small muted", style: "margin:0" }, "Тренажёр проверяет структуру, выполнение поручений, орфографию, грамматику и пунктуацию. Оценка ориентировочная.") : null,
        t.speak ? h("p", { class: "small muted", style: "margin:0" }, "Тренажёр проверяет пункты задания, Redemittel, связки, длину и типичные ошибки. Оценка ориентировочная.") : null,
        models),
      h("div", { class: "card sticky" }, rm)),
    lt, fb);
}
function rForum(it, mode, ctx) {
  return writeTask({ id: "w-F" + it.n, kind: "forum", title: "Aufgabe 58 · " + it.title, minutes: 30, target: [130, 190],
    taskEl: h("div", { class: "stack" }, h("p", { class: "doc", style: "margin:0;padding:14px 16px" }, it.desc || it.title),
      h("p", { class: "small muted", style: "margin:0" }, "Напишите сообщение коллегам на форуме: что планируется, плюсы, минусы, ваше мнение с обоснованием. Выберите один стиль: ihr/euch или Sie, и не смешивайте их.")),
    context: `Thema: ${it.title}\nSituation: ${it.desc || it.title}`,
    topic: it.title + " " + (it.desc || ""), onLeave: ctx.onLeave,
    models: [DB.F_MODEL], modelNote: null,
    onDone: ctx.onWriteDone, onSkip: ctx.onSkip });
}

/* ---------- Telefonnotiz: Antwortbogen page 6 (41 Grund für den Anruf, 42 Namen, 43 Kontakt, 44 Weitere Informationen, 45 Zu erledigen) ---------- */
const GRUND = [["a", "Angebot"], ["b", "Bestellung/Buchung"], ["c", "Beschwerde"]];
const grundOf = (type) => /beschwerde/i.test(type) ? "c" : /bestell|buchung/i.test(type) ? "b" : "a";
function rNotiz(it, mode, ctx) {
  const segs = [{ who: it.who, t: it.text, g: it.g }];
  const tr = transcript(segs, mode === "learn");
  const pl = makePlayer(segs, { title: "Telefonische Mitteilung", once: mode === "exam", onLine: (i) => tr.highlight(i) });
  const line = (id, extra) => h("input", { class: "tn-in", id, autocomplete: "off", ...extra });
  const grund = GRUND.map(([v, l]) => h("label", { class: "tn-opt" }, h("small", null, v), h("input", { type: "radio", name: "g-" + it.id, value: v }), h("span", null, l)));
  const f = { name: line(`n-${it.id}-name`), firma: line(`n-${it.id}-firma`), phone: line(`n-${it.id}-phone`, { inputmode: "tel" }),
    info: [0, 1, 2, 3, 4].map(i => line(`n-${it.id}-info${i}`)), todo: [0, 1].map(i => line(`n-${it.id}-todo${i}`)) };
  const pick = () => { const r = grund.map(l => l.querySelector("input")).find(x => x.checked); return r ? r.value : null; };
  if (mode === "learn") {
    grund.forEach(l => { const x = l.querySelector("input"); x.checked = x.value === grundOf(it.type); });
    f.name.value = it.name; f.phone.value = it.phone; it.info.slice(0, 5).forEach((i, n) => { f.info[n].value = i.t; }); f.todo[0].value = it.todo;
  }
  const mk = {}; const markEl = (k) => (mk[k] = h("span", { class: "tn-mark", title: "Nur für die Bewertung" }, h("i", null, "+"), h("i", null, "–")));
  const setMark = (k, ok) => { const [p, m] = mk[k].children; p.classList.toggle("on", ok); m.classList.toggle("on", !ok); };
  const has = (txt, kw) => kw.every(g => g.split("|").some(a => norm(txt).includes(norm(a))));
  const out = h("div", { class: "stack" });
  const checkBtn = h("button", { class: "btn primary", onclick: () => {
    const info = f.info.map(x => x.value).join("\n"), todo = f.todo.map(x => x.value).join(" ");
    const g = grundOf(it.type);
    const res = [
      { l: "Grund für den Anruf: " + GRUND.find(x => x[0] === g).join(" "), ok: pick() === g, n: 41, k: "g" },
      { l: "Name: " + it.name, ok: norm(f.name.value).includes(norm(it.name)), n: 42, k: "name" },
      { l: "Telefon: " + it.phone, ok: f.phone.value.replace(/\D/g, "") === it.phone.replace(/\D/g, ""), n: 43, k: "phone" },
      ...it.info.map(i => ({ l: i.t, ok: has(info, i.kw), n: 44, k: "info" })),
      { l: "Zu erledigen: " + it.todo, ok: has(todo + " " + info, it.todo_kw), n: 45, k: "todo" },
    ];
    const infos = res.filter(r => r.k === "info");
    ["g", "name", "phone", "todo"].forEach(k => setMark(k, res.find(r => r.k === k).ok));
    setMark("info", infos.filter(r => r.ok).length * 2 >= infos.length);
    // official points: 41 = 3 (Hören); 42 = 0.5, 43 = 0.5, 44 = 4, 45 = 1 (Schreiben)
    const ok = (k) => res.find(r => r.k === k).ok;
    const pts = { h: ok("g") ? 3 : 0, s: (ok("name") ? .5 : 0) + (ok("phone") ? .5 : 0) + 4 * infos.filter(r => r.ok).length / Math.max(infos.length, 1) + (ok("todo") ? 1 : 0) };
    pts.s = Math.round(pts.s * 10) / 10;
    const sc = res.filter(r => r.ok).length;
    saveRes(it.id, sc, res.length);
    const changes = trackItems(res.map((r, i) => ({ key: `${it.id}:${i}`, n: r.n, ok: r.ok, vid: it.id, sec: "n" })));
    const pct = sc / res.length;
    out.replaceChildren(h("div", { class: "result" }, h("span", { class: "big" }, `${sc}/${res.length}`), h("span", { class: "chip " + (pct >= .6 ? "ok" : pct >= .4 ? "warn" : "bad") }, `Hören ${pts.h}/3 · Schreiben ${pts.s}/6`),
      h("span", { class: "small muted", style: "flex:1;min-width:200px" }, "Проверка по ключевым словам и цифрам. Формулировка может быть своей, главное — смысл и числа."),
      h("button", { class: "btn", onclick: () => render() }, "↻ Заново")),
      h("div", { class: "card stack" }, h("div", { class: "eyebrow" }, "Правильная записка · " + it.type), res.map(r => h("div", { class: "check " + (r.ok ? "ok" : "no") }, h("span", { class: "m" }, r.ok ? "✓" : "✗"), h("span", null, `${r.n} · ${r.l}`)))),
      ...(mode === "exam" ? [h("div", { class: "row" }, tr.btn), tr.box] : []));
    const rn = repeatNote(changes); if (rn) out.append(rn);
    checkBtn.disabled = true;
    ctx.onDone && ctx.onDone(sc, res.length, pts);
  } }, "Проверить записку");
  const row = (n, label, sub, field, k) => h("div", { class: "tn-row" }, h("div", { class: "tn-l" }, h("b", null, n), h("span", null, label, sub ? h("small", null, sub) : null)), h("div", { class: "tn-f" }, field), k ? markEl(k) : h("span"));
  const form = h("div", { class: "tn" },
    h("div", { class: "tn-hd" }, h("span", { class: "tn-ico" }, icon("pencil")), h("div", null, h("b", null, "Hören und Schreiben"), h("div", { class: "tn-t" }, "Telefonnotiz")), h("span", { class: "tn-nur" }, "Nur für die Bewertung")),
    row("41", "Grund für den Anruf", null, h("div", { class: "tn-opts" }, grund), "g"),
    row("42", "Namen", null, h("div", { class: "tn-grid" }, h("label", { for: f.name.id }, "Frau/Herr"), f.name, h("label", { for: f.firma.id }, "Firma"), f.firma), "name"),
    row("43", "Kontakt", "Telefon", f.phone, "phone"),
    row("44", "Weitere Informationen", null, h("div", { class: "tn-lines" }, f.info.map(x => h("div", { class: "tn-li" }, x))), "info"),
    row("45", "Zu erledigen", null, h("div", { class: "tn-lines" }, f.todo.map((x, i) => h("div", { class: "tn-li" + (i ? " nob" : "") }, x))), "todo"));
  return h("div", { class: "stack" },
    srcNote(it.src),
    pl, mode === "exam" ? null : h("div", { class: "row" }, tr.btn), tr.box,
    form,
    h("div", { class: "row" }, checkBtn), out);
}

/* ---------- Sprechen: Teil 1 (Präsentation), Teil 2 (Smalltalk), Teil 3 (gemeinsam eine Lösung finden) ---------- */
const SP_REDE = {
  sp1: [
    { h: "Начало", items: ["Ich möchte Ihnen heute … vorstellen.", "In meiner Präsentation geht es um …", "Ich habe meine Präsentation in drei Teile gegliedert: …", "Zuerst … , dann … und zum Schluss …"] },
    { h: "Основная часть", items: ["Zunächst möchte ich auf … eingehen.", "Ein wichtiger Aspekt ist …", "Das zeigt sich zum Beispiel darin, dass …", "Außerdem …", "Ein klarer Vorteil / Nachteil ist, dass …"] },
    { h: "Мнение и опыт", items: ["Aus meiner Erfahrung …", "Meiner Meinung nach …", "Persönlich finde ich …, weil …"] },
    { h: "Заключение", items: ["Zum Schluss möchte ich zusammenfassen: …", "Abschließend lässt sich sagen, dass …", "Vielen Dank für Ihre Aufmerksamkeit. Haben Sie noch Fragen?"] },
    { h: "Ответы на вопросы", items: ["Das ist eine gute Frage. …", "Dazu kann ich sagen, dass …", "Wenn ich Sie richtig verstehe, möchten Sie wissen, …", "Leider weiß ich das nicht genau, aber …"] },
  ],
  sp2: [
    { h: "Высказать своё мнение", items: ["Meiner Meinung nach …", "Ich finde, dass …", "Mir ist wichtig, dass …, weil …", "Aus meiner Erfahrung …", "Zum Beispiel …"] },
    { h: "Отреагировать на мнение собеседника", items: ["Da kann ich dich gut verstehen, aber …", "Bei mir ist das etwas anders: …", "Das sehe ich genauso, allerdings …", "Grundsätzlich stimme ich dir zu, aber …"] },
    { h: "Возразить", items: ["Das ist ein gutes Argument, trotzdem …", "Da bin ich nicht ganz sicher, weil …", "Das klingt gut, aber …", "Andererseits …"] },
    { h: "Прийти к выводу и закончить", items: ["Da hast du auch recht.", "Vielleicht ist eine Mischung am besten: …", "Wir könnten doch …", "Was hältst du davon?", "Das war ein nettes Gespräch."] },
  ],
  sp3: [
    { h: "Предложить", items: ["Ich schlage vor, dass wir …", "Wie wäre es, wenn wir …?", "Wir könnten doch …", "Was hältst du davon, wenn …?", "Als Erstes sollten wir …"] },
    { h: "Согласиться / возразить", items: ["Das ist eine gute Idee.", "Da bin ich ganz deiner Meinung.", "Ich bin mir nicht sicher, ob das funktioniert, weil …", "Das ist zwar gut, aber …"] },
    { h: "Договориться", items: ["Dann machen wir es so: …", "Also, zuerst … und danach …", "Wer übernimmt …?", "Sind wir uns einig?"] },
    { h: "Краткосрочно и долгосрочно", items: ["Kurzfristig könnten wir …", "Langfristig sollten wir …", "Damit so etwas nicht wieder passiert, …"] },
  ],
};
REDEMITTEL.praesentation = SP_REDE.sp1;
WMAX.praesentation = { inhalt: 6, sprache: 6 };
REDEMITTEL.smalltalk = SP_REDE.sp2; REDEMITTEL.loesung = SP_REDE.sp3;
WMAX.smalltalk = { inhalt: 4, sprache: 4 }; WMAX.loesung = { inhalt: 5, sprache: 5 };

const PRAXIS = { sp1: "Teil 1", sp2: "Teil 2", sp3: "Teil 3" };
// model dialogue / monologue with audio (neural recording when available) and a readable transcript
function modelBlock(segs, title, hint) {
  const box = h("div", { class: "stack", hidden: true }, hint ? h("p", { class: "small muted", style: "margin:0" }, hint) : null, audioBlock(title, segs, "learn"));
  const btn = h("button", { class: "btn" }, "Показать образец");
  btn.onclick = () => { box.hidden = !box.hidden; btn.textContent = box.hidden ? "Показать образец" : "Скрыть образец"; };
  return { btn, box };
}

// strip in the style of the "Aufgabenblätter" of the oral exam (pair exam, about 16 minutes, no preparation time)
const SP_HEAD = {
  sp1: [["Teil 1A", "Говорить на тему", "около 2 минут на человека"], ["Teil 1B", "Отвечать на вопросы экзаменатора", ""], ["Teil 1C", "Пояснить аспект из выступления партнёра", ""]],
  sp2: [["Teil 2", "Разговор с коллегами", "около 3 минут"]],
  sp3: [["Teil 3", "Обсуждать пути решения", "около 4 минут"]],
};
const spHead = (k) => h("div", { class: "sp-head" }, h("span", { class: "sp-ico" }, icon("talk")),
  h("div", null, h("div", { class: "sp-k" }, T("Устный экзамен · Sprechen · в паре, около 16 минут · без подготовки")),
    SP_HEAD[k].map(([t, d, m]) => h("div", { class: "sp-p" }, h("b", null, t), " " + T(d), m ? h("span", null, ` (${T(m)})`) : null))));
// in the mock exam only the task sheet and the virtual partner are shown: no samples, no AI
const spExam = (part, it, ctx, ...task) => h("div", { class: "stack" }, spHead(part), h("div", { class: "card stack" }, task),
  partnerTalk({ part, it, exam: true, onDone: ctx.onSpeakDone, onLeave: ctx.onLeave }));
const spList = (points) => h("ul", { style: "margin:0;padding-left:20px" }, points.map(p => h("li", null, p)));

function rSprechen3(it, mode, ctx) {
  if (mode === "exam") return spExam("sp3", it, ctx, h("p", { class: "qt", style: "margin:0" }, it.text), h("div", { class: "eyebrow" }, T("Эти пункты помогут вам")), spList(it.points));
  const m = modelBlock(it.model, "Образец диалога", "A — это вы, B — ваш партнёр. Это один из возможных вариантов: берите структуру и фразы, но говорите своими словами.");
  // first the learner speaks their own part and checks it, then trains the dialogue with the virtual partner
  const speak = writeTask({
    id: "w-" + it.id, kind: "loesung", speak: true, title: "Teil 3 · " + T("Ситуация") + " " + it.n, minutes: 4, target: [100, 220], conn: 4,
    taskEl: h("div", { class: "stack" }, h("p", { class: "qt", style: "margin:0" }, it.text), h("div", { class: "eyebrow" }, T("Эти пункты помогут вам")), h("ul", { style: "margin:0;padding-left:20px" }, it.points.map(p => h("li", null, p))),
      h("p", { class: "small muted", style: "margin:0" }, "Скажите свою часть разговора: предложение по каждому пункту, причину, ответ на возможное возражение и в конце предложение договориться. Ниже можно потренировать диалог с виртуальным партнёром."),
      h("div", { class: "row" }, m.btn)),
    context: `Situation: ${it.text}\nStichpunkte: ${it.points.join("; ")}`,
    points: it.points, modelText: spModel(it.model, "A"),
  });
  return h("div", { class: "stack" }, spHead("sp3"), speak, m.box, partnerTalk({ part: "sp3", it }));
}

function rSprechen2(it, mode, ctx) {
  const opening = h("p", { class: "qt", lang: "de", style: "margin:0" }, it.situation);
  if (mode === "exam") return spExam("sp2", it, ctx, opening, h("p", { class: "small muted", style: "margin:0" }, "Так начинает разговор коллега. Ответьте развёрнуто: мнение, причины, пример. Потом ответьте на возражение и придите к выводу."));
  // in the sample talk A is the colleague who opens it, B is the learner
  const m = modelBlock(it.model, "Образец разговора", "A — коллега, B — вы. Разговор идёт большими репликами: мнение, ваше мнение, возражение и вывод. Берите фразы и структуру, а говорите своими словами.");
  const openingTr = hasTr() ? trLine([it.id, 0]) : null;
  const [first, answer, objection] = it.model.map(s => s.t);
  const speak = writeTask({
    id: "w-" + it.id, kind: "smalltalk", speak: true, title: "Teil 2 · " + it.title, minutes: 3, target: [70, 180], conn: 3,
    taskEl: h("div", { class: "stack" }, opening, openingTr,
      h("p", { class: "small muted", style: "margin:0" }, "Так начинает разговор коллега. Скажите свою часть: развёрнутое мнение с причинами и примером из опыта, затем ответ на возражение и предложение, на чём сойтись. Ниже можно потренироваться с собеседником."),
      h("div", { class: "row" }, m.btn, openingTr ? trButton([openingTr]) : null)),
    context: `Thema: ${it.title}\nSo eröffnet die Kollegin das Gespräch: ${first}\nIhr späterer Einwand: ${objection}`,
    points: [], modelText: spModel(it.model, "B"),
  });
  return h("div", { class: "stack" }, spHead("sp2"), speak, m.box, partnerTalk({ part: "sp2", it }));
}

function rSprechen1(it, mode, ctx) {
  if (mode === "exam") return spExam("sp1", it, ctx, h("p", { class: "qt", style: "margin:0" }, it.title), spList(it.points));
  const m = modelBlock(it.model, "Образец презентации", "Пример структуры: приветствие и план, основная часть с примерами, мнение, заключение. Ваш текст должен быть про вас.");
  const write = writeTask({
    id: "w-" + it.id, kind: "praesentation", speak: true, title: "Teil 1 · " + it.title, minutes: 2, target: [150, 260], conn: 5,
    taskEl: h("div", { class: "stack" }, h("p", { style: "margin:0" }, "Расскажите о теме примерно 2 минуты (150–260 слов) по этим пунктам. Нажмите «Говорить» и говорите свободно, как на экзамене: речь превратится в текст. Потом проверьте ответ, а виртуальный экзаменатор ниже задаст вопросы."),
      h("ul", { style: "margin:0;padding-left:20px" }, it.points.map(p => h("li", null, p)))),
    context: `Thema: ${it.title}\nStichpunkte: ${it.points.join("; ")}`,
    points: it.points, modelText: spModel(it.model),
    models: [it.model.map(s => s.t).join("\n\n")], modelNote: "Один из возможных вариантов. Ниже можно ещё послушать его.", onDone: ctx && ctx.onWriteDone,
  });
  const audio = h("div", { class: "stack" }, h("div", { class: "row" }, m.btn), m.box);
  return h("div", { class: "stack" }, spHead("sp1"), write, audio, partnerTalk({ part: "sp1", it }));
}

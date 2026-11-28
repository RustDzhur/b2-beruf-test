// The virtual conversation partner for Sprechen (src/d8_partner.js): every topic has a script and the rating follows the answers.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const c = require("./trainer.js")();
const { DB, PX_SP1, PX_SP3, pxEngine, ltErrors } = c;

const run = (part, it, answer) => {
  const e = pxEngine(part, it);
  let r = e.start(), i = 0;
  assert.ok(r.msgs.length, it.id + " starts silently");
  while (!r.done && i < 40) {
    r = e.reply(answer(i++));
    // a short Teil 1 talk goes on until the learner presses "I have finished"
    if (e.stepKind() === "pres" && i >= 3) r = e.finishPresentation() || r;
  }
  assert.ok(r.done, it.id + " never ends");
  return e.report();
};
const STRONG = ["Ich schlage vor, dass wir zuerst die Chefin informieren, weil sie so etwas entscheiden muss. Was meinst du?",
  "Das ist ein guter Punkt, aber wir sollten trotzdem nicht warten, denn die Zeit ist wirklich knapp.",
  "Wir könnten die Kunden anrufen und ihnen eine Lösung anbieten, damit sie zufrieden bleiben, obwohl das Arbeit macht.",
  "Einverstanden, so machen wir es. Ich kümmere mich darum und du informierst danach die anderen Kollegen."];
const strong = (i) => STRONG[i % STRONG.length];
const weak = () => "Ja gut.";

test("every speaking topic has a complete script", () => {
  for (const it of DB.SP1) { const s = PX_SP1[it.id]; assert.ok(s && s.k.length === it.points.length && s.q.length === 2 && s.talk && s.ans, it.id); }
  for (const it of DB.SP3) { const s = PX_SP3[it.id]; assert.ok(s && s.open && s.p.length === it.points.length && s.p.every((p) => p.length === 3), it.id); }
});

test("Teil 2 has all 104 topics, each a talk of four long turns", () => {
  assert.equal(DB.SP2.length, 104);
  assert.equal(new Set(DB.SP2.map((s) => s.id)).size, 104);
  DB.SP2.forEach((s, i) => {
    assert.equal(s.n, i + 1);
    assert.equal(s.model.map((m) => m.who + m.g).join(), "Af,Bm,Af,Bm", s.id);
    assert.ok(s.title && s.situation && s.model[0].t.startsWith(s.situation), s.id);
    // each turn points to its line in the translation files; line 0 is the opening sentence
    s.model.forEach((m, j) => {
      assert.deepEqual([...m.tr], [s.id, j + 1]);
      assert.ok(m.t.split(/\s+/).length >= 15 && !/[А-Яа-я]/.test(m.t), `${s.id}: ${m.t}`);
    });
    assert.ok(s.counter.endsWith("?"), s.id);
  });
});

test("Teil 2 is translated into every interface language except German", () => {
  const SCRIPT = { ru: /[а-яё]/i, uk: /[а-яіїєґ]/i, ar: /[\u0600-\u06FF]/, en: /[a-z]/i, fr: /[a-z]/i, tr: /[a-z]/i, it: /[a-z]/i };
  const dir = path.join(__dirname, "..", "assets", "tr");
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort(), Object.keys(SCRIPT).map((l) => l + ".json").sort());
  for (const [lang, letters] of Object.entries(SCRIPT)) {
    const file = JSON.parse(fs.readFileSync(path.join(dir, lang + ".json"), "utf8"));
    assert.equal(Object.keys(file).length, 104, lang);
    for (const s of DB.SP2) {
      const lines = file[s.id], german = [s.situation, ...s.model.map((m) => m.t)];
      assert.equal(lines && lines.length, 5, `${lang} ${s.id}`);
      lines.forEach((t, i) => {
        assert.ok(t.trim() && letters.test(t) && t !== german[i], `${lang} ${s.id} line ${i}: ${t}`);
        if (lang !== "ru" && lang !== "uk") assert.ok(!/[\u0400-\u04FF]/.test(t), `${lang} ${s.id} line ${i} has Cyrillic: ${t}`);
      });
      assert.ok(lines[1].startsWith(lines[0]), `${lang} ${s.id}: the first turn must begin with the opening sentence`);
    }
  }
});

test("Teil 2 partner: opinion, one follow-up for a short answer, objection, conclusion", () => {
  const it = DB.SP2[0], e = pxEngine("sp2", it);
  assert.equal(e.start().msgs.join(" "), it.model[0].t);
  const more = e.reply("Ich sehe das anders.");
  assert.match(more.msgs[0], /Warum siehst du das so/);
  const objection = e.reply(it.model[1].t);
  assert.equal(objection.msgs[objection.msgs.length - 1], it.counter);
  const end = e.reply(it.model[3].t);
  assert.ok(end.done);
  assert.match(end.msgs[0], /interessantes Gespräch/);
});

test("Teil 2 partner says Sie where the topic does", () => {
  const polite = DB.SP2.filter((s) => /\bstehen Sie\b/.test(s.situation));
  assert.equal(polite.map((s) => s.n).join(), "39,101");
  for (const it of polite) {
    const e = pxEngine("sp2", it);
    e.start();
    assert.match(e.reply("Ja.").msgs[0], /Erzählen Sie/);
    assert.match(it.counter, /\bIhrer\b|\bSie\b/);
  }
});

test("Teil 2: answering with the sample turns earns a top level on every topic", () => {
  const low = DB.SP2.map((it) => {
    const e = pxEngine("sp2", it);
    e.start(); e.reply(it.model[1].t); const r = e.reply(it.model[3].t);
    assert.ok(r.done, it.id);
    const item = e.report().items[0];
    return item.level === "A" || item.level === "B" ? null : `${it.id}: ${item.level} ${item.checks.map((k) => k[1]).join()}`;
  }).filter(Boolean);
  assert.equal(low.join("; "), "");
});

test("every conversation runs to its end and scores within the exam's limits", () => {
  const max = { sp1: 12, sp2: 8, sp3: 10 };
  for (const part of ["sp1", "sp2", "sp3"]) for (const it of DB[part.toUpperCase()]) for (const answer of [strong, weak]) {
    const d = run(part, it, answer);
    assert.equal(d.max, max[part], it.id);
    assert.ok(d.pts >= 0 && d.pts <= d.max, `${it.id}: ${d.pts}/${d.max}`);
  }
});

test("good answers rate higher than one-word answers; Russian answers earn nothing", () => {
  for (const part of ["sp2", "sp3"]) {
    const it = DB[part.toUpperCase()][0];
    const good = run(part, it, strong), poor = run(part, it, weak);
    assert.ok(good.pct >= 60, `${part} strong: ${good.pct}%`);
    assert.ok(poor.pct < 35, `${part} weak: ${poor.pct}%`);
    assert.equal(run(part, it, () => "Я не знаю, что сказать.").pts, 0);
  }
});

test("ending a conversation after one point cannot earn the top levels", () => {
  for (const part of ["sp2", "sp3"]) {
    const e = pxEngine(part, DB[part.toUpperCase()][0]);
    e.start(); e.reply(STRONG[0]);
    const item = e.report().items[0];
    assert.ok(item.level === "C" || item.level === "D", `${part}: ${item.level}`);
  }
});

test("Teil 1: presentation, questions and the colleague's talk are all rated", () => {
  const it = DB.SP1[0], s = PX_SP1[it.id];
  const answers = [it.model.map((m) => m.t).join(" "),
    "Man muss genau arbeiten und geduldig sein, weil Fehler bei Strom sehr gefährlich sein können.",
    "Ja, ich würde den Beruf empfehlen, denn die Arbeit ist abwechslungsreich und man findet leicht eine Stelle.",
    "Man braucht auch Teamfähigkeit, weil wir oft zu zweit bei den Kunden arbeiten und uns absprechen müssen.",
    s.talk.replace(/^Ich arbeite/, "Meine Kollegin arbeitet") + " Wie kommst du mit den Nachtschichten zurecht?"];
  const d = run("sp1", it, (i) => answers[Math.min(i, answers.length - 1)]);
  assert.equal(d.items.map((x) => x.id).join(), "1A,1B,1C");
  assert.ok(d.pct >= 60, d.pct + "%");
});

test("the partner's own German has no grammar mistakes by our rules", () => {
  const lines = [];
  for (const s of Object.values(PX_SP1)) lines.push(...s.q, s.talk, s.ans);
  for (const s of DB.SP2) lines.push(...s.model.map((m) => m.t), s.counter);
  for (const s of Object.values(PX_SP3)) lines.push(s.open, ...s.p.flat());
  const found = lines.flatMap((t) => ltErrors(t, { kind: "speech" }).filter((e) => e.type === "gram").map((e) => `${t.slice(e.s, e.e)} :: ${t}`));
  assert.deepEqual(found, []);
});

test("hints give Redemittel at every step", () => {
  for (const part of ["sp1", "sp2", "sp3"]) {
    const e = pxEngine(part, DB[part.toUpperCase()][0]);
    e.start();
    assert.ok(e.hint(false).phrases.length, part);
  }
});

test("rating titles and checks exist in all interface languages", () => {
  for (const part of ["sp1", "sp2", "sp3"]) {
    const d = run(part, DB[part.toUpperCase()][0], strong);
    for (const l of d.items.flatMap((x) => [x.title, ...x.checks.map((k) => k[0])])) {
      if (/[А-Яа-яЁё]/.test(l)) assert.ok(c.I18N[l] && c.I18N[l].length === 7 && c.I18N[l].every(Boolean), "no translation: " + l);
    }
  }
});

// The virtual conversation partner for Sprechen (src/d8_partner.js): every topic has a script and the rating follows the answers.
const test = require("node:test");
const assert = require("node:assert/strict");
const c = require("./trainer.js")();
const { DB, PX_SP1, PX_SP2, PX_SP3, pxEngine, ltErrors } = c;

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
  for (const it of DB.SP2) { const s = PX_SP2[it.id]; assert.ok(s && s.open && s.say.length === it.points.length && s.q.length === it.points.length - 1, it.id); }
  for (const it of DB.SP3) { const s = PX_SP3[it.id]; assert.ok(s && s.open && s.p.length === it.points.length && s.p.every((p) => p.length === 3), it.id); }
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
  for (const s of Object.values(PX_SP2)) lines.push(s.open, ...s.q, ...s.say);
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

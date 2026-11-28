// The letter check without AI (src/d7_check.js): it must not punish correct letters and must find real mistakes.
const test = require("node:test");
const assert = require("node:assert/strict");
const c = require("./trainer.js")();
const { DB, BW_TASKS, REDEMITTEL, ltCheck } = c;

const rede = (k) => REDEMITTEL[k].flatMap((g) => g.items);
const complaint = (b, text) => ltCheck(text, {
  kind: "beschwerde", id: b.id, target: [100, 180], rede: rede("beschwerde"),
  known: "Notiz der Chefin / des Chefs:\n" + b.chef.join("\n") + "\n\nE-Mail des Kunden:\n" + b.mail.join("\n"),
});
const BAD = `Sehr geehrter Herr Lassner
Vielen dank für ihre E-Mail . ich habe mit den Mitarbeitern gesprochen weil das passiert ist.
Leider ich kann nicht sagen warum,aber es tut uns leid. Wir bedauern die unanehmlichkeiten sehr
Ich habe gestern mit die Kollegen geredet. Das ist besser wie letzte Woche. Für dem Problem haben wir eine neue Termin.
Wir hoffen, das Sie zufrieden sind, weil wir haben viel Arbeit. Vieleicht du kommst nach Hause.
Ich bin der Meinung, dass wir fuer die  die Rechnung einen Rabat geben.
Super, wir liefern das Angbot morgen.
Mit freundlichen Grüßen,
Max Muster`;

test("every complaint task has its manager's instructions", () => {
  for (const b of DB.B) assert.ok(BW_TASKS[b.id] && BW_TASKS[b.id].points.length, b.id);
});

test("model complaint letters pass: no mistakes flagged, a passing score", () => {
  for (const b of DB.B) b.models.forEach((m, i) => {
    const d = complaint(b, m.join("\n"));
    assert.equal(d.errs.map((e) => d.text.slice(e.s, e.e)).join(" | "), "", `${b.id} model ${i}`);
    assert.ok(d.total >= d.max * 0.6, `${b.id} model ${i}: ${d.total}/${d.max}`);
  });
});

test("a flawed letter: the mistakes are found, positioned and given a correction", () => {
  const d = complaint(DB.B[0], BAD);
  const marked = d.errs.map((e) => d.text.slice(e.s, e.e).toLowerCase()).join(" | ");
  for (const w of ["dank", "weil", "die", "wie", "dem", "das", "fuer", "rabat"]) assert.ok(marked.includes(w), w + " in " + marked);
  for (const type of ["gram", "orth", "punct", "style"]) assert.ok(d.errs.some((e) => e.type === type), type);
  assert.ok(d.errs.every((e) => e.s >= 0 && e.e >= e.s && e.e <= d.text.length));
  const model = complaint(DB.B[0], DB.B[0].models[0].join("\n"));
  assert.ok(d.total < model.total, `${d.total} < ${model.total}`);
});

test("correct sentences that look like mistakes stay unmarked, the mistakes themselves are still found", () => {
  const gram = (t) => c.ltErrors(t, { kind: "speech" }).filter((e) => e.type === "gram").map((e) => t.slice(e.s, e.e));
  for (const t of [
    "Ich habe noch fünf Tage Resturlaub. Was passiert mit diesen Tagen?",
    "Natürlich löst ein Seminar keinen Personalmangel, trotzdem kann es helfen, gelassener zu reagieren.",
    "Hilfreich ist ein Chef, der Verständnis hat, wenn das Kind Fieber bekommt.",
    "Seit die warme Küche weg ist, gehe ich öfter zum Imbiss.",
  ]) assert.deepEqual([...gram(t)], [], t);
  for (const t of ["Ich habe gestern nach Hause gegangen.", "Ich muss heute länger zu arbeiten.", "Ich bitte um der Verständnis.", "Ich warte seit die letzte Woche."])
    assert.ok(gram(t).length, t);
});

test("character and word counts are exact", () => {
  const text = "Sehr geehrte Frau Berg,\nvielen Dank.";
  const d = complaint(DB.B[0], text);
  assert.equal(d.chars, text.length);
  assert.equal(d.charsNs, text.replace(/\s/g, "").length);
  assert.equal(d.n, 6);
});

test("empty, random and non-German texts get no points", () => {
  for (const t of ["", "asdf asdf qwerty lorem ipsum dolor sit amet consectetur", "Привет, это письмо по-русски, а не по-немецки совсем."]) {
    assert.equal(ltCheck(t, { kind: "forum", target: [130, 190], topic: "Homeoffice" }).total, 0, t);
  }
});

test("copying the customer's e-mail is not rewarded", () => {
  const b = DB.B[0];
  const d = complaint(b, b.mail.join("\n"));
  assert.ok(d.total < d.max * 0.6, `${d.total}/${d.max}`);
});

test("the forum model post passes", () => {
  const f = DB.F[0];
  const d = ltCheck(DB.F_MODEL, { kind: "forum", target: [130, 190], topic: f.title + " " + (f.desc || ""), rede: rede("forum") });
  assert.ok(d.german && d.total >= d.max * 0.6, `${d.total}/${d.max}`);
});

test("every message and label of the check exists in all interface languages", () => {
  const labels = new Set([...Object.values(c.LT_MSG), ...Object.values(c.LT_TYPE)]);
  for (const d of [complaint(DB.B[0], BAD), ltCheck("Ich finde das gut.", { kind: "forum", target: [130, 190], topic: "Homeoffice" })]) {
    d.struct.forEach((s) => labels.add(s.l));
    d.todo.forEach((t) => labels.add(typeof t === "string" ? t : t.l));
  }
  for (const l of labels) {
    if (!/[А-Яа-яЁё]/.test(l || "")) continue;
    assert.ok(c.I18N[l] && c.I18N[l].length === 7 && c.I18N[l].every(Boolean), "no translation: " + l);
  }
});

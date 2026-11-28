/* ---------- spaced repetition of mistakes (pure logic, unit-tested in tests/repeat.test.js) ----------
   A mistake in localStorage "wrong" is {vid, sec, n, ts, ok, due}. It leaves the list only after REPEAT_NEED correct answers on
   separate days: the first counts from day +1 after the mistake, the second 2 days later (day 3), the third 4 days later (day 7).
   A wrong answer starts the cycle over. A correct answer before `due` is shown to the student but does not count.
   Old entries without ok/due are treated as ok = 0, due = day after the mistake, so nothing stored earlier is lost. */
const REPEAT_GAPS = [1, 2, 4];
const REPEAT_NEED = REPEAT_GAPS.length;
const rpPad = (n) => String(n).padStart(2, "0");
const rpDay = (ts) => { const d = new Date(ts == null ? Date.now() : ts); return d.getFullYear() + "-" + rpPad(d.getMonth() + 1) + "-" + rpPad(d.getDate()); };
function rpAddDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.getUTCFullYear() + "-" + rpPad(t.getUTCMonth() + 1) + "-" + rpPad(t.getUTCDate());
}
function rpState(w) {
  const ok = Math.max(0, Math.min(REPEAT_NEED - 1, +(w && w.ok) || 0));
  const due = w && /^\d{4}-\d{2}-\d{2}$/.test(w.due || "") ? w.due : rpAddDays(rpDay(w && w.ts), REPEAT_GAPS[0]);
  return { ok, due };
}
/* One answer to a question. w: stored entry or undefined, day: today as YYYY-MM-DD, nowTs: Date.now(), q: {vid, sec, n}.
   Returns {entry, status, ok, due}; entry === null means "remove from the list".
   status: none (right, nothing to repeat) | wrong (new or restarted) | early (right, but not its day yet) | step (counted) | fixed (3 of 3) */
function rpAnswer(w, correct, day, nowTs, q) {
  if (!correct) {
    const due = rpAddDays(day, REPEAT_GAPS[0]);
    return { entry: { vid: q.vid, sec: q.sec, n: q.n, ts: nowTs, ok: 0, due }, status: "wrong", ok: 0, due };
  }
  if (!w) return { entry: null, status: "none", ok: 0, due: "" };
  const s = rpState(w);
  if (day < s.due) return { entry: Object.assign({}, w, { ok: s.ok, due: s.due }), status: "early", ok: s.ok, due: s.due };
  const ok = s.ok + 1;
  if (ok >= REPEAT_NEED) return { entry: null, status: "fixed", ok: REPEAT_NEED, due: "" };
  const due = rpAddDays(day, REPEAT_GAPS[ok]);
  return { entry: Object.assign({}, w, { ok, due }), status: "step", ok, due };
}
if (typeof module !== "undefined" && module.exports) module.exports = { REPEAT_GAPS, REPEAT_NEED, rpDay, rpAddDays, rpState, rpAnswer };
(() => {
"use strict";

/* ---------- utilities ---------- */
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
const LET = "abcdefghijklmnopqrstuvwxyz";
const today = () => new Date().toISOString().slice(0, 10);
const words = (t) => (t.trim().match(/\S+/g) || []).length;
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const norm = (s) => String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/\s+/g, " ").trim();

const store = {
  get(k, d) { try { const v = localStorage.getItem("dtb." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("dtb." + k, JSON.stringify(v)); } catch {} if (store.onSet) store.onSet(k); }
};
// Test mode is a per-tab, temporary choice. A stored "learn" must never turn
// every later test into a non-interactive answer sheet.
const modeStore = {
  get() { try { const v = sessionStorage.getItem("dtb.mode"); return ["train", "exam", "learn"].includes(v) ? v : "train"; } catch { return "train"; } },
  set(v) { try { sessionStorage.setItem("dtb.mode", v); } catch {} }
};
// One stable shuffle per attempt. The seed is dropped on restart/reload, so a
// retake gets fresh option and matching-card positions without moving between
// mode/language re-renders of the same attempt.
const TRY_SEEDS = new Map();
function attemptSeed(vid) {
  if (!TRY_SEEDS.has(vid)) TRY_SEEDS.set(vid, (Math.random() * 0xFFFFFFFF) >>> 0);
  return TRY_SEEDS.get(vid);
}
function resetAttempt(vid) { TRY_SEEDS.delete(vid); }
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffleArr(a, rand) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function shuffleForAttempt(sec, it, seed) {
  const rand = mulberry32(seed);
  const d = JSON.parse(JSON.stringify(it));
  if (sec === "l1" && Array.isArray(d.ads)) {
    const order = shuffleArr(d.ads.slice(), rand), map = new Map();
    order.forEach((a, i) => { const old = a.l; a.l = LET[i]; map.set(old, a.l); });
    d.ads = order;
    d.persons = d.persons.map(p => ({ ...p, ans: map.get(p.ans) || p.ans }));
    return d;
  }
  if (sec === "l3" && Array.isArray(d.posts)) {
    const order = shuffleArr(d.posts.slice(), rand), map = new Map();
    order.forEach((a, i) => { const old = a.l; a.l = LET[i]; map.set(old, a.l); });
    d.posts = order;
    d.persons = d.persons.map(p => ({ ...p, ans: map.get(p.ans) || p.ans }));
    return d;
  }
  if (sec === "h2" && Array.isArray(d.opts) && Array.isArray(d.ans)) {
    const old = d.opts.slice();
    const order = shuffleArr(d.opts.map((_, i) => i), rand);
    const map = new Map(order.map((oldI, newI) => [LET[oldI], LET[newI]]));
    d.opts = order.map(i => old[i]);
    d.ans = d.ans.map(a => map.get(a) || a);
    return d;
  }
  if (sec === "s1" && Array.isArray(d.opts) && Array.isArray(d.opts[0])) {
    const old = d.opts.slice();
    const order = shuffleArr(old.map((_, i) => i), rand);
    const map = new Map(order.map((oldI, newI) => [LET[oldI], LET[newI]]));
    d.opts = order.map((oldI, newI) => [LET[newI], old[oldI][1]]);
    d.ans = d.ans.map(a => map.get(a) || a);
    return d;
  }
  if (sec === "s2" && Array.isArray(d.opts) && Array.isArray(d.ans)) {
    d.opts = d.opts.map((opts, gi) => {
      const order = shuffleArr(opts.map((_, j) => j), rand);
      const map = new Map(order.map((oldJ, newJ) => [LET[oldJ], LET[newJ]]));
      d.ans[gi] = map.get(d.ans[gi]) || d.ans[gi];
      return order.map(j => opts[j]);
    });
    return d;
  }
  const mixMC = (q) => {
    if (!q || q.type !== "mc" || !Array.isArray(q.opts)) return;
    const oldIdx = LET.indexOf(q.ans);
    if (oldIdx < 0) return;
    const order = shuffleArr(q.opts.map((_, i) => i), rand);
    q.opts = order.map(i => q.opts[i]);
    q.ans = LET[order.indexOf(oldIdx)];
  };
  if (sec === "h4" && Array.isArray(d.msgs)) {
    d.msgs.forEach(m => mixMC(m.q));
    return d;
  }
  if (Array.isArray(d.qs)) d.qs.forEach(mixMC);
  return d;
}
function markActive() { const d = store.get("days", []); if (!d.includes(today())) { d.push(today()); store.set("days", d.slice(-400)); } }
function saveRes(vid, score, max) {
  const r = store.get("res", {});
  const o = r[vid] || { best: 0, n: 0 };
  if (!o.n && o.first == null) o.first = score; // first attempt is kept for the rating: retakes must not hide the original mistakes
  o.last = score; o.max = max; o.n++; o.ts = Date.now(); o.best = Math.max(o.best || 0, score);
  r[vid] = o; store.set("res", r); markActive();
  // compact activity log for the teacher cabinet (last 2000 attempts); synced to Firestore
  const log = store.get("log", []);
  if (Array.isArray(log)) { log.push({ t: o.ts, vid, sc: score, mx: max }); store.set("log", log.slice(-2000)); }
}
const resOf = (vid) => store.get("res", {})[vid];
// A mistake leaves the list only after 3 correct answers on separate days (see a0_repeat.js).
// Returns what happened to every question that has a mistake on record, so the result screen can explain it.
function trackItems(list) { // list: [{key, n, ok, vid, sec}]
  const w = store.get("wrong", {}), ns = store.get("nstat", {}), day = rpDay(), now = Date.now(), out = [];
  for (const it of list) {
    const r = rpAnswer(w[it.key], it.ok, day, now, it);
    if (r.entry) w[it.key] = r.entry; else delete w[it.key];
    if (r.status !== "none") out.push({ key: it.key, n: it.n, status: r.status, ok: r.ok, due: r.due });
    if (it.n) { const s = ns[it.n] || [0, 0]; s[0] += it.ok ? 1 : 0; s[1]++; ns[it.n] = s; }
  }
  store.set("wrong", w); store.set("nstat", ns); updateNav();
  return out;
}
// Dates are shown as DD.MM. (same in every language); "today"/"tomorrow" stay Russian keys that the language pass translates.
const rpPretty = (day) => { if (!day) return ""; if (day === rpDay()) return "сегодня"; if (day === rpAddDays(rpDay(), 1)) return "завтра"; const [, m, d] = day.split("-"); return d + "." + m + "."; };
// Explanation under a result: why a mistake is still on the list after a correct answer and when to come back.
// Every sentence is its own text node so the language pass can translate it (src/i18n_*.txt, ids x5...).
function repeatNote(changes) {
  const by = (st) => (changes || []).filter(c => c.status === st);
  const nums = (list, withStep) => h("span", { class: "rp-n" }, list.map(c => "№" + c.n + (withStep ? " (" + c.ok + "/" + REPEAT_NEED + ")" : "")).join(", "));
  const earliest = (list) => rpPretty(list.map(c => c.due).sort()[0]);
  const line = (icon, list, text, withStep, dueLabel, due) => h("div", { class: "rp-line" }, icon + " ", nums(list, withStep), " — ", text, dueLabel ? [" ", h("span", null, dueLabel), " ", h("b", null, due)] : null);
  const fixed = by("fixed"), step = by("step"), early = by("early"), bad = by("wrong");
  const lines = [];
  if (fixed.length) lines.push(line("✅", fixed, "Ошибка закрыта навсегда: 3 верных ответа в разные дни."));
  if (step.length) lines.push(line("🔁", step, "Повторение засчитано.", true, "Следующее повторение с:", earliest(step)));
  if (early.length) lines.push(line("⏳", early, "Верно, но срок ещё не наступил, поэтому ошибка остаётся в списке.", false, "Засчитается с:", earliest(early)));
  if (bad.length) lines.push(line("❗", bad, "Ошибка записана. Вернитесь завтра: нужно 3 верных ответа в разные дни, через 1, 3 и 7 дней после ошибки."));
  return lines.length ? h("div", { class: "note info repeat-note" }, h("b", null, "Как закрываются ошибки"), lines) : null;
}

/* ---------- ИИ (sample capability) ---------- */
let SAMPLE = null, sampleChecked = false;
// Local version (no claude.ai runtime): the small server in server.js forwards requests to the ИИ API using OPENAI_API_KEY
async function localSample() {
  try { const st = await (await fetch("/api/status")).json(); if (!st.ready) return null; } catch { return null; }
  const call = async (input, opts = {}) => {
    const messages = typeof input === "string" ? [{ role: "user", content: input }] : input;
    let r;
    // the server lets only teacher-verified students use the AI; it recognises them by the cloud login token
    const headers = { "Content-Type": "application/json" };
    try { if (cloudOn()) headers.Authorization = "Bearer " + await fbToken(); } catch {}
    try { r = await fetch("/api/ai", { method: "POST", headers, body: JSON.stringify({ messages, tier: opts.modelTier || "default" }), signal: opts.signal }); }
    catch (e) { throw e && e.name === "AbortError" ? { code: "cancelled" } : { code: "network" }; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw { code: j.code || "error", message: j.message, contact: j.contact || "" };
    opts.onText && opts.onText({ text: j.text, delta: j.text });
    return { text: j.text };
  };
  call.json = async (input, opts = {}) => { const { text } = await call(input, opts); const m = text.match(/\{[\s\S]*\}/); try { return JSON.parse(m[0]); } catch { throw { code: "invalid_json" }; } };
  return call;
}
const sampleReady = (window.claude && window.claude.use ? window.claude.use("sample") : localSample())
  .then(s => { SAMPLE = s; sampleChecked = true; refreshAI(); return s; })
  .catch(() => { sampleChecked = true; refreshAI(); return null; });
function refreshAI() { document.querySelectorAll("[data-ai]").forEach(el => { el.hidden = !SAMPLE; }); document.querySelectorAll("[data-noai]").forEach(el => { el.hidden = !!SAMPLE || !sampleChecked; }); }
const ERR = {
  not_granted: "Вы не разрешили странице обращаться к ИИ. Автоматическая проверка ответов работает и без него.",
  sampling_disabled: "ИИ недоступен для этого аккаунта.",
  rate_limited: "Слишком много запросов подряд или исчерпан лимит. Попробуйте немного позже.",
  session_expired: "Сессия истекла. Войдите в claude.ai снова и обновите страницу.",
  invalid_json: "Ответ пришёл в неожиданном формате. Нажмите кнопку ещё раз.",
  refused: "ИИ не ответил на этот запрос. Измените текст.",
  prompt_too_large: "Текст слишком длинный. Сократите его.",
  cancelled: "Запрос остановлен.",
  network: "Нет связи с локальным сервером. Запущен ли npm start?",
  authentication_error: "Ключ API не подходит. Проверьте OPENAI_API_KEY.",
  error: "ИИ вернул ошибку. Попробуйте ещё раз."
};
// shown to everybody the teacher has not verified yet; the WhatsApp number comes from the server (VERIFY_CONTACT)
const notVerifiedText = (contact) => "Тренажёр создан волонтёрски и остаётся бесплатным. Платным здесь является только ИИ: за каждый его ответ приходится платить за API. Поэтому полный доступ к ИИ открывается тем, кто вносит символический взнос на его оплату. Чтобы получить доступ, зарегистрируйтесь в облаке (анкета: e-mail и пароль) и напишите в WhatsApp" + (contact ? ": " + contact : "") + ". Там вам расскажут, как внести взнос. После подтверждения откроются все инструменты, и вы сможете полноценно готовиться к экзамену.";
const errText = (e) => e && e.code === "not_verified" ? notVerifiedText(e.contact) : (ERR[e && e.code] || "Не удалось связаться с ИИ. Попробуйте ещё раз.");
function thinking(msg) { return h("div", { class: "thinking" }, h("span", { class: "dots" }, h("i"), h("i"), h("i")), msg || "ИИ думает…"); }
async function getSample() { const s = SAMPLE || await sampleReady; if (!s) throw { code: "not_granted" }; return s; }
const LANG_NAME = { ru: "Russian", en: "English", de: "German", fr: "French", tr: "Turkish", ar: "Arabic", it: "Italian", uk: "Ukrainian" };
// German names for prompts written in German ("Übersetzung ins …")
const LANG_DE = { ru: "Russische", en: "Englische", fr: "Französische", tr: "Türkische", ar: "Arabische", it: "Italienische", uk: "Ukrainische" };
// the interface language (German by default) decides in which language the AI explains, and into which language it translates
// "auf …" for German prompts: the language explanations are written in
const LANG_AUF = { ru: "Russisch", en: "Englisch", de: "Deutsch", fr: "Französisch", tr: "Türkisch", ar: "Arabisch", it: "Italienisch", uk: "Ukrainisch" };
const aufLang = () => "auf " + (LANG_AUF[aiLang()] || "Deutsch");
const aiLang = () => (typeof curLang === "function" ? curLang() : store.get("lang", "de"));
// rule for word lists after an AI answer: none for a German interface, otherwise translations into the interface language
const glossaryDe = (what) => aiLang() === "de" ? "" : ` Danach eine Leerzeile und ${what} aus dem Text mit Übersetzung ins ${LANG_DE[aiLang()]}, eine pro Zeile.`;
function langNote(prompt) {
  const l = aiLang(), n = LANG_NAME[l];
  const note = l === "de"
    ? "\n\n[Interface language: German. Write every explanation, comment, tip, summary and error description in simple, clear German (level B2). Do NOT translate German words or sentences into any other language and do not add glossaries or word lists with translations. Role-play replies stay in German.]"
    : `\n\n[Interface language: ${n}. Write every explanation, comment, tip, summary and error description in ${n}. Whenever you translate German words or sentences, translate them into ${n} only${l === "ru" ? "" : ", never into Russian or any other language"}. Keep German quotes, corrections and examples in German. Role-play replies of a conversation partner or examiner stay in German.]`;
  if (typeof prompt === "string") return prompt + note;
  const c = prompt.map((m) => Object.assign({}, m));
  for (let i = c.length - 1; i >= 0; i--) if (c[i].role === "user") { c[i].content += note; break; }
  return c;
}
async function askJSON(prompt, opts = {}) { const s = await getSample(); return s.json(langNote(prompt), Object.assign({ cache: false }, opts)); }
async function askText(prompt, opts = {}) { const s = await getSample(); return s(langNote(prompt), opts); }
function aiButton(label, onClick, cls) { return h("button", { class: "btn " + (cls || "primary"), "data-ai": "", hidden: !SAMPLE, onclick: onClick }, h("span", { class: "ai" }, "AI"), label); }
const LOCAL = !(window.claude && window.claude.use);
function noAiNote(text) { return h("div", { class: "note", "data-noai": "", hidden: !!SAMPLE || !sampleChecked }, LOCAL ? "Проверка ИИ выключена: не задан ключ API. Остановите сервер и запустите его так: OPENAI_API_KEY=sk-... npm start (ключ создаётся на platform.openai.com). Либо делайте письма в онлайн-версии на claude.ai, там проверка работает без ключа." : text || "Проверка через ИИ недоступна в этом просмотре. Откройте страницу на claude.ai и разрешите доступ к ИИ, когда появится запрос."); }

/* ---------- speech: natural German voices, one voice per speaker ---------- */
const TTS = window.speechSynthesis;
let deVoices = [];
const F_VOICES = /katja|amala|seraphina|louisa|ingrid|anna|helena|petra|hedda|viktoria|sandy|marlene|vicki|elke|gisela|klarissa|maja|tanja|elisabeth|kerstin|christel|leni|sabina|shelley|grandma|flo\b|google deutsch|female|frau/i;
const M_VOICES = /conrad|killian|florian|jonas|klaus|markus|yannick|stefan|bernd|christoph|ralf|kasper|hans|martin|jan\b|reed|eddy|rocko|grandpa|male|mann|georg|lukas|felix/i;
function voiceScore(v) {
  const n = v.name; let s = 0;
  if (/natural|neural|online/i.test(n)) s += 100;
  if (/premium|enhanced|siri|verbessert/i.test(n)) s += 80;
  if (/google/i.test(n)) s += 60;
  if (F_VOICES.test(n) || M_VOICES.test(n)) s += 10;
  if (/espeak|compact|eloquence|grandma|grandpa|rocko|shelley|reed|flo\b|eddy/i.test(n)) s -= 60;
  if (/de-DE/i.test(v.lang)) s += 5;
  return s;
}
const voiceGender = (v) => M_VOICES.test(v.name) && !/female/i.test(v.name) ? "m" : F_VOICES.test(v.name) ? "f" : "?";
const isNatural = (v) => v && voiceScore(v) >= 60;
function loadVoices() { if (!TTS) return; deVoices = TTS.getVoices().filter(v => /^de(-|_|$)/i.test(v.lang)); deVoices.sort((a, b) => voiceScore(b) - voiceScore(a)); }
if (TTS) { loadVoices(); TTS.onvoiceschanged = () => { loadVoices(); document.querySelectorAll("[data-voices]").forEach(p => p._refresh && p._refresh()); }; }
const vcfg = () => store.get("voice", { f: "", m: "", rate: 1 });

const F_NAMES = /^(frau|kundin|chefin|leiterin|verkäuferin|kollegin|mitarbeiterin|sekretärin|ärztin|lehrerin|teamleiterin|erzieherin|alimi|amira|anita|barthum|ella|emilia|lena|melanie|mia|michaella|sabine|sandra|jana|anna|katia|kathrin|andrea|daniela|barbara|rita|lara|clara|anja|irina|erisia|trixi|julia|gina|miriam|petra|adriane)/i;
const M_NAMES = /^(herr|chef\b|kunde|leiter\b|verkäufer\b|kollege|mitarbeiter\b|teamleiter\b|sprecher|ignacio|karl|markus|max|michael|murat|mustafa|simmering|timbur|tom|thomas|zarif|juri|mario|taro|felix|daniel|robert|stefan|guido|waldemar|julius|konstantinos|roman|paul|eno|hans|ahmed|achmed)/i;
function guessGender(who, i) {
  const w = String(who || "").trim();
  if (F_NAMES.test(w)) return "f";
  if (M_NAMES.test(w)) return "m";
  const m = w.match(/(\d)/); if (m) return +m[1] % 2 ? "f" : "m";
  return i % 2 ? "m" : "f";
}
// Assign a distinct voice to each speaker of a recording
function castVoices(segs) {
  loadVoices();
  const c = vcfg();
  const pool = (g) => {
    const pref = deVoices.find(v => v.name === c[g]);
    const same = deVoices.filter(v => voiceGender(v) === g && v !== pref);
    return [pref, ...same].filter(Boolean);
  };
  const F = pool("f"), M = pool("m");
  const speakers = []; segs.forEach(s => { if (!speakers.includes(s.who)) speakers.push(s.who); });
  const cast = {}; let fi = 0, mi = 0;
  speakers.forEach((who, i) => {
    const g = segs.find(s => s.who === who).g || guessGender(who, i);
    let v = null, pitch = 1;
    if (g === "f") { v = F[fi % Math.max(F.length, 1)] || null; if (F.length && fi >= F.length) pitch = 1.12; fi++; }
    else { v = M[mi % Math.max(M.length, 1)] || null; if (M.length && mi >= M.length) pitch = 0.88; mi++; }
    if (!v) { v = deVoices[0] || null; pitch = g === "m" ? 0.78 : 1.1; }
    cast[who] = { v, pitch, g };
  });
  return cast;
}
// make phone numbers and spelled names sound like a real announcer
function speakable(t) {
  return t
    .replace(/\b([A-ZÄÖÜß]{1,3}(?:\s?-\s?[A-ZÄÖÜß]{1,3}){2,})\b/g, (m) => m.split(/\s?-\s?/).join(", ") + ",")
    .replace(/\b0\d{2,4}(?:[\s\-]\d{1,4}){1,5}\b|\b0\d{7,11}\b/g, (m) => m.replace(/[\s\-]+/g, " ").split(" ").map(g => g.split("").join(" ")).join(", "))
    .replace(/\*innen/g, "innen").replace(/20XX/g, "zwanzig x x");
}
function chunks(t) {
  const sents = t.match(/[^.!?]+[.!?]+["“”»]*\s*|[^.!?]+$/g) || [t];
  const out = []; let cur = "";
  for (const s of sents) { if ((cur + s).length > 200 && cur) { out.push(cur.trim()); cur = ""; } cur += s; }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function fnv(s) { let h = 0x811c9dc5; for (const x of new TextEncoder().encode(s)) { h ^= x; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); }
const segKey = (s) => fnv((s.who || "") + "\u0001" + s.t);
let AUDIO = {}; // pre-rendered neural recordings (assets/audio/index.json), produced by src/gen_audio.py
const audioReady = location.protocol.startsWith("http") ? fetch("assets/audio/index.json").then(r => r.ok ? r.json() : {}).then(j => { AUDIO = j || {}; }).catch(() => {}) : Promise.resolve();
let activePlayer = null;
let liveAudio = null;
function stopAll() { if (liveAudio) { liveAudio.onerror = null; liveAudio.pause(); liveAudio = null; } if (activePlayer) activePlayer.stop(); else if (TTS) TTS.cancel(); }
// speak any text: neural voice from the local server (npm start), browser voice as fallback
function browserSpeak(text, g) { if (!TTS) return; loadVoices(); const c = castVoices([{ who: "x", t: text, g: g || "f" }]).x; speakLater(chunks(speakable(text)).map(t => { const u = new SpeechSynthesisUtterance(t); if (c.v) { u.voice = c.v; u.lang = c.v.lang; } else u.lang = "de-DE"; u.pitch = c.pitch; u.rate = vcfg().rate || 1; return u; })); }
function speakText(text, g) {
  stopAll();
  if (!(LOCAL && location.protocol.startsWith("http"))) return browserSpeak(text, g);
  const au = liveAudio = new Audio("api/tts?g=" + (g === "m" ? "m" : "f") + "&t=" + encodeURIComponent(speakable(text)));
  au.playbackRate = vcfg().rate || 1;
  au.onerror = () => { if (liveAudio === au) { liveAudio = null; browserSpeak(text, g); } };
  au.play().catch(() => au.onerror && au.onerror());
}

function makePlayer(segs, opt = {}) {
  // segs: [{who, t, g?}]; opt: {title, once, onLine(i), onEnd}
  let plays = 0, state = "idle", locked = false;
  const count = h("span", { class: "small muted mono" }, "");
  const playBtn = h("button", { class: "btn primary" }, "▶ Слушать");
  const stopBtn = h("button", { class: "btn", disabled: true }, "■");
  const cast = castVoices(segs);
  const castLine = h("span", { class: "cast" });
  const fillCast = () => { const c = castVoices(segs); Object.assign(cast, c); castLine.textContent = Object.keys(c).filter(Boolean).length > 1 ? Object.entries(c).map(([w, x]) => `${w}: ${x.v ? x.v.name.replace(/^Microsoft |\s*\(.*\)|Online|Natural|- Deutsch.*$/g, "").trim() : "—"}`).join(" · ") : ""; };
  fillCast();
  const box = h("div", { class: "player" }, h("span", { class: "wave", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i")),
    h("div", { style: "display:flex;flex-direction:column;min-width:0;flex:1" }, opt.title ? h("span", { class: "ptitle" }, opt.title) : null, castLine), playBtn, stopBtn, count);
  const useAudio = segs.every(s => AUDIO[segKey(s)]);
  if (useAudio) castLine.textContent = "диктор: нейроголос Microsoft";
  if (!TTS && !useAudio) { box.replaceChildren(h("span", { class: "small muted" }, "Браузер не умеет озвучивать текст. Откройте страницу в Chrome или Edge, либо читайте транскрипт.")); return box; }
  const setState = (s) => {
    state = s; box.classList.toggle("playing", s === "playing");
    playBtn.textContent = s === "playing" ? "❚❚ Пауза" : s === "paused" ? "▶ Дальше" : locked ? "Прослушано" : plays ? "↻ Ещё раз" : "▶ Слушать";
    playBtn.disabled = locked && s === "idle"; stopBtn.disabled = s === "idle";
  };
  let cur = null, ai = 0, atimer = null; const keep = [];
  const halt = () => { if (TTS) TTS.cancel(); clearTimeout(atimer); if (cur) { cur.onended = cur.onerror = null; cur.pause(); cur = null; } };
  const done = () => { if (activePlayer === api) { plays++; if (opt.once) locked = true; count.textContent = opt.once ? "на экзамене звучит 1 раз" : `прослушано: ${plays}`; stop(); opt.onEnd && opt.onEnd(); } };
  function nextAudio() {
    if (activePlayer !== api) return;
    if (ai >= segs.length) { done(); return; }
    const i = ai, au = new Audio("assets/audio/" + AUDIO[segKey(segs[i])]);
    au.playbackRate = vcfg().rate || 1; cur = au; opt.onLine && opt.onLine(i);
    au.onended = () => { ai++; atimer = setTimeout(nextAudio, 350); };
    au.onerror = () => { ai++; nextAudio(); };
    au.play().catch(() => { ai++; nextAudio(); });
  }
  function stop() { halt(); if (activePlayer === api) activePlayer = null; setState("idle"); opt.onLine && opt.onLine(-1); }
  function play() {
    stopAll(); activePlayer = api; halt();
    if (!useAudio) fillCast(); // recordings keep their label: the browser voices are not the ones heard
    if (useAudio) { ai = 0; setState("playing"); nextAudio(); return; }
    const rate = vcfg().rate || 1;
    const q = [];
    const startSpeech = () => {
    segs.forEach((s, i) => chunks(speakable(s.t)).forEach(t => q.push({ i, t, who: s.who })));
    q.forEach((it, n) => {
      const c = cast[it.who] || {};
      const u = new SpeechSynthesisUtterance(it.t);
      if (c.v) { u.voice = c.v; u.lang = c.v.lang; } else u.lang = "de-DE";
      u.pitch = c.pitch || 1; u.rate = rate;
      u.onstart = () => { api.mark && api.mark(); opt.onLine && opt.onLine(it.i); };
      u.onerror = (e) => { if (e.error && e.error !== "interrupted" && e.error !== "canceled") { castLine.textContent = "Ошибка озвучки: " + e.error; } };
      if (n === q.length - 1) u.onend = done;
      keep.push(u); TTS.speak(u);
      if (n < q.length - 1 && q[n + 1].i !== it.i) { const p = new SpeechSynthesisUtterance(","); p.volume = 0; p.rate = 1.4; keep.push(p); TTS.speak(p); }
    });
    };
    setState("playing");
    // Chrome swallows speak() right after cancel(), so wait a moment; also keep the utterances referenced
    TTS.cancel(); let started = false;
    setTimeout(() => { if (activePlayer === api && state === "playing") startSpeech(); }, 120);
    setTimeout(() => { if (activePlayer === api && state === "playing" && !started && !TTS.speaking) { stop(); castLine.textContent = "Браузер не смог озвучить текст. Откройте раздел «Голос» и проверьте немецкие голоса."; } }, 3500);
    api.mark = () => { started = true; };
  }
  playBtn.onclick = () => {
    if (state === "playing") { if (useAudio) { clearTimeout(atimer); cur && cur.pause(); } else TTS.pause(); setState("paused"); }
    else if (state === "paused") { if (useAudio) { if (cur && !cur.ended) cur.play(); else nextAudio(); } else TTS.resume(); setState("playing"); }
    else if (!locked) play();
  };
  stopBtn.onclick = () => { stop(); if (opt.once && plays === 0) { /* stopping early in exam mode counts as the one play */ locked = true; setState("idle"); } };
  const api = { stop, el: box };
  setState("idle");
  return box;
}
// Translations of German talks follow the interface language: one file per language (assets/tr/<lang>.json,
// {topic id: [opening line, turn 1 … turn 4]}), loaded when a translation is first asked for.
// German is the original, so with a German interface there is nothing to translate.
const TR_FILES = {};
const loadTr = (lang) => TR_FILES[lang] || (TR_FILES[lang] = fetch(`assets/tr/${lang}.json`)
  .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
  .catch((e) => { delete TR_FILES[lang]; throw e; }));
const hasTr = () => curLang() !== "de";
// an empty line under a German text, ref = [topic id, position in the file]; "notr" keeps the interface translator away from it
const trLine = (ref) => Object.assign(h("div", { class: "tr-line notr", hidden: true }), { trRef: ref });
// the button that shows or hides translation lines (onShow: e.g. open the transcript they sit in)
function trButton(lines, onShow) {
  const btn = h("button", { class: "btn ghost small" }, "Показать перевод");
  let shown = false;
  btn.onclick = async () => {
    if (shown) {
      shown = false; lines.forEach(l => { l.hidden = true; }); btn.textContent = "Показать перевод";
      return;
    }
    const lang = curLang();
    try {
      const file = await loadTr(lang);
      lines.forEach(l => { const [id, i] = l.trRef; l.textContent = file[id][i]; l.lang = lang; l.dir = lang === "ar" ? "rtl" : "ltr"; l.hidden = false; });
      shown = true; btn.textContent = "Скрыть перевод";
      if (onShow) onShow();
    } catch (e) { btn.textContent = "Не удалось загрузить перевод. Нажмите ещё раз"; }
  };
  return btn;
}
function transcript(segs, open) {
  const spoken = segs.map(s => h("span", null, s.t));
  const tr = segs.map(s => (s.tr && hasTr() ? trLine(s.tr) : null));
  const lines = segs.map((s, i) => h("div", null, s.who ? h("div", { class: "spk" }, s.who) : null, spoken[i], tr[i]));
  const box = h("div", { class: "transcript", hidden: !open }, lines);
  const btn = h("button", { class: "btn ghost small" }, open ? "Скрыть транскрипт" : "Показать транскрипт");
  const setOpen = (on) => { box.hidden = !on; btn.textContent = on ? "Скрыть транскрипт" : "Показать транскрипт"; };
  btn.onclick = () => setOpen(box.hidden);
  const trLines = tr.filter(Boolean);
  const trBtn = trLines.length ? trButton(trLines, () => setOpen(true)) : null;
  return { box, btn, trBtn, highlight(i) { spoken.forEach((l, n) => l.classList.toggle("now", n === i)); } };
}
const SPOKEN = [];
// Chrome drops speak() right after cancel(): queue the utterances after a short pause and keep them referenced
function speakLater(utts) { TTS.cancel(); SPOKEN.length = 0; SPOKEN.push(...utts); setTimeout(() => utts.forEach((u) => TTS.speak(u)), 120); }
function speakBtn(text, g) {
  return h("button", { class: "btn ghost small", title: "Озвучить", onclick: () => speakText(text, g) }, "🔊");
}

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
    const explainBox = h("div", { class: "explain", hidden: true });
    const why = aiButton("Почему?", () => explain(it, explainBox, why), "small");
    why.hidden = true; why.dataset.ai = "";
    const verdict = h("span", { class: "small" });
    const foot = h("div", { class: "qfoot" }, verdict, why);
    const btns = [];
    let el;
    const choose = (val) => {
      if (s.done || finished) return;
      s.val = val;
      btns.forEach(b => b.classList.toggle("sel", b.dataset.v === val));
      if (it.kind === "gap") sel.classList.toggle("chosen", !!val);
      if (mode === "train") { reveal(it); afterTrain(); }
      paint(it);
      cfg.onChange && cfg.onChange();
    };
    let sel = null;
    if (it.kind === "gap") {
      sel = h("select", { id: `g-${vid}-${it.n}`, "aria-label": "Lücke " + it.n },
        h("option", { value: "" }, "…"), it.opts.map(o => h("option", { value: o[0] }, `${o[0]}) ${o[1]}`)));
      sel.onchange = () => choose(sel.value || null);
      const fix = h("span", { class: "fix", hidden: true });
      el = h("span", { class: "gap" }, h("span", { class: "gn" }, it.n), sel, fix);
      W[it.key] = { el, btns, sel, fix, why, explainBox, verdict, foot, choose: (v) => { sel.value = v; choose(v); } };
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
    el = h("div", { class: "q" }, h("div", { class: "qh" }, h("span", { class: "qn" }, it.n), h("div", { class: "qt" }, it.textEl || it.text)), optsEl, foot, explainBox);
    W[it.key] = { el, btns, why, explainBox, verdict, foot, choose };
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
      w.why.hidden = !SAMPLE;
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

  async function explain(it, box, btn) {
    box.hidden = false; btn.disabled = true;
    box.replaceChildren(thinking("ИИ разбирает вопрос…"));
    const s = st[it.key];
    const L = aiLang(), de = L === "de";
    const p = `Ты — опытный преподаватель немецкого, готовишь ученика к экзамену telc DTB B2 Beruf.
Объясни ${de ? "на простом, понятном немецком языке (уровень B2)" : "на языке интерфейса ученика: " + LANG_NAME[L]}, почему в задании ниже правильный ответ «${optLabel(it, it.ans)}».
${s.val && s.val !== it.ans ? `Ученик выбрал «${optLabel(it, s.val)}» — объясни, почему это неверно.` : ""}
Процитируй дословно немецкую фразу из текста, которая доказывает ответ${de ? " (без перевода на другие языки)" : ", и переведи её на " + LANG_NAME[L]}. В конце дай 2–3 полезных немецких слова или выражения из этого места${de ? " с коротким объяснением по-немецки, без переводов" : " с переводом на " + LANG_NAME[L]}.
Пиши коротко и понятно (5–9 предложений), без Markdown-разметки, без заголовков.

Часть экзамена: ${cfg.label}
${(cfg.context ? cfg.context(it) : "").slice(0, 14000)}

Вопрос ${it.n}: ${it.text || ""}
${it.kind === "mc" ? it.opts.map((o, i) => `${LET[i]}) ${o}`).join("\n") : it.kind === "gap" ? "Варианты: " + it.opts.map(o => `${o[0]}) ${o[1]}`).join(", ") : it.kind === "rf" ? "Richtig / Falsch" : "Варианты ответа: буквы " + it.letters.join(", ")}`;
    try {
      await askText(p, { onText: ({ text }) => { box.textContent = text; } });
    } catch (e) { box.textContent = e.text || errText(e); }
    btn.disabled = false;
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
      h("span", { class: "big" }, `${sc}/${mx}`),
      h("span", { class: "chip " + (pct >= 60 ? "ok" : pct >= 40 ? "warn" : "bad") }, `${pct}% · ${pts} из ${pmx} баллов`),
      h("span", { class: "small muted", style: "flex:1;min-width:200px" }, pct >= 60 ? "Это уровень сдачи (60% и выше)." : "Пока ниже 60%. Посмотрите ошибки и нажмите «Почему?»."),
      h("button", { class: "btn", onclick: () => cfg.restart && cfg.restart() }, "↻ Пройти заново"),
      cfg.next ? h("a", { class: "btn primary", href: cfg.next }, "Следующий вариант →") : null));
    const rn = repeatNote(changes); if (rn) resultBox.append(rn);
    checkBtn.hidden = true;
    cfg.onDone && cfg.onDone(sc, mx);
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
  const footer = h("div", { class: "stack" }, h("div", { class: "footer-bar" }, checkBtn), resultBox);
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

/* ---------- exam parts ---------- */
const P = (arr) => arr.map(p => h("p", null, p));
const docEl = (title, heading, paras) => h("div", { class: "doc" }, title ? h("div", { class: "dt" }, title) : null, heading ? h("h3", null, heading) : null, P(paras));
const mailEl = (label, paras) => h("div", { class: "mail" }, h("div", { class: "mh" }, label), h("div", { class: "mb" }, P(paras)));
const qItems = (qs) => qs.map(q => ({ key: String(q.n), n: q.n, kind: q.type, text: q.text, opts: q.opts, ans: q.type === "rf" ? q.ans : q.ans }));
const lbl = (it) => "Вариант " + it.v;

const SECS = [
  { id: "l1", grp: "Lesen", t: "Lesen Teil 1", ru: "Люди и объявления", nums: "1–5", per: 3, list: () => DB.L1, label: lbl, min: 15,
    task: "Прочитайте, что ищут люди (1–5), и выберите подходящий текст (a–h). Каждый текст можно выбрать только один раз." },
  { id: "l2", grp: "Lesen", t: "Lesen Teil 2", ru: "Willkommensmappe", nums: "6–9", per: 3, list: () => DB.L2, label: (it) => `Text ${it.part} · №${it.v}`, min: 10,
    task: "Прочитайте текст из папки для новых сотрудников и решите: richtig или falsch, затем выберите a, b или c." },
  { id: "l3", grp: "Lesen", t: "Lesen Teil 3", ru: "Форум: кто кому отвечает", nums: "10–13", per: 3, list: () => DB.L3, label: lbl, min: 15,
    task: "Какой ответ на форуме (a–f) подходит к сообщению (10–13)? Если подходящего нет, выберите X." },
  { id: "l4", grp: "Lesen", t: "Lesen Teil 4", ru: "Протокол совещания", nums: "14–18", per: 3, list: () => DB.L4, label: (it) => `№${it.v}` + (it.topic ? ` · ${it.topic}` : ""), min: 20,
    task: "Прочитайте протокол и выберите правильный ответ a, b или c." },
  { id: "b", grp: "Lesen", t: "Beschwerde: вопросы 19–20", ru: "Записка шефа и письмо клиента", nums: "19–20", per: 3, list: () => DB.B.filter(b => b.qs.length), label: (it) => `№${String(it.v).replace("b", " (новый)")}` + (it.topic ? ` · ${it.topic}` : ""), min: 10,
    task: "Прочитайте записку шефа и письмо клиента и ответьте на вопросы 19 и 20." },
  { id: "bw", grp: "Schreiben", t: "Письмо клиенту (Beschwerde)", ru: "Пишете сами, ИИ проверяет", nums: "21", list: () => DB.B, label: (it) => `№${String(it.v).replace("b", " (новый)")}` + (it.topic ? ` · ${it.topic}` : ""), min: 25, write: true,
    task: "Прочитайте записку шефа и письмо клиента и напишите ответ клиенту сами. Проверка без ИИ покажет ошибки и структуру, а ИИ дополнительно оценит смысл и уровень B2." },
  { id: "f", grp: "Schreiben", t: "Forumsbeitrag", ru: "Мнение на форуме: пишете сами", nums: "58", list: () => DB.F, label: (it) => `${it.n}. ${it.title}`, min: 30, write: true,
    task: "Напишите сообщение на внутреннем форуме: что произошло, плюсы, минусы, ваше мнение. Текст можно проверить без ИИ или с ИИ." },
  { id: "s1", grp: "Schreiben", t: "Sprachbausteine 1", ru: "Пропуски: слова a–j", nums: "46–51", per: 0.5, list: () => DB.S1, label: (it) => `№${it.v}` + (it.subject ? ` · ${it.subject}` : ""), min: 10,
    task: "Какое слово (a–j) подходит в пропуск? Каждое слово используется один раз, некоторые лишние." },
  { id: "s2", grp: "Schreiben", t: "Sprachbausteine 2", ru: "Пропуски: a, b или c", nums: "52–57", per: 0.5, list: () => DB.S2, label: (it) => `№${it.v}` + (it.subject ? ` · ${it.subject.slice(0, 32)}` : ""), min: 10,
    task: "Выберите для каждого пропуска правильный вариант a, b или c." },
  { id: "h1", grp: "Hören", t: "Hören Teil 1", ru: "Три разговора на работе", nums: "22–27", per: 3, list: () => DB.H1, label: lbl, audio: true,
    task: "Вы услышите три разговора. К каждому два задания: richtig/falsch и выбор a, b или c." },
  { id: "h2", grp: "Hören", t: "Hören Teil 2", ru: "Мнения коллег", nums: "28–31", per: 3, list: () => DB.H2, label: (it) => `№${it.v}` + (it.id.length > 4 ? ` · набор ${it.id.slice(-1)}` : ""), audio: true,
    task: "Вы услышите четыре коротких разговора. Какое высказывание (a–f) подходит к каждому?" },
  { id: "h3", grp: "Hören", t: "Hören Teil 3", ru: "Совещание / доклад", nums: "32–35", per: 3, list: () => DB.H3, label: (it) => `№${it.v}` + (it.topic ? ` · ${it.topic}` : ""), audio: true,
    task: "Вы услышите сообщение на совещании. Выберите правильный ответ a, b или c." },
  { id: "h4", grp: "Hören", t: "Hören Teil 4", ru: "Сообщения на автоответчике", nums: "36–40", per: 3, list: () => DB.H4, label: lbl, audio: true,
    task: "Вы услышите пять сообщений на автоответчике. Выберите правильный ответ a, b или c." },
  { id: "n", grp: "Hören", t: "Telefonnotiz", ru: "Записка по телефонному сообщению", nums: "41–45", list: () => DB.N, label: (it) => `${it.name} · ${it.type}`, audio: true,
    task: "Прослушайте сообщение и заполните записку: имя, телефон, важная информация, что нужно сделать." },
  { id: "sp1", grp: "Sprechen", t: "Sprechen Teil 1", ru: "Презентация + вопросы (2+2 мин)", nums: "T1", list: () => DB.SP1, label: (it) => `${it.n}. ${it.title}`,
    task: "Подготовьте и произнесите короткую презентацию по теме (около 2 минут), затем ответьте на вопросы экзаменатора. ИИ проверяет ваш текст и играет экзаменатора." },
  { id: "sp2", grp: "Sprechen", t: "Sprechen Teil 2", ru: "Smalltalk (3 мин)", nums: "T2", list: () => DB.SP2, label: (it) => `${it.n}. ${it.title}`,
    task: "Разговор с коллегой большими репликами: мнение коллеги, ваше мнение, возражение и вывод. Прочитайте и прослушайте образец, затем потренируйтесь с собеседником." },
  { id: "sp3", grp: "Sprechen", t: "Sprechen Teil 3", ru: "Вместе найти решение (4 мин)", nums: "T3", list: () => DB.SP3, label: (it) => `${it.n}. ${it.text.slice(0, 40)}…`,
    task: "Вы с партнёром обсуждаете проблему на работе и вместе ищете решение. Посмотрите образец диалога, затем поговорите с ИИ." },
];
const SEC = Object.fromEntries(SECS.map(s => [s.id, s]));

/* Lesen 1 / Lesen 3: matching */
function rMatch(it, mode, ctx, kind) {
  const isL1 = kind === "l1";
  const letters = isL1 ? it.ads.map(a => a.l) : [...it.posts.map(p => p.l), "x"];
  const people = it.persons;
  const items = people.map(p => ({ key: String(p.n), n: p.n, kind: "match", text: isL1 ? p.text : p.text, textEl: isL1 ? null : h("span", null, h("b", { style: "font-family:var(--f-ui)" }, p.name + ": "), p.text), letters, ans: p.ans }));
  const side = isL1 ? it.ads.map(a => h("div", { class: "ad", id: `ad-${it.id}-${a.l}` }, h("span", { class: "lt" }, a.l + ")"), h("b", null, a.title), " ", a.text))
    : it.posts.map(a => h("div", { class: "ad", id: `ad-${it.id}-${a.l}` }, h("span", { class: "lt" }, a.l + ")"), h("b", null, a.name), h("div", null, a.text)));
  const context = () => (isL1 ? "Тексты:\n" + it.ads.map(a => `${a.l}) ${a.title} ${a.text}`).join("\n") + "\nЛюди:\n" + people.map(p => `${p.n}. ${p.text}`).join("\n")
    : "Ответы на форуме:\n" + it.posts.map(a => `${a.l}) ${a.name}: ${a.text}`).join("\n") + "\nСообщения:\n" + people.map(p => `${p.n}. ${p.name}: ${p.text}`).join("\n") + "\n(X = подходящего ответа нет)");
  const qz = quiz({ vid: it.id, sec: kind, mode, items, per: 3, label: SEC[kind].t, context, ...ctx,
    onReveal: (q, ok) => { const ad = document.getElementById(`ad-${it.id}-${q.ans}`); if (ad && (mode === "learn")) ad.classList.add("hl"); } });
  return h("div", { class: "two" },
    h("div", { class: "stack" }, h("div", { class: "qs" }, items.map(q => qz.el(q.key))), qz.footer),
    h("div", { class: "ads sticky" }, h("div", { class: "eyebrow" }, isL1 ? "Тексты a–h" : "Ответы a–f"), side));
}

function rL2(it, mode, ctx) {
  const items = qItems(it.qs);
  const context = () => `${it.title}\n${it.heading || ""}\n${it.paras.join("\n")}`;
  const qz = quiz({ vid: it.id, sec: "l2", mode, items, per: 3, label: "Lesen Teil 2", context, ...ctx });
  return h("div", { class: "two" }, docEl(it.title, it.heading, it.paras), h("div", { class: "stack sticky" }, h("div", { class: "qs" }, items.map(q => qz.el(q.key))), qz.footer));
}
function rL4(it, mode, ctx) {
  const items = qItems(it.qs);
  const context = () => it.paras.join("\n");
  const qz = quiz({ vid: it.id, sec: "l4", mode, items, per: 3, label: "Lesen Teil 4 (Protokoll)", context, ...ctx });
  return h("div", { class: "two" }, docEl("Protokoll", it.topic ? "Thema: " + it.topic : null, it.paras), h("div", { class: "stack sticky" }, h("div", { class: "qs" }, items.map(q => qz.el(q.key))), qz.footer));
}

function rBeschwerde(it, mode, ctx, onlyPart) {
  const mails = h("div", { class: "stack" }, mailEl("Записка от руководителя", it.chef), mailEl("Письмо клиента", it.mail));
  const parts = [];
  if (it.qs.length && onlyPart !== "write") {
    const items = qItems(it.qs);
    const context = () => "Записка шефа:\n" + it.chef.join("\n") + "\n\nПисьмо клиента:\n" + it.mail.join("\n");
    const qz = quiz({ vid: it.id, sec: "b", mode, items, per: 3, label: "Lesen und Schreiben, Beschwerde, Aufgaben 19–20", context, ...ctx });
    parts.push(h("div", { class: "two" }, mails, h("div", { class: "stack sticky" }, h("div", { class: "eyebrow" }, "Aufgaben 19–20"), h("div", { class: "qs" }, items.map(q => qz.el(q.key))), qz.footer)));
  } else parts.push(mails);
  if (onlyPart !== "quiz") {
    parts.push(writeTask({
      id: "w-" + it.id, kind: "beschwerde", title: "Aufgabe 21 · Antwort an " + (it.mail[it.mail.length - 1] || "den Kunden"), minutes: 20, target: [100, 180],
      taskEl: h("div", { class: "stack" }, h("p", { style: "margin:0" }, "Вы — сотрудник(ца), которому адресована записка. Напишите ответ клиенту и выполните ", h("b", null, "все поручения руководителя"), ". Ничего лишнего: если шеф не просил скидку, не предлагайте её."),
        h("p", { class: "small muted", style: "margin:0" }, "Структура: обращение → благодарность и извинение → причина → решение по каждому пункту шефа → заключение → Mit freundlichen Grüßen + имя.")),
      context: "Notiz der Chefin / des Chefs:\n" + it.chef.join("\n") + "\n\nE-Mail des Kunden:\n" + it.mail.join("\n"),
      models: it.models.map(m => m.join("\n")), modelNote: null, onDone: ctx.onWriteDone, onSkip: ctx.onSkip, onLeave: ctx.onLeave,
    }));
  }
  return h("div", { class: "stack" }, parts);
}

function gapText(text, qz) {
  const out = h("div", { class: "doc gaptext" });
  text.split(/(\{\{\d+\}\})/).forEach(part => { const m = part.match(/^\{\{(\d+)\}\}$/); out.append(m ? qz.el(m[1]) : part); });
  return out;
}
function rS1(it, mode, ctx) {
  const items = it.ans.map((a, i) => ({ key: String(46 + i), n: 46 + i, kind: "gap", opts: it.opts, ans: a, text: "Lücke " + (46 + i) }));
  const context = () => "Текст с пропусками:\n" + it.text + "\nСлова: " + it.opts.map(o => `${o[0]}) ${o[1]}`).join(", ");
  const qz = quiz({ vid: it.id, sec: "s1", mode, items, per: 0.5, label: "Sprachbausteine Teil 1", context, ...ctx });
  return h("div", { class: "stack" },
    h("div", { class: "card stack" }, h("div", { class: "eyebrow" }, "Слова"), h("div", { class: "bank" }, it.opts.map(o => h("span", null, h("b", null, o[0]), o[1])))),
    it.subject ? h("div", { class: "eyebrow" }, "Betreff: " + it.subject) : null,
    gapText(it.text, qz), qz.footer);
}
function rS2(it, mode, ctx) {
  const items = it.ans.map((a, i) => ({ key: String(52 + i), n: 52 + i, kind: "gap", opts: it.opts[i].map((o, j) => [LET[j], o]), ans: a, text: "Lücke " + (52 + i) }));
  const context = () => "Текст с пропусками:\n" + it.text + "\n" + it.opts.map((o, i) => `${52 + i}: a) ${o[0]} b) ${o[1]} c) ${o[2]}`).join("\n");
  const qz = quiz({ vid: it.id, sec: "s2", mode, items, per: 0.5, label: "Sprachbausteine Teil 2", context, ...ctx });
  return h("div", { class: "stack" }, it.subject ? h("div", { class: "eyebrow" }, "Betreff: " + it.subject) : null, gapText(it.text, qz), qz.footer);
}

/* Hören */
function audioBlock(title, segs, mode, extra) {
  const tr = transcript(segs, mode === "learn");
  const pl = makePlayer(segs, { title, once: mode === "exam", onLine: (i) => tr.highlight(i) });
  return h("div", { class: "block" }, pl, mode === "exam" ? null : h("div", { class: "row" }, tr.btn, tr.trBtn), tr.box, extra || null);
}
const segText = (segs) => segs.map(s => (s.who ? s.who + ": " : "") + s.t).join("\n");
function rH1(it, mode, ctx) {
  const items = qItems(it.qs);
  const byN = Object.fromEntries(items.map(q => [q.n, q]));
  const context = (q) => { const d = it.dialogs.find(d => d.qs.includes(q.n)); return "Транскрипт:\n" + segText(d.segs); };
  const qz = quiz({ vid: it.id, sec: "h1", mode, items, per: 3, label: "Hören Teil 1", context, ...ctx });
  return h("div", { class: "stack" }, it.dialogs.map((d, i) => h("div", { class: "block card" }, h("div", { class: "eyebrow" }, `Gespräch ${i + 1} · Aufgaben ${d.qs.join(" und ")}`),
    audioBlock(`Nummer ${d.qs.join(" und ")}`, d.segs, mode), h("div", { class: "qs" }, d.qs.map(n => qz.el(String(n)))))), qz.footer);
}
function rH2(it, mode, ctx) {
  const letters = it.opts.map((_, i) => LET[i]);
  const items = it.ans.map((a, i) => ({ key: String(28 + i), n: 28 + i, kind: "match", text: "Gespräch " + (28 + i), letters, ans: a }));
  const context = (q) => "Высказывания:\n" + it.opts.map((o, i) => `${LET[i]}) ${o}`).join("\n") + "\nТранскрипт разговора " + q.n + ":\n" + segText(it.dialogs[q.n - 28].segs);
  const qz = quiz({ vid: it.id, sec: "h2", mode, items, per: 3, label: "Hören Teil 2", context, ...ctx });
  return h("div", { class: "two" },
    h("div", { class: "stack" }, it.dialogs.map((d, i) => h("div", { class: "block card" }, audioBlock(`Nummer ${28 + i}`, d.segs, mode), qz.el(String(28 + i)))), qz.footer),
    h("div", { class: "ads sticky" }, h("div", { class: "eyebrow" }, "Высказывания a–" + LET[it.opts.length - 1]), it.opts.map((o, i) => h("div", { class: "ad" }, h("span", { class: "lt" }, LET[i] + ")"), o))));
}
function rH3(it, mode, ctx) {
  const items = qItems(it.qs);
  const context = () => "Транскрипт:\n" + segText(it.segs);
  const qz = quiz({ vid: it.id, sec: "h3", mode, items, per: 3, label: "Hören Teil 3", context, ...ctx });
  return h("div", { class: "stack" }, audioBlock("Nummer 32–35" + (it.topic ? " · " + it.topic : ""), it.segs, mode), h("div", { class: "qs" }, items.map(q => qz.el(q.key))), qz.footer);
}
function rH4(it, mode, ctx) {
  const items = it.msgs.map(m => ({ key: String(m.n), n: m.n, kind: "mc", text: m.q.text, opts: m.q.opts, ans: m.q.ans }));
  const context = (q) => "Сообщение на автоответчике:\n" + it.msgs.find(m => m.n === q.n).text;
  const qz = quiz({ vid: it.id, sec: "h4", mode, items, per: 3, label: "Hören Teil 4", context, ...ctx });
  return h("div", { class: "stack" }, it.msgs.map(m => h("div", { class: "block card" }, audioBlock(`Nummer ${m.n}`, [{ who: "Anrufer" + (m.g === "f" ? "in" : ""), t: m.text, g: m.g }], mode),
    qz.el(String(m.n)))), qz.footer);
}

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
  // Sprechen: a microphone fills the field, and a free rule-based check works without the AI
  const dict = t.speak ? dictation(ta) : null;
  const freeBtn = t.speak ? h("button", { class: "btn", onclick: () => {
    dict.stop();
    const text = ta.value.trim();
    if (words(text) < 15) { fb.replaceChildren(h("div", { class: "note" }, "Скажите хотя бы 15 слов, тогда проверка будет полезной.")); return; }
    fb.replaceChildren(spReport(spCheck(text, { points: t.points, rede: REDEMITTEL[t.kind], model: t.modelText, target: t.target, seconds: dict.seconds(), conn: t.conn })));
    fb.scrollIntoView({ behavior: "smooth", block: "start" });
  } }, "Проверить бесплатно") : null;
  // letters: a rule check in the browser, without AI; in the mock exam its estimate counts as the points
  const letter = !t.speak && (t.kind === "beschwerde" || t.kind === "forum");
  const lt = h("div", { class: "stack" });
  const chars = h("span", { class: "small mono muted" });
  const charN = h("span");
  chars.append(charN, " ", h("span", null, "знаков"));
  const updChars = () => { charN.textContent = String(ta.value.length); };
  ta.addEventListener("input", updChars); updChars();
  let aiScored = false;
  const runLetter = () => ltCheck(ta.value.trim(), { kind: t.kind, id: t.id.slice(2), target: t.target, topic: t.topic, known: t.context, rede: REDEMITTEL[t.kind].flatMap(g => g.items) });
  const grade = (d) => { if (!aiScored && t.onDone) t.onDone(d.total, d.max, { letter: d }); };
  const ltBtn = letter ? h("button", { class: "btn primary", onclick: () => {
    if (words(ta.value) < 15) { lt.replaceChildren(h("div", { class: "note" }, "Напишите хотя бы 15 слов, тогда проверка будет полезной.")); return; }
    const d = runLetter();
    lt.replaceChildren(ltReport(d)); grade(d);
    lt.scrollIntoView({ behavior: "smooth", block: "start" });
  } }, "Проверить письмо без ИИ") : null;
  // leaving the exam step checks the letter by itself, but only one written now: an untouched older draft earns nothing
  const draftBefore = ta.value;
  if (letter && t.onLeave) t.onLeave(() => { if (ta.value !== draftBefore && words(ta.value) >= 15) grade(runLetter()); });
  const prev = store.get("feedback", {})[t.id];
  if (prev && prev.data) fb.append(renderFeedback(prev.data, prev.text, t.kind));
  let ctl = null;
  const stopBtn = h("button", { class: "btn", hidden: true, onclick: () => ctl && ctl.abort() }, "Остановить");
  const checkBtn = aiButton("Проверить с ИИ", async () => {
    if (dict) dict.stop();
    const text = ta.value.trim();
    if (t.speak && words(text) < 25) { fb.replaceChildren(h("div", { class: "note" }, "Скажите хотя бы 25 слов, тогда проверка ИИ будет полезной.")); return; }
    if (!t.speak && words(text) < 40) { fb.replaceChildren(h("div", { class: "note" }, "Напишите хотя бы 40 слов, тогда проверка будет полезной.")); return; }
    checkBtn.disabled = true; stopBtn.hidden = false; ctl = new AbortController();
    fb.replaceChildren(thinking(t.speak ? "ИИ проверяет ответ по критериям экзамена… обычно 30–90 секунд" : "ИИ проверяет письмо по критериям экзамена… обычно 30–90 секунд"));
    try {
      const d = await askJSON(feedbackPrompt(t, text), { signal: ctl.signal });
      if (!d || !d.inhalt || !d.sprache) throw { code: "invalid_json" };
      const f = store.get("feedback", {}); f[t.id] = { data: d, text }; store.set("feedback", f);
      const mx = WMAX[t.kind], pts = Math.min(+d.inhalt.punkte || 0, mx.inhalt) + Math.min(+d.sprache.punkte || 0, mx.sprache);
      saveRes(t.id, pts, mx.inhalt + mx.sprache);
      fb.replaceChildren(renderFeedback(d, text, t.kind));
      aiScored = true;
      t.onDone && t.onDone(pts, mx.inhalt + mx.sprache);
    } catch (e) { fb.replaceChildren(h("div", { class: "note" }, errText(e))); }
    checkBtn.disabled = false; stopBtn.hidden = true;
  });
  const models = h("div", { class: "stack", hidden: true }, t.modelNote ? h("p", { class: "small muted", style: "margin:0" }, t.modelNote) : null, (t.models || []).map(m => h("div", { class: "letterview" }, m)));
  const modelBtn = t.models && t.models.length ? h("button", { class: "btn" }, "Показать образец") : null;
  if (modelBtn) modelBtn.onclick = () => { models.hidden = !models.hidden; modelBtn.textContent = models.hidden ? "Показать образец" : "Скрыть образец"; };
  const genBox = h("div", { class: "letterview", hidden: true });
  const genBtn = t.gen ? aiButton("Пример от ИИ", async () => {
    genBox.hidden = false; genBox.replaceChildren(thinking("ИИ пишет пример…")); genBtn.disabled = true;
    try { await askText(t.gen, { cache: false, onText: ({ text }) => { genBox.textContent = text; } }); } catch (e) { genBox.textContent = e.text || errText(e); }
    genBtn.disabled = false;
  }, "") : null;
  const skip = t.onSkip ? h("button", { class: "btn ghost", onclick: t.onSkip }, "Пропустить письмо") : null;
  return h("div", { class: "stack" },
    h("div", { class: "card stack" }, h("div", { class: "spread" }, h("h2", null, t.title), h("div", { class: "row" }, tb, tl)), t.taskEl),
    h("div", { class: "two" },
      h("div", { class: "stack" }, dict ? dict.el : null, writeSheet(t, ta), h("div", { class: "spread" }, h("div", { class: "row" }, counter, chars), h("div", { class: "row" }, freeBtn, ltBtn, checkBtn, stopBtn, modelBtn, genBtn, skip)),
        letter ? h("p", { class: "small muted", style: "margin:0" }, "Проверка без ИИ работает у всех: структура, поручения, орфография, грамматика и пунктуация. ИИ дополнительно оценивает смысл и переписывает текст.") : null,
        t.speak ? h("p", { class: "small muted", style: "margin:0" }, "Бесплатная проверка работает у всех и без ИИ. Проверка ИИ (грамматика, уровень B2, исправленный вариант) входит в тариф «Тренажёр + ИИ», 10 € в месяц.") : null,
        noAiNote(t.speak ? "Проверка ответа через ИИ недоступна в этом просмотре. Используйте бесплатную проверку и сравните ответ с образцом." : "Проверка письма через ИИ недоступна в этом просмотре. Используйте проверку без ИИ и сравните текст с образцом."), models, genBox),
      h("div", { class: "card sticky" }, rm)),
    lt, fb);
}
function feedbackPrompt(t, text) {
  const mx = WMAX[t.kind];
  const task = t.kind === "praesentation" ? (t.speak ? PRAES_TASK_SPOKEN + "\n\n" + t.context : PRAES_TASK) : t.kind === "smalltalk" ? SMALLTALK_TASK + "\n\n" + t.context : t.kind === "loesung" ? LOESUNG_TASK + "\n\n" + t.context : t.kind === "beschwerde"
    ? `Aufgabe 21 (DTB B2 Beruf): Antwort auf eine Kundenbeschwerde im Auftrag der Vorgesetzten. Bewertet wird vor allem, ob ALLE Aufträge aus der Notiz der Vorgesetzten umgesetzt sind, ob nichts Unpassendes versprochen wird (z. B. kein Rabatt, wenn er nicht erwähnt ist), ob das Register formell und höflich ist und ob die Textsorte stimmt (Anrede, Bezug, Entschuldigung, Erklärung, Lösung, Schluss, Gruß).\n\n${t.context}`
    : `Aufgabe 58 (DTB B2 Beruf): Forumsbeitrag im Intranet zu folgender Situation. Erwartet werden: kurze Einleitung zum Thema, Vorteile, Nachteile, eigene begründete Meinung, passender Schluss; einheitliches Register (du/ihr oder Sie, nicht gemischt); ca. 150 Wörter.\n\n${t.context}`;
  return `Du bist ein erfahrener, strenger, aber ermutigender Prüfer für telc Deutsch B2 Beruf (DTB). Bewerte den Text eines Lernenden.

${task}${t.speak ? "\n\n" + SPOKEN_NOTE : ""}

Text des Lernenden:
"""
${text}
"""

Vergib Punkte:
- inhalt (Aufgabenerfüllung, alle Punkte behandelt): 0 bis ${mx.inhalt}
- sprache (Kommunikative Gestaltung, Wortschatz, Grammatik, Rechtschreibung): 0 bis ${mx.sprache}

Antworte NUR mit JSON in genau diesem Format:
{"inhalt":{"punkte":0,"kommentar":"..."},"sprache":{"punkte":0,"kommentar":"..."},
"leitpunkte":[{"punkt":"...","status":"ja","kommentar":"..."}],
"fehler":[{"original":"...","korrektur":"...","erklaerung":"...","typ":"Grammatik"}],
"niveau":{"stufe":"B1","kommentar":"..."},
"satzbau":[{"original":"...","besser":"...","warum":"..."}],
"verbesserter_text":"...","fazit":"...","tipps":["..."]}

Regeln:
- Alle Kommentare, Erklärungen, das Fazit und die Tipps auf ${aiLang() === "de" ? "Deutsch (einfach und klar, ohne Übersetzungen in andere Sprachen)" : LANG_NAME[aiLang()] + " (Sprache der Benutzeroberfläche)"}.
- "leitpunkte": ${t.kind === "beschwerde" ? "jeder einzelne Auftrag aus der Notiz der Vorgesetzten als eigener Punkt (auf Deutsch kurz benannt)" : t.kind === "smalltalk" ? "jeder Aspekt des Themas, Gegenfragen an den Partner, eigene Erfahrungen" : t.kind === "loesung" ? "jeder Stichpunkt der Aufgabe als eigener Punkt, dann Einigung / gemeinsame Lösung" : t.kind === "praesentation" ? "Einleitung mit Gliederung, jeder Stichpunkt des Themas, eigene Meinung, Schluss" : "Einleitung, Vorteile, Nachteile, eigene Meinung, Schluss"}; "status" ist "ja", "teilweise" oder "nein".
- "original" muss wörtlich und exakt im Text des Lernenden vorkommen (1–6 Wörter), "korrektur" ist die korrigierte Form desselben Ausschnitts.
- "typ" ist eines von: Grammatik, Wortschatz, Rechtschreibung, Zeichensetzung, Stil.
- Alle echten Fehler auflisten (höchstens 30), keine Geschmacksfragen.
- "niveau": ehrliche Einschätzung, auf welchem GER-Niveau der Text insgesamt geschrieben ist (A2, B1, B2 oder C1) und warum: Satzbau (Nebensätze, Konnektoren, Satzvielfalt), Wortschatz, Register, Textaufbau. Kommentar ${aufLang()}.
- "satzbau": 3–6 Sätze aus dem Text, die grammatisch richtig, aber zu einfach für B2 sind (nur Hauptsätze, Wiederholungen, einfache Wörter). "original" wörtlich aus dem Text, "besser" eine elegantere B2-Formulierung (z. B. Nebensatz, Passiv, Nominalisierung, Konnektor), "warum" kurz ${aufLang()}.
- "verbesserter_text": vollständige korrigierte Fassung auf B2-Niveau, nah am Original, mit Absätzen (\\n).
- 3–5 konkrete Tipps mit deutschen Beispielformulierungen.`;
}
function renderFeedback(d, text, kind) {
  const mx = WMAX[kind];
  const pi = Math.min(+d.inhalt.punkte || 0, mx.inhalt), ps = Math.min(+d.sprache.punkte || 0, mx.sprache);
  const total = pi + ps, max = mx.inhalt + mx.sprache, pct = total / max;
  const errs = (d.fehler || []).filter(e => e && e.original);
  const view = h("div", { class: "letterview" });
  const used = [], spans = [], rows = [];
  errs.forEach((e, i) => { let from = 0, at; while ((at = text.indexOf(e.original, from)) >= 0) { if (!used.some(u => at < u[1] && at + e.original.length > u[0])) { used.push([at, at + e.original.length, i]); break; } from = at + 1; } });
  used.sort((a, b) => a[0] - b[0]);
  let p = 0;
  used.forEach(([s, e2, i]) => { view.append(text.slice(p, s)); const m = h("mark", { title: errs[i].korrektur, onclick: () => rows[i] && rows[i].scrollIntoView({ behavior: "smooth", block: "center" }) }, text.slice(s, e2)); spans[i] = m; view.append(m); p = e2; });
  view.append(text.slice(p));
  const st = { ja: "ok", teilweise: "warn", nein: "bad" }, stRu = { ja: "выполнено", teilweise: "частично", nein: "нет" };
  const corrected = h("div", { class: "letterview", hidden: true }, d.verbesserter_text || "");
  const cbtn = h("button", { class: "btn" }, "Показать исправленный текст");
  cbtn.onclick = () => { corrected.hidden = !corrected.hidden; cbtn.textContent = corrected.hidden ? "Показать исправленный текст" : "Скрыть исправленный текст"; };
  return h("div", { class: "card stack" },
    h("div", { class: "spread" }, h("h2", null, "Оценка ИИ"), h("span", { class: "ai" }, "ориентировочно")),
    h("div", { class: "result" }, h("span", { class: "big" }, `${total}/${max}`), h("span", { class: "chip " + (pct >= .6 ? "ok" : pct >= .4 ? "warn" : "bad") }, pct >= .6 ? "на уровне сдачи" : "пока ниже 60%"), d.fazit ? h("span", { style: "flex:1;min-width:220px" }, d.fazit) : null),
    h("div", { class: "crit" },
      h("div", null, h("span", { class: "small muted" }, "Содержание (все пункты)"), h("b", { class: "mono" }, `${pi} / ${mx.inhalt}`), h("span", { class: "small" }, d.inhalt.kommentar)),
      h("div", null, h("span", { class: "small muted" }, "Язык и оформление"), h("b", { class: "mono" }, `${ps} / ${mx.sprache}`), h("span", { class: "small" }, d.sprache.kommentar))),
    d.leitpunkte && d.leitpunkte.length ? h("div", { class: "stack" }, h("div", { class: "eyebrow" }, kind === "beschwerde" ? "Поручения шефа" : "Структура"), h("div", { class: "errlist" }, d.leitpunkte.map(l => h("div", { class: "err" }, h("div", { class: "row" }, h("span", { class: "chip " + (st[l.status] || "") }, stRu[l.status] || l.status), h("b", null, l.punkt)), h("span", { class: "small" }, l.kommentar))))) : null,
    d.niveau && d.niveau.stufe ? h("div", { class: "row", style: "align-items:flex-start" }, h("span", { class: "chip " + (/B2|C1/.test(d.niveau.stufe) ? "ok" : "warn") }, "Уровень текста: " + d.niveau.stufe), h("span", { class: "small", style: "flex:1;min-width:200px" }, d.niveau.kommentar || "")) : null,
    h("div", { class: "stack" }, h("div", { class: "eyebrow" }, `Ваш текст · ошибок: ${errs.length}`), view),
    errs.length ? h("div", { class: "errlist" }, errs.map((e, i) => (rows[i] = h("div", { class: "err", onmouseenter: () => spans[i] && spans[i].classList.add("on"), onmouseleave: () => spans[i] && spans[i].classList.remove("on") },
      h("div", { class: "row" }, h("span", { class: "chip" }, e.typ || "Fehler"), h("span", null, h("s", null, e.original), "  →  ", h("ins", null, e.korrektur))), h("span", { class: "small muted" }, e.erklaerung))))) : null,
    d.satzbau && d.satzbau.length ? h("div", { class: "stack" }, h("div", { class: "eyebrow" }, "Как сказать на уровне B2"), h("div", { class: "errlist" }, d.satzbau.map(s => h("div", { class: "err" }, h("span", null, h("s", null, s.original), "  →  ", h("ins", null, s.besser)), h("span", { class: "small muted" }, s.warum))))) : null,
    d.tipps && d.tipps.length ? h("div", null, h("div", { class: "eyebrow" }, "Советы"), h("ul", { style: "margin:6px 0 0;padding-left:20px" }, d.tipps.map(x => h("li", null, x)))) : null,
    h("div", { class: "row" }, cbtn), corrected);
}

function rForum(it, mode, ctx) {
  return writeTask({ id: "w-F" + it.n, kind: "forum", title: "Aufgabe 58 · " + it.title, minutes: 30, target: [130, 190],
    taskEl: h("div", { class: "stack" }, h("p", { class: "doc", style: "margin:0;padding:14px 16px" }, it.desc || it.title),
      h("p", { class: "small muted", style: "margin:0" }, "Напишите сообщение коллегам на форуме: что планируется, плюсы, минусы, ваше мнение с обоснованием. Выберите один стиль: ihr/euch или Sie, и не смешивайте их.")),
    context: `Thema: ${it.title}\nSituation: ${it.desc || it.title}`,
    topic: it.title + " " + (it.desc || ""), onLeave: ctx.onLeave,
    gen: `Schreibe einen Musterbeitrag (ca. 150 Wörter, Niveau B2) für ein firmeninternes Forum zum Thema "${it.title}": ${it.desc || ""}\nAufbau: Anrede (Liebe Kolleginnen und Kollegen,), Einleitung, Vorteile, Nachteile, eigene Meinung mit Begründung, Schluss, Gruß. Einheitlich ihr/euch. Nur der Text, ohne Überschrift, ohne Markdown. ${glossaryDe("5 nützliche Wendungen")}`,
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
const PRAES_TASK = `Sprechen Teil 1 (DTB B2 Beruf): Präsentation zu einem Thema, ca. 2 Minuten (etwa 180–250 Wörter), danach 2 Minuten Fragen. Der Text wurde hier schriftlich vorbereitet. Erwartet werden: Einleitung mit Gliederung, Hauptteil mit allen Stichpunkten und konkreten Beispielen, eigene Meinung, Schluss (Zusammenfassung und Dank), einheitlicher, gut sprechbarer Stil (keine zu langen Schachtelsätze). Bewertet werden Inhalt und Sprache.`;
const PRAES_TASK_SPOKEN = `Sprechen Teil 1A (DTB B2 Beruf): Präsentation zu einem Thema, ca. 2 Minuten frei gesprochen (etwa 180–250 Wörter). Erwartet werden: Einleitung mit Gliederung, Hauptteil mit allen Stichpunkten und konkreten Beispielen, eigene Meinung und Erfahrung, Schluss (Zusammenfassung und Dank). Bewertet werden Inhalt und Sprache.`;
const SMALLTALK_TASK = `Sprechen Teil 2 (DTB B2 Beruf): Smalltalk mit einer Kollegin oder einem Kollegen, ca. 3 Minuten, lockerer Ton (meist du, bei Sie-Fragen Sie). Die Kollegin eröffnet das Gespräch mit einer Frage und ihrer Meinung. Der Lernende spricht hier seinen eigenen Teil als längere, zusammenhängende Beiträge: eigene Meinung mit Begründung und Beispiel aus der Erfahrung, dann auf einen Einwand eingehen und zu einem Fazit oder Vorschlag kommen.`;
const LOESUNG_TASK = `Sprechen Teil 3 (DTB B2 Beruf): gemeinsam mit einer Kollegin eine Lösung für ein Problem am Arbeitsplatz finden, ca. 4 Minuten, du-Form. Der Lernende spricht hier seinen eigenen Teil: zu jedem Stichpunkt einen konkreten Vorschlag mit Begründung, Reaktion auf mögliche Einwände (zustimmen, nachfragen, höflich widersprechen), kurzfristige und langfristige Maßnahmen, am Ende ein Vorschlag zur Einigung.`;
const SPOKEN_NOTE = `Wichtig: Der Text wurde frei gesprochen und vom Browser automatisch in Text umgewandelt (Spracherkennung). Ignoriere fehlende oder falsche Zeichensetzung, Groß- und Kleinschreibung und offensichtliche Erkennungsfehler (ähnlich klingende Wörter) und liste sie nicht als Fehler auf (keine Fehler vom Typ Rechtschreibung oder Zeichensetzung). Bewerte die gesprochene Sprache: Aufgabenerfüllung, Grammatik, Wortschatz, Satzbau, Redemittel, Kohärenz. "verbesserter_text" ist eine korrigierte, gut sprechbare Fassung auf B2-Niveau mit Satzzeichen.`;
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

// generic practice chat: ИИ plays the partner / examiner, then rates the learner's contributions
function chatPartner(cfg) {
  const turns = [];
  const chat = h("div", { class: "chat" });
  const box = h("textarea", { class: "in", id: "sp-in-" + cfg.id, rows: 3, lang: "de", placeholder: "Sagen oder schreiben Sie Ihre Antwort auf Deutsch…" });
  const mic = dictation(box, { compact: true });
  const fb = h("div", { class: "stack" });
  const autoSpeak = h("input", { type: "checkbox", id: "sp-voice-" + cfg.id, checked: store.get("spVoice", true) });
  autoSpeak.onchange = () => store.set("spVoice", autoSpeak.checked);
  let ctl = null, first = null;
  const bubble = (who, text) => { const m = h("div", { class: "msg " + (who === "me" ? "me" : "cl") }, h("span", { class: "who" }, who === "me" ? "Вы" : cfg.partnerName), h("span", null, text)); chat.append(m); return m.lastChild; };
  const say = (t) => { if (autoSpeak.checked) speakText(t, "f"); };
  async function partner() {
    const b = bubble("cl", ""); b.replaceChildren(thinking("…"));
    sendBtn.disabled = true; ctl = new AbortController();
    try {
      const { text } = await askText([{ role: "user", content: first }, ...turns], { cache: false, signal: ctl.signal, modelTier: "quick", onText: ({ text }) => { b.textContent = text; } });
      turns.push({ role: "assistant", content: text }); say(text);
    } catch (e) { b.textContent = e.text || errText(e); }
    sendBtn.disabled = false;
  }
  const startBtn = aiButton(cfg.startLabel, () => { first = cfg.rules() + "\n" + cfg.start; startBtn.hidden = true; partner(); });
  const sendBtn = h("button", { class: "btn primary", onclick: () => { mic.stop(); const v = box.value.trim(); if (!v || !first) return; bubble("me", v); turns.push({ role: "user", content: v }); box.value = ""; partner(); } }, "Отправить");
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) sendBtn.click(); });
  const rateBtn = aiButton("Оценить мой разговор", async () => {
    const mine = turns.filter(t => t.role === "user").map(t => t.content);
    if (mine.length < 2) { fb.replaceChildren(h("div", { class: "note" }, "Сначала ответьте хотя бы 2–3 раза.")); return; }
    fb.replaceChildren(thinking("ИИ оценивает разговор…")); rateBtn.disabled = true;
    try {
      const d = await askJSON(`${cfg.rateIntro}\nGesprächsverlauf (A = ich, der Lernende; B = Gesprächspartner/in):\n${turns.map(t => (t.role === "user" ? "A: " : "B: ") + t.content).join("\n")}\n\nBewerte nur die Beiträge von A. Antworte NUR mit JSON: {"punkte":0,"max":${cfg.max},"fazit":"...","niveau":{"stufe":"B1","kommentar":"..."},"staerken":["..."],"fehler":[{"original":"...","korrektur":"...","erklaerung":"..."}],"satzbau":[{"original":"...","besser":"...","warum":"..."}],"redemittel":["..."]}\nRegeln: Kommentare, Fazit, Erklärungen und Stärken ${aufLang()}. "original" wörtlich aus A. "niveau" = geschätztes GER-Niveau von A (A2, B1, B2, C1). "satzbau" = 2–4 richtige, aber zu einfache Sätze von A mit besserer B2-Formulierung. "redemittel" = 3–5 nützliche deutsche Wendungen für dieses Thema.`);
      fb.replaceChildren(h("div", { class: "card stack" }, h("div", { class: "result" }, h("span", { class: "big" }, `${d.punkte}/${d.max || cfg.max}`), h("span", { style: "flex:1;min-width:200px" }, d.fazit || "")),
        d.niveau && d.niveau.stufe ? h("div", { class: "row", style: "align-items:flex-start" }, h("span", { class: "chip " + (/B2|C1/.test(d.niveau.stufe) ? "ok" : "warn") }, "Уровень: " + d.niveau.stufe), h("span", { class: "small", style: "flex:1;min-width:200px" }, d.niveau.kommentar || "")) : null,
        d.staerken && d.staerken.length ? h("div", null, h("div", { class: "eyebrow" }, "Хорошо получилось"), h("ul", null, d.staerken.map(s => h("li", null, s)))) : null,
        d.fehler && d.fehler.length ? h("div", { class: "errlist" }, d.fehler.map(e => h("div", { class: "err" }, h("span", null, h("s", null, e.original), "  →  ", h("ins", null, e.korrektur)), h("span", { class: "small muted" }, e.erklaerung)))) : null,
        d.satzbau && d.satzbau.length ? h("div", { class: "stack" }, h("div", { class: "eyebrow" }, "Как сказать на уровне B2"), h("div", { class: "errlist" }, d.satzbau.map(s => h("div", { class: "err" }, h("span", null, h("s", null, s.original), "  →  ", h("ins", null, s.besser)), h("span", { class: "small muted" }, s.warum))))) : null,
        d.redemittel && d.redemittel.length ? h("div", null, h("div", { class: "eyebrow" }, "Полезные фразы"), h("ul", null, d.redemittel.map(s => h("li", null, s)))) : null));
      saveRes(cfg.id, +d.punkte || 0, +d.max || cfg.max);
    } catch (e) { fb.replaceChildren(h("div", { class: "note" }, errText(e))); }
    rateBtn.disabled = false;
  }, "");
  const el = h("div", { class: "card stack" }, h("div", { class: "spread" }, h("h3", null, cfg.title), h("label", { class: "row small", for: "sp-voice-" + cfg.id }, autoSpeak, "озвучивать ответы")),
    noAiNote("Разговор с ИИ здесь недоступен. Потренируйтесь вслух по пунктам и Redemittel и сравните с образцом."),
    startBtn, chat, h("div", { class: "stack", "data-ai": "", hidden: !SAMPLE }, mic.el, box, h("div", { class: "row" }, sendBtn, rateBtn, h("span", { class: "small muted" }, "Ctrl+Enter — отправить"))), fb);
  return el;
}
const RULES_COMMON = "Antworte immer nur auf Deutsch, in 2–4 kurzen Sätzen, natürlich gesprochen auf B2-Niveau. Keine Korrekturen, keine Erklärungen, keine Aufzählungen, nur das Gespräch.";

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
  // first the learner speaks their own part (free check or AI check), then can train the dialogue with the AI partner
  const speak = writeTask({
    id: "w-" + it.id, kind: "loesung", speak: true, title: "Teil 3 · " + T("Ситуация") + " " + it.n, minutes: 4, target: [100, 220], conn: 4,
    taskEl: h("div", { class: "stack" }, h("p", { class: "qt", style: "margin:0" }, it.text), h("div", { class: "eyebrow" }, T("Эти пункты помогут вам")), h("ul", { style: "margin:0;padding-left:20px" }, it.points.map(p => h("li", null, p))),
      h("p", { class: "small muted", style: "margin:0" }, "Скажите свою часть разговора: предложение по каждому пункту, причину, ответ на возможное возражение и в конце предложение договориться. Ниже можно потренировать диалог с ИИ-партнёром."),
      h("div", { class: "row" }, m.btn)),
    context: `Situation: ${it.text}\nStichpunkte: ${it.points.join("; ")}`,
    points: it.points, modelText: spModel(it.model, "A"),
  });
  const chat = chatPartner({
    id: it.id, title: "Разговор с партнёром (ИИ)", partnerName: "Партнёр (ИИ)", startLabel: "Начать разговор", max: 10,
    rules: () => `Wir üben die mündliche Prüfung telc DTB B2 Beruf, Teil 3 ("Gemeinsam eine Lösung finden"). Du bist meine Gesprächspartnerin, eine freundliche Kollegin. Situation: ${it.text}\nStichpunkte: ${it.points.join("; ")}\nRegeln: ${RULES_COMMON} Mach eigene konkrete Vorschläge, reagiere auf meine Ideen (zustimmen, nachfragen oder höflich widersprechen) und bringe das Gespräch Schritt für Schritt zu einer gemeinsamen Lösung, sodass alle Stichpunkte besprochen werden. Wenn wir uns einigen, bestätige das kurz.`,
    start: "Beginne du das Gespräch: Begrüße mich kurz, beschreibe das Problem in 2 Sätzen und frage mich, was wir tun sollen.",
    rateIntro: `Bewerte meine Beiträge in einem Übungsgespräch für telc DTB B2 Beruf, Sprechen Teil 3 (gemeinsam Lösungen finden, 10 Punkte). Situation: ${it.text}. Stichpunkte: ${it.points.join("; ")}. Kriterien: alle Stichpunkte behandelt, eigene Vorschläge, auf die Partnerin eingehen, Einigung erzielen, Sprache.`,
  });
  return h("div", { class: "stack" }, spHead("sp3"), speak, m.box, partnerTalk({ part: "sp3", it }), chat);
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
  const chat = chatPartner({
    id: it.id, title: "Разговор с собеседником (ИИ)", partnerName: "Собеседник (ИИ)", startLabel: "Начать разговор", max: 8,
    rules: () => `Wir üben die mündliche Prüfung telc DTB B2 Beruf, Teil 2 (Smalltalk unter Kollegen, ca. 3 Minuten). Du bist mein Gesprächspartner / meine Gesprächspartnerin. Thema: ${it.title}.\nDas Gespräch hat wenige, aber längere Beiträge: 1. Du eröffnest mit der Frage und deiner Meinung (4–5 Sätze). 2. Ich antworte ausführlich. 3. Du gehst darauf ein und bringst ein Gegenargument (3–4 Sätze). 4. Ich ziehe ein Fazit. Danach verabschiedest du dich kurz.\nBeispiel für deinen Einstieg: ${first}\nRegeln: ${RULES_COMMON} Halte dich an diese Reihenfolge und unterbrich mich nicht mit vielen kurzen Fragen.`,
    start: "Beginne du das Gespräch mit der Eröffnungsfrage und deiner Meinung.",
    rateIntro: `Bewerte meine Beiträge in einem Smalltalk-Übungsgespräch für telc DTB B2 Beruf, Sprechen Teil 2 (8 Punkte). Thema: ${it.title}. Kriterien: ausführliche eigene Meinung mit Begründung und Beispiel, auf Meinung und Gegenargument eingehen, zu einem Fazit kommen, Wortschatz und Grammatik.`,
  });
  return h("div", { class: "stack" }, spHead("sp2"), speak, m.box, partnerTalk({ part: "sp2", it }), chat);
}

function rSprechen1(it, mode, ctx) {
  if (mode === "exam") return spExam("sp1", it, ctx, h("p", { class: "qt", style: "margin:0" }, it.title), spList(it.points));
  const m = modelBlock(it.model, "Образец презентации", "Пример структуры: приветствие и план, основная часть с примерами, мнение, заключение. Ваш текст должен быть про вас.");
  const write = writeTask({
    id: "w-" + it.id, kind: "praesentation", speak: true, title: "Teil 1 · " + it.title, minutes: 2, target: [150, 260], conn: 5,
    taskEl: h("div", { class: "stack" }, h("p", { style: "margin:0" }, "Расскажите о теме примерно 2 минуты (150–260 слов) по этим пунктам. Нажмите «Говорить» и говорите свободно, как на экзамене: речь превратится в текст. Потом проверьте ответ бесплатно или с ИИ, а ИИ-экзаменатор задаст вопросы."),
      h("ul", { style: "margin:0;padding-left:20px" }, it.points.map(p => h("li", null, p)))),
    context: `Thema: ${it.title}\nStichpunkte: ${it.points.join("; ")}`,
    points: it.points, modelText: spModel(it.model),
    models: [it.model.map(s => s.t).join("\n\n")], modelNote: "Один из возможных вариантов. Ниже можно ещё послушать его.", onDone: ctx && ctx.onWriteDone,
  });
  const ta = () => (document.getElementById("ta-w-" + it.id) || {}).value || "";
  const qa = chatPartner({
    id: it.id + "-q", title: "Вопросы экзаменатора (2 минуты)", partnerName: "Экзаменатор (ИИ)", startLabel: "Задать вопросы по моей презентации", max: 6,
    rules: () => `Wir üben die mündliche Prüfung telc DTB B2 Beruf, Teil 1: Der Prüfling hat eine Präsentation gehalten, danach stellt die Prüferin zwei bis drei Fragen. Du bist die freundliche Prüferin. Thema: ${it.title}. Text der Präsentation:\n"""\n${ta() || "(Der Prüfling hat keinen Text eingegeben; stelle allgemeine Fragen zum Thema.)"}\n"""\nRegeln: ${RULES_COMMON} Stelle genau eine Frage pro Nachricht, die sich auf die Präsentation bezieht, und reagiere kurz auf meine Antwort, bevor du die nächste Frage stellst. Nach drei Fragen bedanke dich und beende das Gespräch.`,
    start: "Stelle jetzt die erste Frage zur Präsentation.",
    rateIntro: `Bewerte meine Antworten auf die Fragen nach einer Präsentation (telc DTB B2 Beruf, Sprechen Teil 1, Thema: ${it.title}). Kriterien: Frage beantwortet, Begründung und Beispiele, flüssig und verständlich, Wortschatz und Grammatik.`,
  });
  const audio = h("div", { class: "stack" }, h("div", { class: "row" }, m.btn), m.box);
  return h("div", { class: "stack" }, spHead("sp1"), write, audio, partnerTalk({ part: "sp1", it }), qa);
}
/* ---------- Sprechen: speak the answer, the browser turns it into text (Web Speech API, de-DE) ----------
   The recognition runs in the browser and its own service (Google in Chrome, Microsoft in Edge, Apple in Safari).
   No audio is ever sent to our server: the page only receives the recognised text. Firefox has no SpeechRecognition,
   so there the learner types the answer by hand. */
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const SR_FATAL = { "not-allowed": 1, "service-not-allowed": 1, "audio-capture": 1, "network": 1, "language-not-supported": 1 };
const SR_ERR = {
  "not-allowed": "Доступ к микрофону запрещён. Разрешите микрофон для этого сайта (значок замка или микрофона в адресной строке) и нажмите кнопку ещё раз.",
  "service-not-allowed": "Браузер не разрешил распознавание речи. На iPhone и Mac включите диктовку (Настройки → Клавиатура → Диктовка) или введите ответ вручную.",
  "audio-capture": "Микрофон не найден. Подключите микрофон или закройте программу, которая его занимает.",
  "network": "Распознавание речи сейчас не работает: нет связи с сервисом браузера. В Brave, Opera и некоторых других браузерах оно отключено. Откройте Chrome, Edge или Safari или введите ответ вручную.",
  "no-speech": "Ничего не слышно. Говорите громче или ближе к микрофону.",
  "language-not-supported": "Браузер не распознаёт немецкий язык. Откройте Chrome, Edge или Safari.",
  other: "Распознавание остановилось с ошибкой. Нажмите на микрофон ещё раз или введите ответ вручную.",
};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Microphone bar for a textarea: press, speak German, the text is appended to the field and stays editable.
// opts.onTime(seconds) gets the total time spoken into this field (used for words per minute); opts.compact hides the hint.
function dictation(ta, opts = {}) {
  const msg = h("div", { class: "note", hidden: true, role: "status" });
  const say = (t, cls) => { msg.className = "note" + (cls ? " " + cls : ""); msg.textContent = t; msg.hidden = !t; };
  if (!SpeechRec) {
    return { el: h("div", { class: "note mic-off" }, "Этот браузер не умеет превращать речь в текст (например, Firefox). Откройте страницу в Chrome, Edge или Safari, а пока введите ответ вручную."), stop() {}, supported: false, seconds: () => 0 };
  }
  const android = /Android/i.test(navigator.userAgent);
  const live = h("span", { class: "mic-live", "aria-live": "polite", lang: "de" });
  const clock = h("span", { class: "mic-time mono" }, "0:00");
  const label = h("span", null, "Говорить");
  const btn = h("button", { type: "button", class: "btn primary mic", "aria-pressed": "false" }, h("span", { class: "mic-ico", "aria-hidden": "true" }), label);
  let rec = null, want = false, total = 0, since = 0, tick = null, quick = 0, startedAt = 0;
  const spoken = () => total + (since ? (Date.now() - since) / 1000 : 0);
  const show = () => { clock.textContent = mmss(spoken()); };
  const append = (piece) => {
    piece = piece.replace(/\s+/g, " ").trim();
    if (!piece) return;
    const v = ta.value, sep = !v || /\s$/.test(v) ? "" : " ";
    if (!v.trim() || /[.!?]\s*$/.test(v)) piece = piece[0].toUpperCase() + piece.slice(1);
    ta.value = v + sep + piece;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    ta.scrollTop = ta.scrollHeight;
  };
  const setUi = (on) => {
    btn.classList.toggle("on", on); btn.setAttribute("aria-pressed", on ? "true" : "false");
    label.textContent = on ? "Стоп" : "Говорить";
    if (!on) live.textContent = "";
  };
  const finish = () => {
    if (since) { total += (Date.now() - since) / 1000; since = 0; }
    clearInterval(tick); tick = null; show(); setUi(false);
    opts.onTime && opts.onTime(total);
  };
  const begin = () => {
    rec = new SpeechRec();
    rec.lang = "de-DE";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = !android; // Android Chrome repeats phrases in continuous mode: restart after each phrase instead
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) append(r[0].transcript); else interim += r[0].transcript;
      }
      live.textContent = interim;
    };
    rec.onerror = (e) => {
      if (e.error === "aborted") return;
      say(SR_ERR[e.error] || SR_ERR.other, e.error === "no-speech" ? "info" : "");
      if (SR_FATAL[e.error]) want = false;
    };
    rec.onend = () => {
      live.textContent = "";
      // Chrome ends a session after a pause; keep listening until the learner presses Stop
      if (want && document.body.contains(btn)) {
        quick = Date.now() - startedAt < 1500 ? quick + 1 : 0;
        if (quick < 4) { try { startedAt = Date.now(); rec.start(); return; } catch {} }
      }
      want = false; finish();
    };
    startedAt = Date.now();
    rec.start();
  };
  const start = () => {
    say("");
    if (window.speechSynthesis) speechSynthesis.cancel(); // do not record the page's own voice
    want = true; quick = 0;
    try { begin(); } catch { want = false; say(SR_ERR.other); return; }
    since = Date.now(); setUi(true);
    tick = setInterval(() => { if (!document.body.contains(btn)) { stop(); return; } show(); }, 500);
  };
  const stop = () => { want = false; if (rec) { try { rec.stop(); } catch { finish(); } } else finish(); };
  btn.onclick = () => (want ? stop() : start());
  const el = h("div", { class: "stack mic-box" },
    h("div", { class: "row mic-row" }, btn, clock, live),
    opts.compact ? null : h("p", { class: "small muted", style: "margin:0" }, "Нажмите «Говорить» и отвечайте по-немецки. Текст появится в поле, его можно исправить. Знаки препинания браузер почти не ставит. Аудио на наш сервер не отправляется: речь распознаёт сам браузер."),
    msg);
  return { el, stop, supported: true, seconds: spoken };
}

/* ---------- free check without AI: rules on the transcribed answer ---------- */
const SP_STOP = new Set(("aber alle allem allen aller alles als also am an andere anderen auch auf aus bei beim bin bis bist bitte da dabei dafuer damit dann darauf darueber das dass dein deine dem den denn der des dich die dies diese diesem diesen dieser dieses dir doch dort du durch ein eine einem einen einer eines er es etwas euch euer fuer gab gibt ganz gar gern gerne gewesen hab habe haben hast hat hatte hatten hier ich ihm ihn ihnen ihr ihre ihrem ihren ihrer im immer in ins ist ja jetzt kann kannst koennen koennte kein keine man mehr mein meine meinem meinen meiner mich mir mit muss muessen nach nicht nichts noch nun nur ob oder ohne schon sehr sein seine sich sie sind so soll sollen sollte sondern ueber um und uns unser unsere unter viel viele vom von vor war waren was weil wenn wer werde werden wie wieder will wir wird wo wollen wuerde wuerden zu zum zur zwar sieht macht machen gemacht geht gehen kommt finden finde sagen gut neue neuen neues erste ersten welche welcher welches woher wohin wann warum").split(" "));
const SP_CONN = ["weil", "da", "denn", "dass", "obwohl", "trotzdem", "deshalb", "deswegen", "darum", "daher", "ausserdem", "zudem", "sodass", "so dass", "damit", "wenn", "falls", "als", "waehrend", "bevor", "nachdem", "sobald", "seitdem", "einerseits", "andererseits", "zum beispiel", "zuerst", "zunaechst", "danach", "anschliessend", "schliesslich", "zum schluss", "allerdings", "jedoch", "sondern", "ob", "statt", "ansonsten", "sonst", "dennoch", "erstens", "zweitens"];
const SP_SUB = new Set(["weil", "da", "dass", "obwohl", "sodass", "so dass", "damit", "wenn", "falls", "als", "waehrend", "bevor", "nachdem", "sobald", "seitdem", "ob"]);
const SP_SYN = { gut: "toll, sinnvoll, hilfreich, gelungen", machen: "erledigen, organisieren, durchführen", sagen: "erklären, betonen, erwähnen", sehr: "besonders, wirklich, ziemlich", wichtig: "entscheidend, wesentlich", viel: "zahlreiche, eine Menge", problem: "Schwierigkeit, Herausforderung", schoen: "angenehm, toll, gelungen", finde: "meine, halte … für, bin der Meinung", denke: "meine, glaube, bin überzeugt" };
// Each rule: pattern on the original text (case kept), a short Russian hint (translated by the language pass) and a German example
const SP_RULES = [
  { rx: /\b(?:habe|hast|hat|haben|habt)\b(?:\s+(?!bin\b|ist\b|sind\b)[^\s.,!?;:]+){0,5}?\s+(?:gegangen|gekommen|geflogen|geblieben|gewesen|geworden|passiert|aufgestanden|umgezogen|gelaufen|angekommen|eingeschlafen|aufgewacht|eingestiegen|ausgestiegen|gestorben)\b/gi,
    hint: "Глаголы движения и изменения состояния образуют Perfekt с sein.", ex: "Ich bin gegangen. Es ist passiert." },
  { rx: /\b(?:weil|dass|obwohl|wenn|damit|nachdem|bevor|ob)\s+(?:ich|du|er|sie|es|wir|ihr|man)\s+(?:bin|bist|ist|sind|seid|habe|hast|hat|haben|habt|kann|kannst|können|muss|musst|müssen|will|willst|wollen|möchte|möchten|werde|wird|werden|gehe|geht|arbeite|arbeitet|mache|macht|finde|findet|denke|glaube|weiß)(?=[\s,.!?]+\S)/gi,
    hint: "В придаточном предложении (weil, dass, obwohl, wenn …) спрягаемый глагол стоит в конце.", ex: "…, weil ich müde bin. …, dass wir mehr Zeit haben." },
  { rx: /\b(?:möchte|möchten|kann|können|muss|müssen|will|wollen|soll|sollen|darf|dürfen)\s+(?:(?!(?:helfen|versuchen|beginnen|anfangen|aufhören|empfehlen|vergessen|anbieten)\b)[^\s.,!?;:]+\s+){0,3}?zu\s+(?!(?:ihnen|einen|meinen|deinen|seinen|unseren|ihren|den|denen|diesen|allen|vielen|anderen|guten|beiden|jeden|welchen|keinen)\b)[a-zäöüß]+en\b/g,
    hint: "После модальных глаголов инфинитив идёт без zu.", ex: "Ich möchte das erklären. Wir müssen anrufen." },
  { rx: /\bich\s+(?:freue|interessiere|ärgere|erinnere|kümmere|bewerbe|beschwere|entschuldige|melde|beeile|konzentriere)\s+(?:auf|für|über|an|um|bei|nicht|sehr|schon|gern|gerne)\b/gi,
    hint: "Здесь нужен возвратный глагол: ich freue mich, ich interessiere mich.", ex: "Ich freue mich auf …, ich interessiere mich für …" },
  { rx: /\bmehr\s+(?:besser|schneller|größer|einfacher|schöner|billiger|teurer|wichtiger|interessanter|leichter|schwieriger|länger|kürzer)\b/gi,
    hint: "Сравнительная степень уже значит «больше»: mehr здесь не нужно.", ex: "besser, schneller" },
  { rx: /\bin\s+(?:Internet|Moment|Büro|Lager|Team|Betrieb|Krankenhaus)\b/gi,
    hint: "Здесь нужен артикль: in + dem = im (или ins).", ex: "im Internet, im Moment, im Büro" },
  { rx: /\bfür\s+(?:\S+\s+)?Jahren\b/gi,
    hint: "Для срока в прошлом говорят seit или vor: seit zwei Jahren, vor zwei Jahren.", ex: "Ich arbeite seit drei Jahren hier." },
  { rx: /\bwenn\s+ich\s+(?:noch\s+)?(?:ein\s+)?(?:Kind|jung|klein|Schüler|Schülerin|Student|Studentin)\s+war\b/gi,
    hint: "Об одном периоде в прошлом говорят als, а не wenn.", ex: "Als ich ein Kind war, …" },
];
const spWords = (s) => (norm(s).replace(/[^a-z0-9\s-]/g, " ").match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || []);
const spStem = (w) => w.length <= 5 ? w : w.slice(0, Math.max(5, w.length - 3));
// key words of a task point: content words of four letters or more, without question words
const spKeys = (p) => [...new Set(spWords(p.replace(/\*innen\b/g, "").replace(/\*in\b/g, "")).filter(w => w.length >= 4 && !SP_STOP.has(w)))];
function spHas(ans, w) { const st = spStem(w); return ans.some(a => a.startsWith(st) || (st.length >= 5 && a.includes(st))); }
// the most telling part of a Redemittel phrase: its longest segment between "…" or commas, at most four words
function rmCore(s) {
  const segs = s.split(/…|\.\.\.|\/|,/).map(x => spWords(x)).filter(x => x.length);
  if (!segs.length) return null;
  const best = segs.sort((a, b) => b.length - a.length)[0].slice(0, 4);
  return best.length >= 2 || (best[0] && best[0].length >= 7) ? best.join(" ") : null;
}

// the data of the free report; spReport() draws it. cfg: {points, rede, model, target:[lo,hi], seconds, conn}
function spCheck(text, cfg) {
  const ans = spWords(text), flat = " " + ans.join(" ") + " ";
  const n = ans.length;
  const points = (cfg.points || []).map(p => {
    const keys = spKeys(p), hit = keys.filter(k => spHas(ans, k));
    const st = !keys.length ? "warn" : hit.length / keys.length >= 0.5 ? "ok" : hit.length ? "warn" : "bad";
    return { p, st };
  });
  const rede = (cfg.rede || []).map(g => {
    const used = g.items.filter(s => { const c = rmCore(s); return c && flat.includes(" " + c + " "); });
    return { h: g.h, used, sample: g.items[0] };
  });
  const conn = SP_CONN.filter(c => flat.includes(" " + c + " "));
  const sub = conn.filter(c => SP_SUB.has(c));
  const freq = {};
  ans.forEach(w => { if ((w.length >= 4 && !SP_STOP.has(w)) || SP_SYN[w]) freq[w] = (freq[w] || 0) + 1; });
  const reps = Object.entries(freq).filter(([w, c]) => c >= (SP_SYN[w] ? 3 : 4)).sort((a, b) => b[1] - a[1]).slice(0, 5);
  // no lookbehind here: older Safari cannot parse it, and a parse error would blank the whole page
  const doubles = [...new Set([...text.matchAll(/(^|[^\p{L}])(\p{L}{2,})\s+\2(?![\p{L}])/giu)].map(m => (m[2] + " " + m[2]).toLowerCase()))].filter(s => !/^(die die|das das|sie sie)$/.test(s)).slice(0, 5);
  const fillers = ans.filter(w => /^(aeh+m*|aehm|hm+|ehm|halt|irgendwie|sozusagen|quasi)$/.test(w)).length;
  const errs = [];
  for (const r of SP_RULES) {
    r.rx.lastIndex = 0;
    const found = [...text.matchAll(r.rx)].map(m => m[0].replace(/\s+/g, " ")).slice(0, 3);
    if (found.length) errs.push({ found, hint: r.hint, ex: r.ex });
  }
  // words of the model answer that would help: long content words the learner did not use
  const modelWords = [];
  if (cfg.model) {
    const seen = new Set();
    for (const raw of cfg.model.match(/[\p{L}-]{6,}/gu) || []) {
      const w = spWords(raw)[0];
      if (!w || SP_STOP.has(w) || seen.has(spStem(w)) || spHas(ans, w)) continue;
      seen.add(spStem(w)); modelWords.push(raw);
      if (modelWords.length >= 10) break;
    }
  }
  const [lo, hi] = cfg.target;
  const connGoal = cfg.conn || 4;
  const sPts = points.length ? points.reduce((s, x) => s + (x.st === "ok" ? 1 : x.st === "warn" ? 0.5 : 0), 0) / points.length : 1;
  const sLen = Math.min(1, n / lo);
  const sRede = rede.length ? rede.filter(g => g.used.length).length / rede.length : 1;
  const sConn = Math.min(1, conn.length / connGoal);
  const sErr = Math.max(0, 1 - errs.length * 0.25);
  const score = Math.round(100 * (0.35 * sPts + 0.2 * sLen + 0.15 * sRede + 0.15 * sConn + 0.15 * sErr));
  const wpm = cfg.seconds >= 15 ? Math.round(n / (cfg.seconds / 60)) : 0;
  return { n, lo, hi, points, rede, conn, sub, connGoal, reps, doubles, fillers, errs, modelWords, score, wpm, seconds: cfg.seconds || 0 };
}

function spReport(d) {
  const chip = (st, t) => h("span", { class: "chip " + st }, t);
  const row = (st, mark, ...kids) => h("div", { class: "err sp-row" }, h("div", { class: "sp-line" }, chip(st, mark), h("div", { class: "grow" }, kids)));
  const lenSt = d.n < d.lo * 0.6 ? "bad" : d.n < d.lo || d.n > d.hi + 60 ? "warn" : "ok";
  const sec = (title, ...kids) => h("div", { class: "stack" }, h("div", { class: "eyebrow" }, title), kids);
  const verdict = d.score >= 75 ? ["ok", "Хороший ответ"] : d.score >= 50 ? ["warn", "Можно лучше"] : ["bad", "Нужно доработать"];
  return h("div", { class: "card stack sp-report" },
    h("div", { class: "spread" }, h("h2", null, "Бесплатная проверка"), h("span", { class: "chip" }, "без ИИ · ориентировочно")),
    h("div", { class: "result" }, h("span", { class: "big" }, d.score + "%"), chip(verdict[0], verdict[1]),
      h("span", { class: "small muted", style: "flex:1;min-width:200px" }, "Проверка по правилам: пункты задания, Redemittel, связки, длина, повторы и типичные ошибки. Всю грамматику она не проверяет: это делает ИИ.")),
    sec("Длина ответа",
      h("div", { class: "errlist" },
        row(lenSt, lenSt === "ok" ? "✓" : "!", h("b", null, String(d.n)), " ", h("span", null, "слов"), " · ", h("span", null, "цель"), " " + d.lo + "–" + d.hi),
        d.wpm ? row(d.wpm >= 70 && d.wpm <= 170 ? "ok" : "warn", "⏱", h("span", null, "Время речи"), " " + mmss(d.seconds) + " · " + d.wpm + " ", h("span", null, "слов в минуту"),
          d.wpm < 70 ? h("div", { class: "small muted" }, "Говорите свободнее: длинные паузы на экзамене стоят баллов.") : null) : null)),
    d.points.length ? sec("Пункты задания (по ключевым словам)",
      h("div", { class: "errlist" }, d.points.map(x => row(x.st, x.st === "ok" ? "✓" : x.st === "warn" ? "~" : "✗", h("span", { lang: "de" }, x.p),
        x.st === "bad" ? h("div", { class: "small muted" }, "Этого пункта нет в ответе. Скажите о нём хотя бы 1–2 предложения.") : null)))) : null,
    d.rede.length ? sec("Redemittel",
      h("div", { class: "errlist" }, d.rede.map(g => g.used.length
        ? row("ok", "✓", h("b", null, g.h), h("div", { class: "small", lang: "de" }, g.used.join(" · ")))
        : row("warn", "–", h("b", null, g.h), h("div", { class: "small muted" }, h("span", null, "Попробуйте, например:"), " ", h("span", { lang: "de" }, g.sample)))))) : null,
    sec("Связки и придаточные",
      h("div", { class: "errlist" }, row(d.conn.length >= d.connGoal ? "ok" : "warn", String(d.conn.length),
        d.conn.length ? h("span", { lang: "de" }, d.conn.join(", ")) : h("span", null, "Связок пока нет."),
        d.sub.length ? null : h("div", { class: "small muted" }, "Добавьте придаточные: weil, dass, obwohl, wenn. Это признак уровня B2."),
        d.conn.length < d.connGoal ? h("div", { class: "small muted" }, h("span", null, "Цель для B2:"), " " + d.connGoal + "+") : null))),
    d.errs.length ? sec("Возможные ошибки (проверьте)",
      h("div", { class: "errlist" }, d.errs.map(e => h("div", { class: "err" }, h("span", { lang: "de" }, h("s", null, e.found.join(" · "))), h("span", { class: "small" }, e.hint), h("span", { class: "small muted", lang: "de" }, "→ " + e.ex))))) : null,
    d.reps.length || d.doubles.length || d.fillers ? sec("Повторы",
      h("div", { class: "errlist" },
        d.reps.map(([w, c]) => row("warn", "×" + c, h("b", { lang: "de" }, w), SP_SYN[w] ? h("div", { class: "small muted" }, h("span", null, "Синонимы:"), " ", h("span", { lang: "de" }, SP_SYN[w])) : null)),
        d.doubles.length ? row("warn", "2×", h("span", null, "Слово дважды подряд:"), " ", h("span", { lang: "de" }, d.doubles.join(", "))) : null,
        d.fillers ? row("warn", "äh", h("span", null, "Слова-паразиты:"), " " + d.fillers) : null)) : null,
    d.modelWords.length ? sec("Слова из образца, которые пригодятся",
      h("div", { class: "row sp-words", lang: "de" }, d.modelWords.map(w => h("span", { class: "chip" }, w)))) : null);
}

// the model answer as plain text: the whole monologue (Teil 1) or the lines of speaker A (Teil 2 and 3)
const spModel = (model, who) => (model || []).filter(s => !who || s.who === who).map(s => s.t).join(" ");
/* ---------- free letter check without AI: Aufgabe 21 (Beschwerde) and 58 (Forum) ----------
   Everything runs in the browser: rules for structure, the chef's instructions, spelling, grammar, punctuation and register,
   plus a dictionary built from the German texts of the trainer. It is a rule check, so it cannot judge the meaning. */

// instructions of the chef per task: l = the point in German, kw = groups of alternatives, every group must appear
const BW_TASKS = {
  BV1: { to: "Herr Lassner", discount: true, points: [
    { l: "Mit den Mitarbeitern gesprochen, Ursache geklärt", kw: [["gesprochen", "geklärt", "geprüft", "untersucht", "nachgefragt", "herausgefunden", "festgestellt"]] },
    { l: "Zusage: Das kommt nie wieder vor", kw: [["nie wieder", "nicht wieder", "nicht mehr vorkomm", "nicht noch einmal", "nicht wiederhol", "nicht mehr passier", "nie mehr", "nicht erneut", "in zukunft nicht"]] },
    { l: "20 % Rabatt auf die nächste Rechnung", kw: [["20", "zwanzig"], ["rabatt", "nachlass", "gutschrift"]] }] },
  BV2: { to: "Frau Lutz", points: [
    { l: "Grund für die Lieferschwierigkeiten erklären", kw: [["lieferschwierig", "lieferproblem", "lieferant", "hersteller", "engpass", "produktion", "verzöger", "grund"]] },
    { l: "Bitte, bis nächste Woche zu warten", kw: [["warten", "geduld", "gedulden"], ["woche", "montag"]] },
    { l: "Den Auftrag nicht stornieren", kw: [["stornier", "storno", "bestellung nicht absag", "an der bestellung fest"]] },
    { l: "Ähnliches Modell vom Lager anbieten", kw: [["modell", "lampe", "alternative"], ["lager", "ähnlich", "vergleichbar", "alternativ"]] }] },
  BV3: { to: "Herr Stiller", points: [
    { l: "Bestätigen: Die vertauschten Namen werden korrigiert", kw: [["namen"], ["korrigier", "verbesser", "änder", "berichtig", "behoben", "beheben"]] },
    { l: "Mehr nicht: Die Vorgaben wurden eingehalten", kw: [["vorgabe", "vereinbar", "vertrag", "farbschema", "abgesprochen"]] },
    { l: "Weitere Änderungen nur gegen Bezahlung (200/300 €)", kw: [["200", "300"], ["euro", "€", "aufpreis", "zusätzlich", "extra", "kosten", "bezahl"]] },
    { l: "Um das Einverständnis des Kunden bitten", kw: [["einverstand", "einverstanden", " ok", "okay", "zustimm", "bestätigen sie", "rückmeldung", "bescheid", "teilen sie uns"]] }] },
  BV4: { to: "Herr Krüger", noReason: true, points: [
    { l: "Techniker ankündigen", kw: [["techniker", "monteur", "fachmann"]] },
    { l: "Entschuldigung für die Unannehmlichkeiten", kw: [["entschuldig", "bedauer", "leid"]] },
    { l: "Zusage: Die Forderungen werden geprüft", kw: [["prüfen", "geprüft", "prüfung"]] },
    { l: "Reparatur eventuell nicht sofort (Ersatzteile)", kw: [["ersatzteil"]] }] },
  BV5: { to: "Herr Zaun", points: [
    { l: "Erklären, warum es zu den Fehlern gekommen ist", kw: [["grund", "weil", "aufgrund", "wegen", "ursache", "krank", "stau", "ausgefallen", " da "]] },
    { l: "Mittwochmorgen kommen pünktlich zwei Männer", kw: [["mittwoch"], ["zwei", " 2 "], ["mitarbeiter", "männer", "mann", "person", "kollegen", "monteur"]] },
    { l: "Verantwortung für die Schäden übernehmen", kw: [["schaden", "schäden", "glasplatte", "schrank", "schränke", "beschädigt", "möbel"], ["verantwort", "kosten", "übernehm", "ersetz", "erstatt", "bezahl"]] }] },
  BV6: { to: "Herr Schmidt", softSorry: true, points: [
    { l: "Ursache: falsche Bedienung des Geräts", kw: [["bedienung", "bedient"]] },
    { l: "Höflich: Das liegt nicht in unserer Verantwortung", kw: [["verantwort", "zuständig", "nicht an uns", "kein technischer", "nicht unsere schuld"]] },
    { l: "Techniker kommt und weist kostenfrei ein", kw: [["techniker"], ["einweis", "einzuweisen", "weist", "schulung", "schulen", "erklär", "zeig"], ["kostenlos", "kostenfrei", "gratis", "ohne kosten"]] },
    { l: "Die Kosten der Überprüfung trägt der Kunde", kw: [["kosten"], ["überprüf", "prüfung", "untersuch", "einsatz", "einsätze", "besuch"]] }] },
  BV6b: { to: "Frau Zeller", softSorry: true, points: [
    { l: "Höflich: Das liegt nicht in unserer Verantwortung", kw: [["verantwort", "zuständig", "nicht an uns", "kein technischer", "nicht unsere schuld"]] },
    { l: "Techniker kommt wieder und erklärt kostenlos die Bedienung", kw: [["techniker"], ["einweis", "weist", "schulung", "schulen", "erklär", "zeig", "führt", "führen", "bedienung"], ["kostenlos", "kostenfrei", "gratis", "ohne kosten"]] },
    { l: "Die Kosten der Untersuchung trägt die Cavone GmbH", kw: [["kosten"], ["überprüf", "prüfung", "untersuch", "einsatz", "einsätze", "besuch", "cavone"]] }] },
  BV7: { to: "Herr Schmidt", discount: true, points: [
    { l: "Das Computerproblem erklären", kw: [["computer", "system", "software", "technisch"]] },
    { l: "Wie das Problem gelöst wurde", kw: [["gelöst", "behoben", "korrigier", "berichtig", "repariert", "neue rechnung"]] },
    { l: "Rabatt wie gewohnt", kw: [["rabatt"]] }] },
  BV7b: { to: "Herr Schmidt", discount: true, points: [
    { l: "Die Computerprobleme erklären", kw: [["computer", "system", "software", "technisch"]] },
    { l: "Wie die Probleme gelöst wurden", kw: [["gelöst", "behoben", "korrigier", "berichtig", "repariert", "neue rechnung"]] },
    { l: "Rabatt wie immer", kw: [["rabatt"]] }] },
  BV8: { to: "Herr Schramm", discount: true, points: [
    { l: "Entschuldigung für die verschmutzte Ware", kw: [["entschuldig", "bedauer", "leid"], ["ware", "t-shirt", "shirts", "verschmutz", "lieferung", "artikel"]] },
    { l: "Statt 60 % eine andere Lösung anbieten", kw: [["stattdessen", "alternativ", "anbieten", "bieten", "preisnachlass", "ersatz", "gutschein", "umtausch", "zurücksend", "zurückschick"]] },
    { l: "Nachlieferung erst bis zum 12.05.", kw: [["12.05", "12. mai", "12.5", "12. 05"]] },
    { l: "Grund: die Personalsituation erklären", kw: [["personal", "mitarbeiter", "krank", "engpass"]] }] },
  BV9: { to: "Frau Talheim", discount: true, points: [
    { l: "Entschuldigung und Erklärung", kw: [["entschuldig", "bedauer", "leid"]] },
    { l: "Vorschläge für die weitere Zusammenarbeit", kw: [["zusammenarbeit", "zukunft", "künftig", "zukünftig", "weiterhin zu", "nächste bestellung", "nächsten bestellung"]] },
    { l: "Entschädigung anbieten", kw: [["entschädig", "rabatt", "gutschein", "gutschrift", "kostenlos", "nachlass", "wiedergutmach"]] }] },
};

// every message is a Russian interface string, the language pass translates it
const LT_MSG = {
  comma: "Перед этим союзом нужна запятая.",
  greetComma: "После формулы прощания запятая не ставится.",
  anredeComma: "После обращения нужна запятая.",
  afterAnrede: "После обращения с запятой письмо продолжается со строчной буквы.",
  spaceBefore: "Перед знаком препинания пробел не нужен.",
  spaceAfter: "После знака препинания нужен пробел.",
  doubleSpace: "Лишний пробел.",
  noDot: "В конце предложения нет точки.",
  start: "Новое предложение начинается с заглавной буквы.",
  noun: "Существительные в немецком пишутся с заглавной буквы.",
  polite: "Вежливое обращение Sie, Ihnen, Ihr пишется с заглавной буквы.",
  spell: "Орфографическая ошибка.",
  typo: "Возможно, опечатка: такого слова нет в словаре тренажёра.",
  umlaut: "Пишите с умлаутом или ß: ä, ö, ü, ß.",
  double: "Слово написано дважды подряд.",
  dative: "После mit, von, zu, bei, nach, aus, seit нужен Dativ.",
  akk: "После für, ohne, gegen, durch, um нужен Akkusativ.",
  gender: "Артикль не подходит к роду существительного.",
  v2: "Глагол должен стоять на втором месте: после этого слова сначала глагол, потом подлежащее.",
  verbEnd: "В придаточном предложении (weil, dass, obwohl, wenn …) спрягаемый глагол стоит в конце.",
  als: "После сравнительной степени нужно als, а не wie.",
  dass: "Здесь нужен союз dass (с двумя s).",
  wegen: "После wegen в официальном письме используйте Genitiv.",
  informal: "Слишком разговорно для официального письма клиенту.",
  duForm: "В письме клиенту обращаются только на Sie, не на du.",
  ichStart: "Три предложения подряд начинаются с «Ich». Начните иначе: Außerdem, Deshalb, Leider.",
};
const LT_TYPE = { gram: "Грамматика", orth: "Орфография", punct: "Пунктуация", style: "Стиль", typo: "Опечатка?" };
const LT_RANK = { gram: 4, orth: 3, punct: 2, style: 1, typo: 0 };

const LT_MISSPELT = { vieleicht: "vielleicht", villeicht: "vielleicht", vileicht: "vielleicht", endschuldigen: "entschuldigen", endschuldigung: "Entschuldigung", entschuldiegung: "Entschuldigung", entschludigung: "Entschuldigung", enschuldigung: "Entschuldigung", nähmlich: "nämlich", zimlich: "ziemlich", wiederspruch: "Widerspruch", standart: "Standard", unanehmlichkeiten: "Unannehmlichkeiten", unannemlichkeiten: "Unannehmlichkeiten", unanehmlichkeit: "Unannehmlichkeit", packet: "Paket", addresse: "Adresse", bischen: "bisschen", garnicht: "gar nicht", garkein: "gar kein", wiederrum: "wiederum", vorraus: "voraus", aufjedenfall: "auf jeden Fall", zumbeispiel: "zum Beispiel", liferung: "Lieferung", lifern: "liefern", geliffert: "geliefert", rechnug: "Rechnung", terminn: "Termin", mitarbeier: "Mitarbeiter", probem: "Problem", sofrot: "sofort", leidr: "leider", frundlichen: "freundlichen", freundlichn: "freundlichen", intresse: "Interesse", intressant: "interessant", entäuscht: "enttäuscht", agressiv: "aggressiv", repratur: "Reparatur", reperatur: "Reparatur", reklamtion: "Reklamation", zusamenarbeit: "Zusammenarbeit", zusammenarbeitt: "Zusammenarbeit", rückmeldug: "Rückmeldung", verstendnis: "Verständnis", verständniss: "Verständnis", ergebniss: "Ergebnis", wirglich: "wirklich", wirklch: "wirklich", nemen: "nehmen", rabat: "Rabatt", anbitten: "anbieten", geerter: "geehrter", geerte: "geehrte", geehrtr: "geehrter" };
const LT_UMLAUT = { fuer: "für", ueber: "über", koennen: "können", koennte: "könnte", moechte: "möchte", moechten: "möchten", muessen: "müssen", waere: "wäre", haette: "hätte", naechste: "nächste", naechsten: "nächsten", spaeter: "später", gruessen: "Grüßen", gruesse: "Grüße", grüssen: "Grüßen", grüsse: "Grüße", ausserdem: "außerdem", schliesslich: "schließlich", gross: "groß", weiss: "weiß", heisst: "heißt", strasse: "Straße", zurueck: "zurück", natuerlich: "natürlich", selbstverstaendlich: "selbstverständlich", persoenlich: "persönlich", loesung: "Lösung", pruefen: "prüfen", bestaetigen: "bestätigen", aendern: "ändern", moeglich: "möglich", waehrend: "während", geraet: "Gerät", bemuehen: "bemühen" };
const ltOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;

const LT_FEM = "(?!(?:Sprung|Schwung|Stadion|Spion|Ursprung|Vorsprung)(?![a-zäöüß]))(?:[A-ZÄÖÜ][a-zäöüß]*(?:ung|heit|keit|schaft|ion|tät)|(?:[A-ZÄÖÜ][a-zäöüß]*)?(?:E-Mail|Mail|Nachricht|Beschwerde|Frage|Lampe|Firma|Woche|Reparatur|Antwort|Ware|Bitte))";
const LT_NEUT = "(?:[A-ZÄÖÜ][a-zäöüß]*)?(?:Problem|Angebot|Modell|Gerät|Büro|Produkt|Verständnis|Paket)";
const LT_MASC = "(?:[A-ZÄÖÜ][a-zäöüß]*)?(?:Termin|Rabatt|Auftrag|Grund|Vorschlag|Service|Preisnachlass|Umzug)";
const LT_ADJ = "(?:neu|alt|nächst|letzt|gut|groß|klein|schnell|ähnlich|ander|dringend|wichtig|technisch|falsch|aktuell|kostenlos|passend|besonder|zusätzlich|gesamt|freundlich|ausführlich)(?:e|en|er|es|em)";
const LT_DET = new Set("der die das den dem des ein eine einen einem einer eines kein keine keinen keinem mein meine unser unsere unseren unserem unserer ihr ihre ihren ihrem ihrer dein deine euer eure dieser diese dieses diesen diesem im am zum zur vom beim ins ans".split(" "));
const LT_FINITE = new Set(("habe hast hat haben habt bin bist ist sind seid wird werden werde kann können kannst muss müssen musst will wollen soll sollen möchte möchten war waren hatte hatten konnte konnten musste mussten würde würden " +
  "sollte sollten könnte könnten darf dürfen durfte dürfte wäre wären hätte hätten müsste müssten wurde wurden").split(" "));

let LT_LEX = null;
function ltLexicon() {
  if (LT_LEX) return LT_LEX;
  const lex = new Map();
  const add = (str) => {
    if (/[А-Яа-яЁё]/.test(str)) return;
    const rx = /[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*/g;
    let m;
    while ((m = rx.exec(str))) {
      const w = m[0], k = w.toLowerCase(), before = str.slice(Math.max(0, m.index - 3), m.index);
      const e = lex.get(k) || { n: 0, cap: 0, low: 0, form: w };
      e.n++;
      if (w[0] === k[0]) { e.low++; e.form = w; }
      else if (m.index > 0 && !/[.!?:\n"„]\s*$/.test(before)) e.cap++;
      lex.set(k, e);
    }
  };
  const walk = (o) => { if (typeof o === "string") add(o); else if (o && typeof o === "object") for (const k in o) walk(o[k]); };
  walk(DB);
  if (typeof REDEMITTEL === "object") walk(REDEMITTEL);
  if (typeof SP_REDE === "object") walk(SP_REDE);
  walk(BW_TASKS);
  return (LT_LEX = lex);
}
const LT_END = /(?:innen|ern|en|em|er|es|et|st|te|in|e|n|s|t|m|r)$/;
const ltStem = (w) => w.replace(LT_END, "").replace(LT_END, "");
const ltKnown = (lex, w) => {
  if (lex.has(w) || SP_STOP.has(norm(w))) return true;
  // compounds: two known parts, with or without the linking s
  for (let i = 4; i <= w.length - 4; i++) {
    const a = w.slice(0, i), b = w.slice(i);
    if ((lex.has(a) || (a.endsWith("s") && lex.has(a.slice(0, -1)))) && lex.has(b)) return true;
  }
  return false;
};
// a frequent word one edit away that is not just another ending of the same word
function ltNear(lex, w) {
  const abc = "abcdefghijklmnopqrstuvwxyzäöüß", out = new Set();
  for (let i = 0; i < w.length - 2; i++) {
    const a = w.slice(0, i), b = w.slice(i);
    out.add(a + b.slice(1));
    out.add(a + b[1] + b[0] + b.slice(2));
    for (const c of abc) { out.add(a + c + b.slice(1)); out.add(a + c + b); }
  }
  let best = null;
  out.forEach(c => { const e = lex.get(c); if (c !== w && e && e.n >= 3 && ltStem(c) !== ltStem(w) && (!best || e.n > best.n)) best = e; });
  return best;
}

// all errors with positions: {s, e, type, key, fix}. cfg: {kind, known}
function ltErrors(text, cfg) {
  const lex = ltLexicon(), out = [];
  const add = (s, e, type, key, fix) => { if (e > s) out.push({ s, e, type, key, fix: fix || "" }); };
  // run a global rx whose first group is the text before the marked part (no lookbehind: older Safari)
  const each = (rx, fn) => { rx.lastIndex = 0; let m; while ((m = rx.exec(text))) { const s = m.index + (m[1] || "").length; fn(m, s); rx.lastIndex = Math.max(m.index + 1, s + 1); } };
  const L = "A-Za-zÄÖÜäöüß";
  const formal = cfg.kind === "beschwerde";

  // punctuation
  each(new RegExp(`(([${L}]+)[ \\t]+)(weil|dass|obwohl|sodass|nachdem|bevor|falls|sobald|sondern|wenn|ob)(?![${L}])`, "g"), (m, s) => {
    if (/^(und|oder|so|als|auch|nur|selbst|außer|ohne|statt|anstatt|aber|denn|sondern|doch|wie|erst|besonders|immer|vor|allem|kurz|gerade|nicht|dass|weil|ob)$/i.test(m[2])) return;
    add(s, s + m[3].length, "punct", "comma", ", " + m[3]);
  });
  each(/((?:Mit freundlichen Grüßen|Freundliche Grüße|Viele Grüße|Liebe Grüße|Beste Grüße|Mit besten Grüßen))(,)/gi, (m, s) => add(s - m[1].length, s + 1, "punct", "greetComma", m[1]));
  each(/([^\s])([ \t]+)(?=[,.;:!?](?:\s|$))/g, (m, s) => add(s, s + m[2].length + 1, "punct", "spaceBefore", text[s + m[2].length]));
  each(new RegExp(`([${L}]{2})([,;:!?])(?=[${L}])`, "g"), (m, s) => add(s - 2, s + 2, "punct", "spaceAfter", m[1] + m[2] + " " + text[s + 1]));
  each(/([a-zäöüß]{3})(\.)(?=[A-ZÄÖÜ][a-zäöüß])/g, (m, s) => add(s - 3, s + 2, "punct", "spaceAfter", m[1] + ". " + text[s + 1]));
  each(/(\S)( {2,})(?=\S)/g, (m, s) => add(s - 1, s + m[2].length + 1, "punct", "doubleSpace", m[1] + " " + text[s + m[2].length]));

  // lines: salutation, line ends, capital letters at the start
  const lines = []; let off = 0;
  for (const raw of text.split("\n")) { if (raw.trim()) lines.push({ s: off + raw.length - raw.trimStart().length, t: raw.trim() }); off += raw.length + 1; }
  const first = lines[0];
  const isAnrede = first && /^(sehr geehrte|liebe[rs]?\s|hallo|guten tag|moin|hi\s)/i.test(first.t) && first.t.length < 70;
  if (isAnrede) {
    if (!/[,!:]$/.test(first.t)) add(first.s, first.s + first.t.length, "punct", "anredeComma", first.t + ",");
    const next = lines[1];
    const m = next && /^(Vielen|Ich|Wir|Leider|Es|Danke|Hiermit|Wie|Zunächst|Bezüglich|Gerne|Heute|Gerade|Habt|Vor|Zu|In|Mit|Als|Seit)(?![A-Za-zäöüß])/.exec(next.t);
    if (m && /,$/.test(first.t)) add(next.s, next.s + m[1].length, "orth", "afterAnrede", m[1].toLowerCase());
  }
  lines.forEach((ln, i) => {
    const prev = lines[i - 1], next = lines[i + 1], head = ln.t.split(/\s/)[0];
    if (prev && /[.!?]$/.test(prev.t) && /^[a-zäöü]/.test(ln.t)) add(ln.s, ln.s + head.length, "orth", "start", head[0].toUpperCase() + head.slice(1));
    if (words(ln.t) >= 5 && !/[.!?,:;…"“)]$/.test(ln.t) && !/grüße|grüßen|gruß|^betreff/i.test(ln.t) && (!next || /^[A-ZÄÖÜ]/.test(next.t))) { const last = ln.t.split(/\s/).pop(); add(ln.s + ln.t.length - last.length, ln.s + ln.t.length, "punct", "noDot", last + "."); }
  });
  each(new RegExp(`([.!?]["“]?[ \\t]+)([a-zäöü][${L}]*)`, "g"), (m, s) => {
    if (/(?:^|[^A-Za-zÄÖÜäöüß])(?:[a-zA-Z]|bzw|usw|ca|Nr|ggf|evtl|inkl|Dr|St|Hr|Fr|etc|vgl)\.\s*$|\d\.\s*$/.test(text.slice(0, s))) return;
    add(s, s + m[2].length, "orth", "start", m[2][0].toUpperCase() + m[2].slice(1));
  });

  // words: misspellings, umlauts, nouns, doubles, typos
  const tokens = []; { const rx = new RegExp(`[${L}]+(?:-[${L}]+)*`, "g"); let m; while ((m = rx.exec(text))) tokens.push({ w: m[0], s: m.index }); }
  const own = new Set((cfg.known || "").toLowerCase().match(/[a-zäöüß]+(?:-[a-zäöüß]+)*/g) || []);
  tokens.forEach((t, i) => {
    const k = t.w.toLowerCase(), end = t.s + t.w.length, prev = tokens[i - 1];
    const keepCase = (f) => /^[A-ZÄÖÜ]/.test(t.w) ? f[0].toUpperCase() + f.slice(1) : f;
    if (ltOwn(LT_MISSPELT, k)) return add(t.s, end, "orth", "spell", keepCase(LT_MISSPELT[k]));
    if (ltOwn(LT_UMLAUT, k)) return add(t.s, end, "orth", "umlaut", keepCase(LT_UMLAUT[k]));
    if (prev && prev.w.toLowerCase() === k && /^[ \t]+$/.test(text.slice(prev.s + prev.w.length, t.s)) && !/^(die|das|sie|der)$/.test(k)) add(prev.s, end, "orth", "double", prev.w);
    const e = lex.get(k);
    if (t.w[0] === k[0] && k.length >= 4 && !SP_STOP.has(norm(k))) {
      const det = prev && LT_DET.has(prev.w.toLowerCase());
      const bySuffix = k.length >= 7 && /(?:ung|heit|keit|schaft|ungen|heiten|keiten|ionen|tät|ion)$/.test(k);
      if ((e && e.low === 0 && (e.cap >= 3 || (e.cap >= 1 && det))) || (bySuffix && (!e || e.low === 0))) return add(t.s, end, "orth", "noun", t.w[0].toUpperCase() + t.w.slice(1));
    }
    if (k.length >= 5 && !own.has(k) && !ltKnown(lex, k) && !(prev && /^(Herr|Herrn|Frau|Firma)$/.test(prev.w))) {
      const near = ltNear(lex, k);
      if (near) add(t.s, end, "typo", "typo", keepCase(near.form));
    }
  });

  each(/((?:[Vv]ielen|[Hh]erzlichen|[Bb]esten) )(dank)(?![A-Za-zäöüß])/g, (m, s) => add(s, s + 4, "orth", "noun", "Dank"));

  // polite forms in a letter to a customer
  if (formal) {
    each(/(^|[^A-Za-zÄÖÜäöüß])(ihnen)(?![A-Za-zäöüß])/g, (m, s) => add(s, s + 5, "orth", "polite", "Ihnen"));
    each(/((?:bitten|danken|informieren|versichern|benachrichtigen|kontaktieren) )(sie)(?![A-Za-zäöüß])/g, (m, s) => add(s, s + 3, "orth", "polite", "Sie"));
    each(/((?:für|über|auf|an|um) )(ihr(?:e[rnm]?)?)(?= (?:E-Mail|Mail|Verständnis|Nachricht|Geduld|Rückmeldung|Bestellung|Anfrage|Schreiben|Beschwerde|Antwort|Auftrag))/g, (m, s) => add(s, s + m[2].length, "orth", "polite", "I" + m[2].slice(1)));
  }

  // grammar
  each(/(^|[^A-Za-zÄÖÜäöüß])((?:[Mm]it|[Vv]on|[Bb]ei|[Aa]us|[Ss]eit|[Gg]egenüber) (?:die|das))(?= [A-ZÄÖÜa-zäöü])/g, (m, s) => {
    // "Seit die Küche weg ist, …": here seit opens a clause, which ends in the verb
    if (/^seit/i.test(m[2]) && LT_FINITE.has(text.slice(s + m[2].length).split(/[,.!?;:\n]/)[0].trim().split(/\s+/).pop())) return;
    add(s, s + m[2].length, "gram", "dative", m[2].replace(/die$/, "der / den").replace(/das$/, "dem"));
  });
  each(/(^|[^A-Za-zÄÖÜäöüß])((?:[Ff]ür|[Oo]hne|[Gg]egen|[Dd]urch) (?:dem|einem|meinem|unserem|Ihrem|ihrem|seinem|diesem))(?![A-Za-zäöüß])/g, (m, s) => add(s, s + m[2].length, "gram", "akk"));
  const gender = (arts, nouns, map) => each(new RegExp(`(^|[^${L}])((?:${arts}) (?:${LT_ADJ} )?${nouns})(?![${L}-])`, "g"), (m, s) => {
    // after a comma der/die/das is usually a relative pronoun ("ein Chef, der Verständnis hat")
    if (/^(der|die|das) /.test(m[2]) && /,\s*$/.test(text.slice(0, s))) return;
    // with an adjective the endings change too, so only the article is hinted then
    const a = m[2].split(" "), art = ltOwn(map, a[0]) || a[0]; add(s, s + m[2].length, "gram", "gender", a.length > 2 ? art + " …" : art + " " + a[1]);
  });
  gender("[Dd]as|[Dd]em|[Ee]in|[Ee]inen|[Ee]inem|[Dd]ieses|[Dd]iesen|[Kk]ein|[Kk]einen|Ihr|ihr|[Uu]nser|[Mm]ein|[Dd]ein", LT_FEM, { das: "die", Das: "Die", dem: "der", Dem: "Der", ein: "eine", Ein: "Eine", einen: "eine", einem: "einer", dieses: "diese", diesen: "diese", kein: "keine", keinen: "keine", Ihr: "Ihre", ihr: "ihre", unser: "unsere", Unser: "Unsere", mein: "meine", dein: "deine" });
  gender("[Dd]ie|[Ee]ine|[Ee]inen|[Dd]er|[Dd]iese", LT_NEUT, { die: "das", Die: "Das", eine: "ein", Eine: "Ein", einen: "ein", der: "das", diese: "dieses" });
  gender("[Dd]ie|[Dd]as|[Ee]ine|[Dd]ieses", LT_MASC, { die: "der / den", das: "der / den", Die: "Der", Das: "Der", eine: "ein / einen", Eine: "Ein", dieses: "dieser / diesen" });
  each(/(^|[.!?]\s+|\n\s*)((?:Leider|Deshalb|Deswegen|Außerdem|Danach|Dann|Heute|Morgen|Gestern|Natürlich|Selbstverständlich|Trotzdem|Daher|Darum|Zudem|Zunächst|Anschließend|Jetzt) (?:ich|wir|du|er|sie|es|man|Sie))(?![A-Za-zäöüß])/g,
    (m, s) => add(s, s + m[2].length, "gram", "v2"));
  each(/((?:,\s*|^|[.!?]\s+|\n\s*))((?:[Ww]eil|[Dd]ass|[Oo]bwohl|[Ww]enn|[Nn]achdem|[Bb]evor|[Oo]b|[Ff]alls|[Ss]obald|[Dd]amit) )/g, (m, s) => {
    const from = s + m[2].length;
    const clause = text.slice(from).split(/[,.!?;:\n]| und | oder | aber | denn /)[0];
    const parts = clause.trim().split(/\s+/);
    const i = parts.findIndex((w, n) => n >= 1 && LT_FINITE.has(w));
    if (i < 1 || i >= parts.length - 1 || LT_FINITE.has(parts[parts.length - 1])) return;
    // spoken answers have no commas, so only a verb right after the subject is safe to report
    if (cfg.kind === "speech" && i > 2) return;
    // a verb in second place is followed by an object or an adverb; "haben sollten" or "ist bzw. …" is not
    const next = parts[i + 1];
    if (!(LT_DET.has(next.toLowerCase()) || /^(nicht|kein|keine|keinen|sehr|noch|schon|leider|gerade|heute|morgen|viel|viele|zu|so|auch|immer|jetzt)$/.test(next) || /^[A-ZÄÖÜ]/.test(next))) return;
    const at = clause.indexOf(" " + parts[i] + " ");
    if (at >= 0) add(s, from + at + 1 + parts[i].length, "gram", "verbEnd");
  });
  each(/(^|[^A-Za-zÄÖÜäöüß])((?:besser|mehr|weniger|größer|kleiner|schneller|später|früher|länger|teurer|billiger|höher|anders|lieber) wie)(?![A-Za-zäöüß])/g, (m, s) => add(s, s + m[2].length, "gram", "als", m[2].replace(/wie$/, "als")));
  each(/((?:hoffen?|denken?|glauben?|finden?|weiß|wissen|versichern|bedauern|schade|sicher),? )(das)(?= (?:ich|du|er|sie|Sie|wir|ihr|es|unser|Ihre?) )/g, (m, s) => add(s, s + 3, "gram", "dass", "dass"));
  each(/(^|[^A-Za-zÄÖÜäöüß])([Ww]egen (?:dem|einem|meinem|Ihrem|unserem))(?![A-Za-zäöüß])/g, (m, s) => add(s, s + m[2].length, "style", "wegen", "wegen des / eines …"));
  for (const r of SP_RULES) {
    if (/придаточном/.test(r.hint)) continue; // covered by the clause rule above
    r.rx.lastIndex = 0;
    for (const m of text.matchAll(r.rx)) out.push({ s: m.index, e: m.index + m[0].length, type: "gram", hint: r.hint, fix: r.ex });
  }

  // register and style
  if (formal) {
    each(/(^|[^A-Za-zÄÖÜäöüß])([Dd]u|[Dd]ich|[Dd]ir|[Dd]ein(?:e|en|em|er)?)(?![A-Za-zäöüß-])/g, (m, s) => add(s, s + m[2].length, "style", "duForm", "Sie / Ihnen / Ihr"));
    each(/(^|[^A-Za-zÄÖÜäöüß])(Hallo|Hi|Hey|Tschüss|LG|MfG|VG|[Ss]uper|[Kk]rass|[Hh]alt|[Ee]cht|[Kk]ein Ding)(?![A-Za-zäöüß])/g, (m, s) => add(s, s + m[2].length, "style", "informal"));
  }
  each(/((?:^|[.!?]\s+)Ich [^.!?]*[.!?]\s+Ich [^.!?]*[.!?]\s+)(Ich)(?![A-Za-zäöüß])/g, (m, s) => add(s, s + 3, "style", "ichStart"));

  // one mark per place: the more serious kind wins
  out.sort((a, b) => LT_RANK[b.type] - LT_RANK[a.type] || a.s - b.s);
  const keep = [];
  for (const e of out) if (!keep.some(k => e.s < k.e && e.e > k.s)) keep.push(e);
  return keep.sort((a, b) => a.s - b.s);
}

// parts of the text type: {l: Russian label, st: ok|warn|bad, ex: German example}
function ltStructure(text, cfg) {
  const n = " " + norm(text) + " ", lines = text.split("\n").map(s => s.trim()).filter(Boolean);
  const has = (...xs) => xs.some(x => n.includes(norm(x)) && (x[0] !== " " || n.includes(" " + norm(x) + " ")));
  const first = lines[0] || "", end = text.trim().slice(-120);
  const greeted = /(grüße|grüßen|gruß)(?![a-zäöüß])/i.test(end);
  const signed = /(?:[Gg]rüße|[Gg]rüßen|[Gg]ruß)\s*,?\s+(?:(?:[Ii]hre?|[Dd]eine?|[Ee]uer|[Ee]ure)\s+)?[A-ZÄÖÜ][A-Za-zÄÖÜäöüß-]+[^\n]{0,40}$/.test(end);
  const row = (id, l, ok, ex, st) => ({ id, l, st: st || (ok ? "ok" : "bad"), ex });
  if (cfg.kind === "beschwerde") {
    const to = (cfg.task && cfg.task.to) || "";
    const [anr, name] = to.split(" ");
    const anrOk = /^sehr geehrte/i.test(first);
    const nameOk = name ? new RegExp(`^Sehr geehrte${anr === "Herr" ? "r Herr" : " Frau"} (?:\\S+ )?${name}`).test(first) : anrOk;
    const formalEnd = /(mit freundlichen grüßen|freundliche grüße|mit besten grüßen)/i.test(text);
    const sorry = has("entschuldig", "bedauer", "leid tut") || /tut (uns|mir) [^.!?]{0,30}leid(?![a-z])/i.test(text);
    return [
      row("anrede", "Обращение по фамилии", nameOk, name ? `Sehr geehrte${anr === "Herr" ? "r Herr" : " Frau"} ${name},` : "Sehr geehrte Frau …,", nameOk ? "ok" : anrOk || /^(liebe|guten tag)/i.test(first) ? "warn" : "bad"),
      row("bezug", "Благодарность и ссылка на письмо клиента", has("vielen dank für", "danke für", "herzlichen dank", "ihre e-mail", "ihre mail", "ihre nachricht", "ihr schreiben", "bezug", "ihre beschwerde"), "vielen Dank für Ihre E-Mail vom …"),
      row("sorry", "Извинение или сожаление", sorry, "Wir bedauern die entstandenen Unannehmlichkeiten sehr.", sorry ? "ok" : cfg.task && cfg.task.softSorry ? "warn" : "bad"),
      cfg.task && cfg.task.noReason ? null : row("reason", "Объяснение причины", has("weil", "grund", "aufgrund", "wegen", " da ", "ursache", "herausgestellt", "festgestellt"), "Der Grund dafür war, dass …"),
      row("solve", "Решение проблемы", has("wir werden", "ich werde", "wir bieten", "bieten wir", "selbstverständlich", "wir schicken", "senden wir", "liefern", "techniker", "lösung", "korrigier", "übernehmen wir", "wir übernehmen", "wir sorgen", "versichern"), "Selbstverständlich werden wir …"),
      row("close", "Заключительная вежливая фраза", has("wir hoffen", "ich hoffe", "freuen uns", "freue mich", "rückfragen", "verständnis", "zur verfügung", "bei fragen", "weitere gute zusammenarbeit", "würden uns freuen", "lassen sie uns wissen"), "Wir freuen uns auf eine weitere gute Zusammenarbeit."),
      row("greet", "Формула прощания", formalEnd, "Mit freundlichen Grüßen", formalEnd ? "ok" : greeted ? "warn" : "bad"),
      row("sign", "Имя после прощания", signed, "Mit freundlichen Grüßen\nMax Muster", signed ? "ok" : greeted ? "warn" : "bad"),
    ].filter(Boolean);
  }
  const topic = spKeys(cfg.topic || ""), ans = spWords(text), hit = topic.filter(k => spHas(ans, k));
  const need = Math.min(4, Math.ceil(topic.length * 0.25));
  const topicOk = hit.length >= need;
  return [
    row("anrede", "Обращение", /^(liebe|hallo|sehr geehrte|guten tag|hi\s|moin)/i.test(first), "Liebe Kolleginnen und Kollegen,"),
    row("intro", "Вступление: о чём идёт речь", has("gehört", "gelesen", "erfahren", "thema", "plant", "möchte", "vorschlag", "diskussion", "mitbekommen", "firma will", "geschäftsleitung"), "Ich habe gehört, dass unsere Firma plant, …"),
    row("topic", "Тема задания раскрыта", topicOk, topic.slice(0, 6).join(", "), topicOk ? "ok" : hit.length ? "warn" : "bad"),
    row("pro", "Аргумент «за»", has("einerseits", "vorteil", "positiv", "dafür", "gut finde", "finde es gut", "ist gut", "praktisch", "nützlich", "sinnvoll", "gute idee"), "Ein Vorteil ist, dass …"),
    row("contra", "Аргумент «против»", has("andererseits", "nachteil", "allerdings", "negativ", "dagegen", "problem", "aber", "jedoch", "schwierig"), "Andererseits muss man bedenken, dass …"),
    row("opinion", "Собственное мнение", has("meiner meinung", "ich finde", "ich denke", "ich glaube", "ich bin dafür", "ich bin dagegen", "aus meiner sicht", "persönlich", "ich halte", "meiner ansicht"), "Meiner Meinung nach …"),
    row("why", "Обоснование мнения", has("weil", "denn", " da ", "deshalb", "deswegen", "aus diesem grund", "darum", "daher"), "…, weil …"),
    row("close", "Предложение или вывод в конце", has("was denkt", "was denken", "wie seht", "wie sehen", "schlage vor", "vorschlagen", "zusammenfass", "abschließend", "zum schluss", "was haltet", "freue mich auf", "was meint", "insgesamt"), "Was denkt ihr darüber?"),
    row("greet", "Прощание и имя", signed, "Viele Grüße\nMax", signed ? "ok" : greeted ? "warn" : "bad"),
  ];
}

const LT_PTS = { beschwerde: [7, 5, 3, 0], forum: [14, 10.5, 5.5, 0] };
const LT_CRIT = [9, 7, 3.5, 0];
const LT_LV = ["A", "B", "C", "D"];

// the whole check; ltReport() draws it. cfg: {kind, id, target:[lo,hi], topic, known, rede}
function ltCheck(text, cfg) {
  const task = cfg.kind === "beschwerde" ? ltOwn(BW_TASKS, cfg.id) : null;
  const lex = ltLexicon();
  const ws = spWords(text), n = words(text);
  const raw = text.toLowerCase().match(/[a-zäöüß]{2,}/g) || [];
  const known = raw.length ? raw.filter(w => ltKnown(lex, w) || ltOwn(LT_UMLAUT, w)).length / raw.length : 0;
  const german = raw.length >= 5 && known >= 0.55;
  // a text copied from the customer's e-mail is not an answer
  const src = " " + spWords(cfg.known || "").join(" ") + " ";
  let copied = 0; for (let i = 0; i + 6 <= ws.length; i++) if (src.includes(" " + ws.slice(i, i + 6).join(" ") + " ")) copied++;
  const copy = ws.length >= 20 && copied / (ws.length - 5) > 0.4;

  const errs = ltErrors(text, { kind: cfg.kind, known: cfg.known });
  const struct = ltStructure(text, { kind: cfg.kind, task, topic: cfg.topic });
  const nt = " " + norm(text) + " ";
  // a keyword with a leading space must start a word, with a trailing space also end it
  const find = (a) => nt.includes((a[0] === " " ? " " : "") + norm(a) + (/ $/.test(a) ? " " : ""));
  const points = task ? task.points.map(p => { const hit = p.kw.filter(g => g.some(find)).length; return { l: p.l, st: hit === p.kw.length ? "ok" : hit ? "warn" : "bad" }; }) : [];
  const discount = !!(task && !task.discount && /rabatt|preisnachlass|gutschein|gutschrift/.test(nt));
  const mixed = cfg.kind === "forum" && /(^|[^A-Za-zäöüß])(ihr seid|ihr habt|euch|eure?[nmr]?|du|dich|dir)(?![A-Za-zäöüß])/i.test(text) && /[a-zäöüß,] (Sie|Ihnen)(?![A-Za-zäöüß])/.test(text);

  const flat = " " + ws.join(" ") + " ";
  const conn = SP_CONN.filter(c => flat.includes(" " + c + " "));
  const sub = (text.match(/(^|[^A-Za-zäöüß])(weil|dass|obwohl|wenn|damit|nachdem|bevor|ob|falls|sobald|sodass|während|indem)(?![A-Za-zäöüß])/gi) || []).length;
  const sents = text.split(/[.!?]+(?:\s+|$)|\n+/).map(s => s.trim()).filter(s => words(s) >= 3);
  const avg = sents.length ? Math.round(n / sents.length) : n;
  const paras = text.split("\n").filter(s => words(s) >= 6).length;
  const ttr = ws.length ? new Set(ws).size / ws.length : 0;
  const freq = Object.create(null); ws.forEach(w => { if ((w.length >= 4 && !SP_STOP.has(w)) || ltOwn(SP_SYN, w)) freq[w] = (freq[w] || 0) + 1; });
  const reps = Object.entries(freq).filter(([w, c]) => c >= (ltOwn(SP_SYN, w) ? 3 : 4)).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const rede = [...new Set((cfg.rede || []).filter(s => { const c = rmCore(s); return c && flat.includes(" " + c + " "); }))].slice(0, 8);

  const [lo, hi] = cfg.target;
  const val = (x) => x.st === "ok" ? 1 : x.st === "warn" ? 0.5 : 0;
  const share = (a) => a.length ? a.reduce((s, x) => s + val(x), 0) / a.length : 0;
  // I: content
  const ratio = points.length ? 0.65 * share(points) + 0.35 * share(struct) : share(struct);
  let i = ratio >= 0.85 ? 0 : ratio >= 0.65 ? 1 : ratio >= 0.4 ? 2 : 3;
  if (n < lo * 0.7) i = Math.max(i, 1);
  if (n < lo * 0.5) i = Math.max(i, 2);
  if (discount && i === 0) i = 1;
  if (copy) i = Math.max(i, 2);
  // II: coherence and register
  const style = errs.filter(e => e.type === "style").length;
  const two = (conn.length >= 5 ? 2 : conn.length >= 3 ? 1 : 0) + (paras >= 3 ? 2 : paras >= 2 ? 1 : 0) + (rede.length >= 3 ? 2 : rede.length >= 1 ? 1 : 0) - Math.min(3, style + (mixed ? 2 : 0));
  let ii = two >= 5 ? 0 : two >= 3 ? 1 : two >= 1 ? 2 : 3;
  // III: correctness, weighted errors per 100 words
  const weight = errs.reduce((s, e) => s + (e.type === "gram" || e.type === "orth" ? 1 : e.type === "punct" || e.type === "typo" ? 0.5 : 0), 0);
  const rate = n ? weight * 100 / n : 100;
  let iii = rate <= 2 ? 0 : rate <= 5 ? 1 : rate <= 10 ? 2 : 3;
  // IV: range of vocabulary and sentence building
  const four = (sub >= 4 ? 2 : sub >= 2 ? 1 : 0) + (ttr >= 0.55 ? 2 : ttr >= 0.42 ? 1 : 0) + (avg >= 10 && avg <= 24 ? 2 : avg >= 7 && avg <= 30 ? 1 : 0) - (reps.length >= 3 ? 1 : 0);
  let iv = four >= 5 ? 0 : four >= 3 ? 1 : four >= 2 ? 2 : 3;
  if (n < lo * 0.7) { ii = Math.max(ii, 2); iii = Math.max(iii, 1); iv = Math.max(iv, 2); }
  if (n < 30 || !german || ratio < 0.15) i = ii = iii = iv = 3;

  const mx = WMAX[cfg.kind];
  const inhalt = LT_PTS[cfg.kind][i];
  const sprache = Math.round((LT_CRIT[ii] + LT_CRIT[iii] + LT_CRIT[iv]) / 27 * mx.sprache * 2) / 2;
  const total = inhalt + sprache, max = mx.inhalt + mx.sprache;

  const todo = [];
  if (!german) todo.push("Это не похоже на связный немецкий текст.");
  if (copy) todo.push("Не переписывайте письмо клиента: ответьте своими словами.");
  if (n < lo) todo.push("Добавьте текст до нужного объёма.");
  if (n > hi + 60) todo.push("Сократите текст: на экзамене длинное письмо отнимает время и добавляет ошибки.");
  if (points.some(p => p.st !== "ok")) todo.push("Выполните все поручения руководителя.");
  if (discount) todo.push("Руководитель не просил о скидке: не предлагайте её.");
  if (struct.some(p => p.st !== "ok")) todo.push("Добавьте недостающие части письма.");
  if (errs.some(e => e.type !== "style")) todo.push("Исправьте подчёркнутые ошибки.");
  if (mixed) todo.push("Выберите один стиль обращения: ihr или Sie, и не смешивайте их.");
  if (style) todo.push("Проверьте стиль в отмеченных местах.");
  if (paras < 3) todo.push("Разделите текст на абзацы.");
  if (conn.length < 4 || sub < 2) todo.push("Свяжите предложения: weil, dass, deshalb, außerdem, trotzdem.");
  if (reps.length) todo.push("Замените повторы синонимами.");

  return { kind: cfg.kind, text, n, lo, hi, chars: text.length, charsNs: text.replace(/\s/g, "").length, sentences: sents.length, paras, avg, errs, struct, points, discount, mixed, conn, sub, reps, rede, german, copy,
    levels: [i, ii, iii, iv].map(x => LT_LV[x]), inhalt, sprache, total, max, todo };
}

// the learner's text with numbered coloured marks, and the matching list of corrections
function ltMarked(text, errs) {
  const view = h("div", { class: "letterview lt-view", lang: "de" }), marks = [], rows = [];
  let p = 0;
  errs.forEach((e, i) => {
    view.append(text.slice(p, e.s));
    marks[i] = h("mark", { class: "lt-" + e.type, title: e.fix, onclick: () => rows[i] && rows[i].scrollIntoView({ behavior: "smooth", block: "center" }) }, text.slice(e.s, e.e), h("sup", null, String(i + 1)));
    view.append(marks[i]); p = e.e;
  });
  view.append(text.slice(p));
  // a correction of spaces only would look identical on both sides: show them as ␣
  const pair = (e) => { const a = text.slice(e.s, e.e), b = e.fix; return b && a.replace(/\s/g, "") === b.replace(/\s/g, "") ? [a, b].map(x => x.replace(/\s/g, "␣")) : [a, b]; };
  const list = errs.length ? h("div", { class: "errlist" }, errs.map((e, i) => (rows[i] = h("div", { class: "err", onmouseenter: () => marks[i].classList.add("on"), onmouseleave: () => marks[i].classList.remove("on") },
    h("div", { class: "row" }, h("span", { class: "chip lt-" + e.type }, String(i + 1)), h("span", { class: "chip" }, LT_TYPE[e.type]),
      h("span", { lang: "de" }, h("s", null, pair(e)[0]), e.fix ? "  →  " : null, e.fix ? h("ins", null, pair(e)[1]) : null)),
    h("span", { class: "small muted" }, e.hint || LT_MSG[e.key]))))) : null;
  return { view, list };
}

function ltReport(d) {
  const chip = (st, t) => h("span", { class: "chip " + st }, t);
  const row = (st, mark, ...kids) => h("div", { class: "err sp-row" }, h("div", { class: "sp-line" }, chip(st, mark), h("div", { class: "grow" }, kids)));
  const sec = (title, ...kids) => h("div", { class: "stack" }, h("div", { class: "eyebrow" }, title), kids);
  const mark = (st) => st === "ok" ? "✓" : st === "warn" ? "~" : "✗";
  const lvSt = (l) => l === "A" || l === "B" ? "ok" : l === "C" ? "warn" : "bad";
  const pct = d.total / d.max;
  const marked = ltMarked(d.text, d.errs);
  const count = (t) => d.errs.filter(e => e.type === t).length;
  const crit = ["I · Выполнение задания", "II · Связность и оформление", "III · Грамматика и правописание", "IV · Словарный запас и предложения"];
  const stat = (v, l) => h("div", { class: "stat" }, h("div", { class: "v" }, String(v)), h("div", { class: "l" }, l));
  return h("div", { class: "card stack sp-report lt-report" },
    h("div", { class: "spread" }, h("h2", null, "Проверка письма без ИИ"), h("span", { class: "chip" }, "без ИИ · ориентировочно")),
    h("div", { class: "result" }, h("span", { class: "big" }, `${d.total}/${d.max}`), chip(pct >= .6 ? "ok" : pct >= .4 ? "warn" : "bad", pct >= .6 ? "на уровне сдачи" : "пока ниже 60%"),
      h("span", { class: "small muted", style: "flex:1;min-width:220px" }, "Проверка по правилам и словарю. Смысл и все возможные ошибки она не оценивает: экзаменатор может поставить другие баллы.")),
    h("div", { class: "crit" }, crit.map((c, i) => h("div", null, h("span", { class: "small muted" }, c), h("span", null, chip(lvSt(d.levels[i]), d.levels[i]))))),
    h("div", { class: "stats" }, stat(d.n, "слов"), stat(d.chars, "знаков с пробелами"), stat(d.charsNs, "знаков без пробелов"), stat(d.sentences, "предложений"), stat(d.paras, "абзацев")),
    h("p", { class: "small muted", style: "margin:0" }, h("span", null, "Цель по объёму в словах:"), ` ${d.lo}–${d.hi}`),
    d.todo.length ? sec("Что доработать", h("ul", { class: "lt-todo" }, d.todo.map(t => h("li", null, t)))) : null,
    sec("Ваш текст с пометками",
      h("div", { class: "row lt-legend" }, Object.keys(LT_TYPE).map(t => count(t) ? h("span", { class: "chip lt-" + t }, h("span", null, LT_TYPE[t]), " " + count(t)) : null), d.errs.length ? null : chip("ok", "Ошибок по правилам не найдено")),
      marked.view),
    marked.list,
    d.points.length ? sec("Поручения руководителя (по ключевым словам)", h("div", { class: "errlist" },
      d.points.map(x => row(x.st, mark(x.st), h("span", { lang: "de" }, x.l), x.st === "ok" ? null : h("div", { class: "small muted" }, x.st === "warn" ? "Пункт упомянут не полностью." : "Этот пункт не найден в письме."))),
      d.discount ? row("bad", "!", h("span", null, "Руководитель не просил о скидке: не предлагайте её.")) : null)) : null,
    sec("Структура", h("div", { class: "errlist" }, d.struct.map(x => row(x.st, mark(x.st), h("span", null, x.l), x.st === "ok" ? null : h("div", { class: "small muted", style: "white-space:pre-line" }, h("span", null, "Например:"), " ", h("span", { lang: "de" }, x.ex)))))),
    sec("Язык уровня B2", h("div", { class: "errlist" },
      row(d.conn.length >= 4 ? "ok" : "warn", String(d.conn.length), h("b", null, "Связки"), d.conn.length ? h("div", { class: "small", lang: "de" }, d.conn.join(", ")) : null),
      row(d.sub >= 3 ? "ok" : "warn", String(d.sub), h("b", null, "Придаточные предложения")),
      row(d.rede.length >= 3 ? "ok" : "warn", String(d.rede.length), h("b", null, "Redemittel"), d.rede.length ? h("div", { class: "small", lang: "de" }, d.rede.join(" · ")) : null),
      row(d.avg >= 10 && d.avg <= 24 ? "ok" : "warn", String(d.avg), h("span", null, "Слов в предложении в среднем")),
      d.reps.map(([w, c]) => row("warn", "×" + c, h("b", { lang: "de" }, w), ltOwn(SP_SYN, w) ? h("div", { class: "small muted" }, h("span", null, "Синонимы:"), " ", h("span", { lang: "de" }, SP_SYN[w])) : null)))));
}
/* ---------- virtual conversation partner for Sprechen without AI ----------
   A scripted partner in the browser: it leads through the task, asks again, objects, answers questions and at the end rates
   the learner by rules (content, interaction, grammar, vocabulary). No AI service is called. */

// Teil 1 per topic: k = word stems that show a point was covered, q = examiner questions (1B), talk = the colleague's part (1C), ans = the reply to a question
const PX_SP1 = {
  "SP1-1": { k: [["beruf", "arbeite", "ich bin", "ausbildung"], ["tag", "morgens", "uhr", "beginn", "danach", "feierabend"], ["gefällt", "spaß", "schwierig", "anstrengend", "mag", "stress"], ["zukunft", "möchte", "plane", "weiterbildung", "später", "ziel"]],
    q: ["Welche Eigenschaften braucht man in Ihrem Beruf?", "Würden Sie Ihren Beruf weiterempfehlen? Warum?"],
    talk: "Ich arbeite als Pflegekraft in einem Altenheim. Mein Dienst beginnt oft schon um sechs Uhr, und die Schichten wechseln jede Woche. Besonders gefällt mir der Kontakt mit den Menschen, aber der Personalmangel macht die Arbeit anstrengend.",
    ans: "Am schwierigsten finde ich die Nachtschichten, weil ich danach schlecht schlafe." },
  "SP1-2": { k: [["arbeite", "firma", "büro", "werkstatt", "betrieb", "arbeitsplatz"], ["gefällt", "mag", "toll", "angenehm", "gut"], ["ändern", "verbessern", "würde", "lieber", "wünsche"], ["atmosphäre", "team", "kollegen", "klima", "stimmung"]],
    q: ["Was brauchen Sie, um gut arbeiten zu können?", "Wie lösen Sie Konflikte in Ihrem Team?"],
    talk: "Ich arbeite in einem Großraumbüro mit zwölf Personen. Die Zusammenarbeit finde ich sehr angenehm, weil man schnell Hilfe bekommt. Leider ist es oft laut, deshalb würde ich gern ruhige Räume einrichten.",
    ans: "Wenn es zu laut ist, benutze ich Kopfhörer oder arbeite einen Tag zu Hause." },
  "SP1-3": { k: [["wichtig", "wissen", "neu", "entwickl"], ["kurs", "weiterbildung", "seminar", "schulung", "plane"], ["bezahl", "kosten", "arbeitgeber", "selbst", "jobcenter", "euro"], ["vorteil", "chance", "gehalt", "besser", "karriere"]],
    q: ["Sollte jeder Betrieb Weiterbildungen anbieten? Warum?", "Wie lernen Sie am liebsten: in einem Kurs oder allein?"],
    talk: "Ich habe letztes Jahr einen Computerkurs besucht. Der Kurs fand abends statt und dauerte drei Monate. Mein Arbeitgeber hat die Hälfte bezahlt, und jetzt arbeite ich viel schneller.",
    ans: "Die andere Hälfte habe ich selbst bezahlt, das waren ungefähr zweihundert Euro." },
  "SP1-4": { k: [["lieber", "allein", "team", "gern"], ["vorteil", "hilfe", "gemeinsam", "ideen", "unterstütz"], ["nachteil", "konflikt", "streit", "dauert", "schwierig", "problem"], ["beispiel", "erfahrung", "einmal", "bei uns", "letzte"]],
    q: ["Welche Rolle übernehmen Sie meistens in einem Team?", "Was tun Sie, wenn jemand im Team seine Aufgaben nicht erledigt?"],
    talk: "Ich arbeite lieber allein, weil ich mich dann besser konzentrieren kann. Bei Teamarbeit dauern Entscheidungen oft sehr lange. Trotzdem frage ich gern meine Kollegen, wenn ich ein Problem habe.",
    ans: "Wenn es eilt, entscheide ich selbst und informiere danach das Team." },
  "SP1-5": { k: [["homeoffice", "zu hause", "zuhause", "bedeutet"], ["vorteil", "spar", "flexib", "ruhe", "fahrzeit"], ["nachteil", "einsam", "kontakt", "ablenk", "fehl", "schwierig"], ["meinung", "finde", "denke", "glaube", "persönlich"]],
    q: ["Für welche Berufe ist Homeoffice nicht geeignet?", "Wie kann man im Homeoffice Arbeit und Privatleben trennen?"],
    talk: "In meiner Firma darf man zwei Tage pro Woche zu Hause arbeiten. Dadurch spare ich fast zwei Stunden Fahrzeit. Allerdings fehlen mir manchmal die Gespräche mit den Kollegen.",
    ans: "Deshalb treffen wir uns jeden Dienstag alle im Büro." },
  "SP1-6": { k: [["problem", "fehler", "schwierig", "passiert"], ["reagiert", "angerufen", "informiert", "gesprochen", "entschieden", "dann habe"], ["am ende", "schließlich", "gelöst", "ergebnis", "zum glück"], ["gelernt", "seitdem", "zukunft", "daraus"]],
    q: ["Würden Sie heute anders reagieren? Wie?", "Wer hat Ihnen bei dem Problem geholfen?"],
    talk: "Einmal habe ich eine Bestellung falsch eingegeben, und der Kunde bekam doppelt so viel Ware. Ich habe sofort meine Chefin informiert und den Kunden angerufen. Wir haben die Ware abgeholt, und seitdem prüfe ich jede Bestellung zweimal.",
    ans: "Zum Glück war der Kunde freundlich und hat sich sogar für den schnellen Anruf bedankt." },
  "SP1-7": { k: [["ausbildung", "studium", "schule", "studiert", "gelernt"], ["erste", "erfahrung", "praktikum", "angefangen"], ["weil", "interess", "entschieden", "spaß"], ["ziel", "zukunft", "möchte", "plane", "später"]],
    q: ["Wer hat Sie bei der Berufswahl unterstützt?", "Welchen Beruf wollten Sie als Kind haben?"],
    talk: "Nach der Schule habe ich zuerst ein Praktikum in einer Werkstatt gemacht. Dort habe ich gemerkt, dass ich gern mit den Händen arbeite. Danach habe ich eine Ausbildung zum Mechatroniker begonnen.",
    ans: "Die Ausbildung hat dreieinhalb Jahre gedauert." },
  "SP1-8": { k: [["gefahr", "unfall", "verletz", "risiko", "gefährlich"], ["regel", "vorschrift", "schutz", "helm", "schulung"], ["verantwort", "chef", "arbeitgeber", "zuständig", "beauftragte"], ["jeder", "selbst", "aufpassen", "vorsichtig", "achten"]],
    q: ["Was würden Sie tun, wenn ein Kollege keine Schutzkleidung trägt?", "Haben Sie schon einmal einen Arbeitsunfall erlebt?"],
    talk: "In unserem Lager müssen alle Sicherheitsschuhe und Warnwesten tragen. Einmal im Jahr gibt es eine Sicherheitsschulung. Ich finde, dass jeder selbst aufpassen muss, aber die Firma sollte die Ausrüstung bezahlen.",
    ans: "Ja, bei uns bezahlt die Firma die Schuhe und die Westen." },
  "SP1-9": { k: [["branche", "firma", "betrieb", "unternehmen", "arbeitgeber"], ["produkt", "dienstleistung", "verkauf", "herstell", "biete"], ["abteilung", "buchhaltung", "lager", "personal", "produktion"], ["besonder", "bekannt", "groß", "klein", "seit"]],
    q: ["Warum haben Sie sich für diesen Arbeitgeber entschieden?", "Was könnte Ihr Arbeitgeber verbessern?"],
    talk: "Mein Arbeitgeber ist ein Familienunternehmen, das Möbel herstellt. Wir haben eine Produktion, ein Lager und eine kleine Verkaufsabteilung. Das Besondere ist, dass wir nur Holz aus der Region verwenden.",
    ans: "Insgesamt arbeiten bei uns ungefähr sechzig Leute." },
  "SP1-10": { k: [["sicher", "vertrag", "befristet"], ["lohn", "gehalt", "verdien", "geld", "bezahl"], ["karriere", "aufstieg", "chance", "beförder", "weiterbildung"], ["kommunikation", "besprechung", "informier", "gespräch"], ["beispiel", "erfahrung", "bei uns", "einmal", "früher"]],
    q: ["Was ist Ihnen wichtiger: ein sicherer Arbeitsplatz oder ein hohes Gehalt?", "Wie erfahren Sie wichtige Neuigkeiten in Ihrer Firma?"],
    talk: "Für mich ist die Kommunikation in der Firma besonders wichtig. Bei meiner früheren Stelle haben wir Änderungen oft zu spät erfahren. Jetzt gibt es jede Woche eine kurze Besprechung, und alle können Fragen stellen.",
    ans: "Die Besprechung dauert nur fünfzehn Minuten, deshalb kommen alle gern." },
  "SP1-11": { k: [["zuerst", "danach", "schule", "ausbildung", "praktikum", "stelle"], ["eltern", "mutter", "vater", "lehrer", "freund", "person", "onkel", "tante"], ["motiv", "interess", "spaß", "wollte"], ["folge", "heute", "dadurch", "deshalb", "ergebnis"]],
    q: ["Würden Sie heute denselben Beruf wählen?", "Welchen Rat geben Sie jungen Menschen bei der Berufswahl?"],
    talk: "Meine Tante war Köchin, und ich durfte ihr oft helfen. Deshalb habe ich nach der Schule eine Ausbildung in einem Restaurant gemacht. Die Arbeitszeiten sind schwierig, aber ich bereue meine Entscheidung nicht.",
    ans: "Am meisten motiviert mich, wenn die Gäste zufrieden sind." },
  "SP1-12": { k: [["vorbild", "mutter", "vater", "lehrer", "chef", "freund", "onkel", "tante", "oma", "opa"], ["eigenschaft", "geduld", "ehrlich", "fleißig", "freundlich", "mutig", "hilfsbereit", "zuverlässig"], ["einfluss", "gelernt", "beeinflusst", "seitdem", "motiviert"]],
    q: ["Was würde Ihr Vorbild zu Ihrer heutigen Arbeit sagen?", "Können Sie ein Beispiel erzählen, in dem Ihnen diese Person geholfen hat?"],
    talk: "Mein Vorbild ist meine frühere Ausbilderin. Sie war sehr geduldig und hat jeden Fehler ruhig erklärt. Durch sie habe ich gelernt, keine Angst vor Fragen zu haben.",
    ans: "Wir schreiben uns noch heute jedes Jahr zu Weihnachten." },
  "SP1-13": { k: [["stellenanzeige", "internet", "angebot", "suche", "portal", "jobcenter", "agentur", "zeitung"], ["kontakt", "angerufen", "anrufen", "geschrieben", "messe"], ["bewerbung", "lebenslauf", "zeugnis", "gespräch", "anschreiben", "unterlagen"]],
    q: ["Was war bei Ihrer Arbeitssuche am schwierigsten?", "Welche Rolle spielen persönliche Kontakte bei der Suche?"],
    talk: "Ich habe meine letzte Stelle über eine Bekannte gefunden. Zuerst habe ich in der Firma angerufen und gefragt, ob sie jemanden suchen. Danach habe ich meinen Lebenslauf per E-Mail geschickt und wurde zum Gespräch eingeladen.",
    ans: "Die Einladung kam schon nach einer Woche." },
  "SP1-14": { k: [["beruf", "stelle", "firma", "beworben"], ["vorbereit", "informiert", "gelesen", "geübt", "recherch"], ["kleidung", "anzug", "hemd", "bluse", "angezogen", "getragen"], ["frage", "stärke", "schwäche", "gefragt"]],
    q: ["Welche Frage sollte man selbst im Gespräch stellen?", "Wie gehen Sie mit Nervosität um?"],
    talk: "Vor meinem Gespräch habe ich die Internetseite der Firma genau gelesen. Ich habe eine saubere Jeans und ein Hemd getragen, weil es eine Werkstatt war. Die schwierigste Frage war, was meine Schwächen sind.",
    ans: "Ich habe ehrlich gesagt, dass ich manchmal zu ungeduldig bin, aber daran arbeite." },
  "SP1-15": { k: [["dienstleistung", "angebot", "biete", "service", "merkmal"], ["kunde", "nutzen", "hilft", "spart", "bequem"], ["vorteil", "nachteil", "teuer", "günstig"], ["erfolg", "beliebt", "nachfrage", "zufrieden", "bewertung"]],
    q: ["Wie könnte man diese Dienstleistung noch verbessern?", "Wie gewinnt man dafür neue Kunden?"],
    talk: "Ich möchte über einen Lieferservice für ältere Menschen sprechen. Die Kunden bestellen am Telefon, und wir bringen die Einkäufe bis in die Küche. Das ist sehr praktisch, aber die Fahrten kosten viel Zeit.",
    ans: "Die Lieferung kostet fünf Euro, ab fünfzig Euro Einkauf ist sie kostenlos." },
  "SP1-16": { k: [["produkt", "dienstleistung", "idee", "anbieten", "verkaufen", "eröffnen", "gründen"], ["besonder", "anders", "neu", "vorteil", "einzigartig"], ["zielgruppe", "kunden", "familien", "studenten", "senioren", "menschen"]],
    q: ["Wie würden Sie Ihre Idee finanzieren?", "Welche Risiken sehen Sie bei Ihrer Idee?"],
    talk: "Meine Geschäftsidee ist ein kleines Café mit einer Fahrradwerkstatt. Während man Kaffee trinkt, wird das Rad repariert. Meine Zielgruppe sind vor allem Pendler und Studierende.",
    ans: "Am Anfang würde ich allein arbeiten und nur an Wochentagen öffnen." },
};

// Teil 3 per task: open, then for every point [question, the partner's own idea, an objection]
const PX_SP3 = {
  "SP3-1": { open: "Hast du schon gesehen? Im Lager sind kleine Tierchen im Mehl. Damit können wir heute nicht backen, und wir haben viele Vorbestellungen!", p: [
    ["Wie sollen wir die Chefin oder den Chef erreichen?", "Ich könnte sofort auf dem Handy anrufen und alles kurz erklären.", "Und wenn niemand ans Telefon geht?"],
    ["Wie informieren wir die Kundinnen und Kunden, und was bieten wir ihnen an?", "Wir könnten alle anrufen und eine Abholung am nächsten Tag mit einem kleinen Rabatt anbieten.", "Manche brauchen den Kuchen aber unbedingt heute. Was dann?"],
    ["Was machen wir jetzt mit dem Lager?", "Das befallene Mehl müssen wir entsorgen und alle Regale gründlich reinigen.", "Reicht Putzen wirklich aus, oder brauchen wir einen Schädlingsbekämpfer?"],
    ["Woher bekommen wir neues Mehl, und wo lagern wir es?", "Wir könnten beim Großhändler bestellen und das Mehl in dicht verschlossenen Behältern lagern.", "Der Großhändler liefert vielleicht erst morgen. Hast du eine andere Idee?"]] },
  "SP3-2": { open: "Nächsten Monat kommt unser wichtiger Kunde aus dem Ausland für vier Tage, und wir sollen alles organisieren.", p: [
    ["Wo soll unser Gast übernachten?", "Ich würde ein ruhiges Hotel in der Nähe der Firma buchen.", "Die guten Hotels sind oft teuer. Passt das ins Budget?"],
    ["Wie holen wir den Gast ab?", "Jemand aus unserem Team könnte ihn mit dem Firmenwagen am Flughafen abholen.", "Und wenn der Flug Verspätung hat?"],
    ["Wen soll er bei uns treffen?", "Er sollte die Geschäftsführung, die Produktionsleitung und unser Projektteam kennenlernen.", "Die Geschäftsführung hat aber sehr wenig Zeit. Wie lösen wir das?"],
    ["Was zeigen wir ihm, und was planen wir am Abend?", "Wir könnten eine Betriebsführung machen und abends in einem typischen Restaurant essen.", "Vielleicht ist er abends sehr müde. Ist das nicht zu viel Programm?"]] },
  "SP3-3": { open: "Unsere Kollegin ist heute schon wieder zu spät gekommen, und zu zweit schaffen wir die Arbeit kaum. Wir müssen etwas tun.", p: [
    ["Was sollen wir wegen der Kollegin machen?", "Wir sollten in Ruhe mit ihr sprechen und nach den Gründen fragen.", "Wir haben doch schon oft mit ihr geredet. Bringt das noch etwas?"],
    ["Wie sprechen wir das Problem bei der Chefin oder beim Chef an?", "Wir könnten um einen kurzen Termin bitten und sachlich erklären, wie oft das passiert.", "Ich möchte aber nicht, dass sie ihre Stelle verliert. Wie siehst du das?"],
    ["Wie reagieren wir kurzfristig, wenn sie morgen wieder fehlt?", "Wir bereiten am Vorabend mehr vor und rufen sie rechtzeitig an.", "Dann müssen wir aber länger bleiben. Ist das fair?"],
    ["Wie können wir den Arbeitsablauf umorganisieren?", "Wer zuerst kommt, beginnt mit dem Teig, und die zweite Person übernimmt später den Verkauf.", "Und wenn sie auch zu der späteren Zeit nicht pünktlich ist?"],
    ["Was sollten wir langfristig ändern?", "Vielleicht passt ein anderer Dienstplan besser zu ihrer Situation.", "Würde die Chefin so einen Plan überhaupt erlauben?"]] },
  "SP3-4": { open: "Es sind schon wieder mehrere Leute krank, und das mitten in der Vorweihnachtszeit. In den Abteilungen fehlt überall Personal.", p: [
    ["Wie bekommen wir zusätzliches Personal?", "Wir könnten Aushilfen einstellen oder bei einer Zeitarbeitsfirma anfragen.", "Neue Leute müssen wir aber erst einarbeiten. Schaffen wir das?"],
    ["Sollen wir die Öffnungszeiten ändern?", "Wir könnten morgens eine Stunde später öffnen.", "Dann verlieren wir vielleicht Kunden, oder?"],
    ["Wie gehen wir mit den Überstunden um?", "Wer freiwillig länger bleibt, bekommt einen Zuschlag oder später freie Tage.", "Viele Kollegen sind jetzt schon erschöpft. Was machen wir mit ihnen?"],
    ["Brauchen wir eine Urlaubssperre?", "Bis Weihnachten sollten möglichst keine neuen Urlaube genehmigt werden.", "Einige haben ihren Urlaub schon gebucht. Was sagen wir ihnen?"],
    ["Sollten wir eine Abteilung schließen?", "Wir könnten wenig besuchte Abteilungen für ein paar Tage zusammenlegen.", "Das gefällt der Geschäftsleitung bestimmt nicht. Hast du ein gutes Argument?"],
    ["Wie bedanken wir uns bei den Mitarbeitern?", "Nach Weihnachten könnten wir ein gemeinsames Essen organisieren oder Gutscheine verteilen.", "Dafür braucht man Geld. Gibt es auch eine günstige Idee?"]] },
  "SP3-5": { open: "Hast du es gehört? Die Umzugsfirma ist insolvent, und unser Umzug ist schon nächsten Monat.", p: [
    ["Wie finden wir andere Umzugsfirmen?", "Wir sollten sofort im Internet suchen und mehrere Angebote vergleichen.", "So kurzfristig sind viele Firmen ausgebucht. Was dann?"],
    ["Wie könnten wir den Umzug anders organisieren?", "Wir könnten in Etappen umziehen und einen Transporter mieten.", "Und wer soll in dieser Zeit die normale Arbeit machen?"],
    ["Wer könnte uns helfen?", "Vielleicht helfen Kollegen am Wochenende, wenn sie dafür freie Tage bekommen.", "Schwere Möbel und Computer kann aber nicht jeder tragen, oder?"],
    ["Müssen wir den Vermieter kontaktieren?", "Ja, wir fragen, ob wir die alten Räume eine Woche länger nutzen können.", "Vielleicht ziehen dort schon neue Mieter ein. Was machen wir dann?"],
    ["Können wir Schadenersatz verlangen?", "Unsere Rechtsabteilung sollte prüfen, ob wir die Anzahlung zurückbekommen.", "Bei einer insolventen Firma ist das schwierig. Lohnt sich der Aufwand?"]] },
  "SP3-6": { open: "Der Kühlraum ist ausgefallen, und bei dieser Hitze werden die Lebensmittel schnell schlecht!", p: [
    ["Was machen wir mit dem Kühlraum, und wen rufen wir an?", "Wir rufen sofort den Kundendienst an und informieren die Küchenleitung.", "Der Techniker kommt vielleicht erst morgen. Und jetzt?"],
    ["Was ist mit den verdorbenen Lebensmitteln, und woher bekommen wir Ersatz?", "Die schlechten Sachen werfen wir weg und bestellen beim Großmarkt nach.", "Das wird teuer. Wer bezahlt das?"],
    ["Wie verwenden wir die anderen Lebensmittel?", "Wir kochen heute ein Menü aus den Zutaten, die schnell verbraucht werden müssen.", "Ist das nicht gefährlich, wenn die Kühlung unterbrochen war?"],
    ["Welche Möglichkeiten zum Kühlen gibt es langfristig?", "Wir könnten ein zweites Kühlgerät anschaffen und einen Wartungsvertrag abschließen.", "Die Geschäftsleitung will sparen. Wie überzeugen wir sie?"]] },
  "SP3-7": { open: "Der Backofen ist kaputt! Wir können nichts backen, und gleich kommen die ersten Kunden.", p: [
    ["Was tun wir zuerst?", "Zuerst prüfen wir die Sicherung und informieren die Chefin.", "Die Sicherung ist in Ordnung. Was jetzt?"],
    ["Öffnen wir den Laden heute trotzdem?", "Ja, wir öffnen und erklären den Kunden die Situation mit einem Schild.", "Aber was sollen wir ohne frisches Brot verkaufen?"],
    ["Wen rufen wir an?", "Wir rufen den Kundendienst für den Ofen an und fragen nach einem Notdienst.", "Der Notdienst ist sehr teuer. Dürfen wir das allein entscheiden?"],
    ["Was können wir heute verkaufen?", "Wir verkaufen Getränke und Gebäck, das wir bei einer anderen Bäckerei holen.", "Wird uns eine andere Bäckerei überhaupt helfen?"],
    ["Was machen wir mit den Preisen?", "Wir behalten die normalen Preise und geben am Nachmittag etwas Rabatt.", "Dann verdienen wir heute fast nichts. Ist das in Ordnung?"],
    ["Welche andere Handwerksfirma könnten wir langfristig beauftragen?", "Wir sollten eine Firma in der Nähe suchen, die schnell kommen kann.", "Wir haben aber einen Vertrag mit der alten Firma. Was tun?"]] },
  "SP3-8": { open: "Schau mal, das ist doch das falsche Möbelstück! Der Kunde hat etwas ganz anderes bestellt.", p: [
    ["Wer ist deiner Meinung nach dafür verantwortlich?", "Wahrscheinlich ist im Lager beim Verladen ein Fehler passiert.", "Vielleicht stand aber die falsche Nummer auf dem Lieferschein. Wie prüfen wir das?"],
    ["Wen müssen wir jetzt informieren?", "Wir rufen unsere Zentrale an und erklären, was passiert ist.", "Dort ist gerade besetzt. Wen könnten wir noch erreichen?"],
    ["Wann kann das richtige Möbelstück kommen, und was bieten wir dem Kunden an?", "Wir könnten die Lieferung diese Woche nachholen und einen Preisnachlass anbieten.", "Der Kunde ist sehr verärgert. Wie beruhigen wir ihn?"],
    ["Wer übernimmt die Kosten für die zweite Lieferung?", "Wenn es unser Fehler ist, sollte unsere Firma die Kosten tragen.", "Und wenn der Fehler beim Hersteller liegt?"]] },
  "SP3-9": { open: "Wir haben einen Wasserschaden, und die große Veranstaltung heute Abend muss ausfallen.", p: [
    ["Wie finden wir schnell Handwerker?", "Wir rufen einen Notdienst an und fragen den Vermieter nach seiner Firma.", "Und wenn heute niemand Zeit hat?"],
    ["Wie informieren wir die Gäste, und was bieten wir ihnen an?", "Wir rufen den Veranstalter an und schlagen einen neuen Termin mit einem Rabatt vor.", "Vielleicht wollen die Gäste ihr Geld zurück. Wie reagieren wir?"],
    ["Was machen wir mit den eingekauften Lebensmitteln?", "Wir könnten sie einfrieren oder an die Tafel spenden.", "Nicht alles kann man einfrieren. Hast du noch eine Idee?"],
    ["Wie erreichen wir die Aushilfskräfte?", "Wir schreiben sofort in unsere Gruppe und rufen alle an, die nicht antworten.", "Müssen wir sie trotzdem bezahlen?"]] },
  "SP3-10": { open: "Das Mittagessen ist schon wieder zu spät und kalt angekommen. Die Bewohner beschweren sich.", p: [
    ["Wie können wir die Lieferzeit ändern?", "Wir könnten eine frühere Lieferzeit vereinbaren und schriftlich festhalten.", "Der Fahrer sagt, er steht oft im Stau. Was nun?"],
    ["Wie wärmen wir das Essen auf?", "Wir erwärmen es in der Küche auf der Station in kleinen Portionen.", "Dafür haben wir kaum Personal. Wer soll das machen?"],
    ["Wie kontaktieren wir den Lieferanten, und was fordern wir?", "Wir schreiben eine E-Mail und fordern pünktliches, warmes Essen oder einen Preisnachlass.", "Und wenn er auf unsere E-Mail nicht reagiert?"],
    ["Wie finden wir langfristig einen neuen Lieferanten?", "Wir holen Angebote ein und machen ein Probeessen mit den Bewohnern.", "Ein neuer Lieferant ist vielleicht teurer. Welche Argumente haben wir?"]] },
  "SP3-11": { open: "Die Salben und Öle sind nicht geliefert worden, und unser Terminkalender ist heute voll.", p: [
    ["Wo könnten wir die Produkte kurzfristig kaufen?", "Wir fragen in der Krankenhausapotheke oder in einer Apotheke in der Nähe.", "Dort ist es teurer. Dürfen wir das so einfach?"],
    ["Was machen wir mit den Terminen, und wie erreichen wir die Patienten?", "Wir rufen die Patienten an und verschieben nur die Behandlungen, die ohne Öl nicht gehen.", "Einige Patienten sind schon unterwegs. Was sagen wir ihnen?"],
    ["Wie kontaktieren wir den Lieferanten, und was verlangen wir?", "Wir rufen sofort an und verlangen eine Expresslieferung ohne Zusatzkosten.", "Der Lieferant sagt, die Ware ist ausverkauft. Und jetzt?"],
    ["Wie finden wir langfristig einen neuen Lieferanten?", "Wir vergleichen Angebote und fragen andere Abteilungen nach Empfehlungen.", "Das entscheidet doch der Einkauf. Wie überzeugen wir ihn?"]] },
  "SP3-12": { open: "Heute haben wir schon wieder zwei Buchungen für dasselbe Zimmer. So kann das nicht weitergehen.", p: [
    ["Was tun wir bei einer Doppelbuchung?", "Wir entschuldigen uns und prüfen sofort, welches Zimmer noch frei ist.", "Und wenn das ganze Hotel voll ist?"],
    ["Was bieten wir den Gästen an?", "Wir bieten ein besseres Zimmer, ein kostenloses Frühstück oder einen Preisnachlass an.", "Der Gast möchte aber unbedingt in diesem Zimmer bleiben. Wie reagierst du?"],
    ["Wie organisieren wir sofort Ersatz?", "Wir rufen ein Partnerhotel in der Nähe an und bezahlen das Taxi.", "Das kostet das Hotel viel Geld. Muss das sein?"],
    ["Wie kontrollieren wir die nächsten Buchungen?", "Wir gehen jeden Morgen die Reservierungen der nächsten Tage durch.", "Wer hat morgens dafür Zeit?"],
    ["Wie können wir das in Zukunft vermeiden?", "Wir sollten ein Buchungssystem nutzen, das alle Portale automatisch abgleicht.", "So ein System ist teuer. Wie überzeugen wir die Direktion?"]] },
  "SP3-13": { open: "Die Lieferung ist da, aber alle Schoko-Hasen sind beim Transport zerbrochen!", p: [
    ["Was machen wir mit den zerbrochenen Hasen?", "Wir könnten die Schokolade günstig als Bruchschokolade verkaufen.", "Darf man das überhaupt, wenn die Verpackung beschädigt ist?"],
    ["Wie informieren wir die Kunden, und was bieten wir ihnen an?", "Wir hängen ein Schild auf und bieten andere Ostersüßigkeiten günstiger an.", "Viele wollen aber genau diese Hasen. Was sagen wir ihnen?"],
    ["Wie kontaktieren wir den Lieferanten, und was fordern wir?", "Wir schicken Fotos per E-Mail und fordern eine neue Lieferung oder unser Geld zurück.", "Bis Ostern ist wenig Zeit. Was, wenn er nicht rechtzeitig liefern kann?"],
    ["Bestellen wir nächstes Jahr wieder beim selben Lieferanten?", "Wir sollten eine bessere Verpackung verlangen oder andere Angebote einholen.", "Die Kunden lieben gerade diese Marke. Ist ein Wechsel eine gute Idee?"]] },
  "SP3-14": { open: "Die Schreibwaren aus dem Prospekt sind nicht gekommen, und die Kunden fragen schon danach.", p: [
    ["Wie beruhigen wir die Kunden, und was bieten wir ihnen an?", "Wir entschuldigen uns und bieten an, die Ware zum Aktionspreis zu reservieren.", "Die Schule beginnt aber morgen. Was dann?"],
    ["Wie kontaktieren wir den Lieferanten, und was verlangen wir?", "Ich rufe sofort an und verlange eine Lieferung bis morgen früh.", "Und wenn er sagt, dass das nicht möglich ist?"],
    ["Sollten wir langfristig den Lieferanten wechseln?", "Wenn das noch einmal passiert, sollten wir andere Angebote prüfen.", "Er ist aber sehr günstig. Was ist wichtiger?"]] },
  "SP3-15": { open: "Schau mal nach draußen! Durch den Eisregen ist der Parkplatz so glatt, dass unsere Kunden nicht wegfahren können.", p: [
    ["Sollen wir den Winterdienst informieren?", "Ja, ich rufe sofort an und bitte darum, den Parkplatz zu streuen.", "Der Winterdienst hat heute viel zu tun. Was, wenn er erst in einigen Stunden kommt?"],
    ["Wie beruhigen wir die Kunden?", "Wir informieren sie mit einer Durchsage und sagen, dass wir uns kümmern.", "Manche haben es sehr eilig und sind nervös. Was sagst du ihnen?"],
    ["Was können wir den Kunden anbieten?", "Wir bieten kostenlose heiße Getränke und eine Sitzecke an.", "Einige Kinder werden ungeduldig. Hast du eine Idee für sie?"],
    ["Was können wir selbst tun?", "Wir streuen Sand auf den Weg vom Eingang zum Parkplatz.", "Dabei könnte jemand von uns stürzen. Wie passen wir auf?"],
    ["Brauchen wir Erste Hilfe?", "Wir sollten den Verbandskasten holen und nachsehen, ob jemand gestürzt ist.", "Eine Kundin sagt, ihr Bein tut sehr weh. Was machst du?"]] },
  "SP3-16": { open: "Schon wieder eine Beschwerde: Die neuen Transportboxen gehen auf, und das Essen kommt kalt an.", p: [
    ["Wie transportieren wir die Ware kurzfristig?", "Wir benutzen vorerst die alten Boxen oder sichern die neuen mit einem Gurt.", "Die alten Boxen reichen nicht für alle Fahrer. Was machen wir?"],
    ["Wie kontaktieren wir die Kunden, und was bieten wir ihnen an?", "Wir rufen an, entschuldigen uns und schenken ihnen bei der nächsten Bestellung ein Getränk.", "Einige verlangen ihr Geld zurück. Was meinst du dazu?"],
    ["Was verlangen wir vom Hersteller?", "Wir reklamieren die Boxen und verlangen Ersatz oder eine Erstattung.", "Und wenn der Hersteller behauptet, dass wir sie falsch benutzen?"],
    ["Welche anderen Transportboxen sollten wir langfristig nehmen?", "Wir sollten Boxen mit einem stabilen Verschluss testen, bevor wir viele kaufen.", "Gute Boxen sind teuer. Lohnt sich das?"]] },
  "SP3-17": { open: "Der Bauernhof hat wieder nicht pünktlich geliefert, und wir brauchen das Gemüse für heute Mittag.", p: [
    ["Was machen wir, wenn heute kein Obst und Gemüse kommt?", "Wir ändern die Speisekarte und kochen Gerichte mit unseren Vorräten.", "Einige Gäste haben aber bestimmte Gerichte vorbestellt. Wie erklären wir das?"],
    ["Wie bekommen wir heute Ersatz?", "Eine Person fährt zum Wochenmarkt und kauft das Nötigste.", "Dann fehlt uns jemand in der Küche. Ist das machbar?"],
    ["Wie kontaktieren wir den Lieferanten, und was fordern wir?", "Wir rufen den Bauern an und vereinbaren feste Lieferzeiten.", "Das haben wir schon einmal besprochen. Was fordern wir diesmal?"],
    ["Bei welchem Lieferanten bestellen wir langfristig?", "Wir könnten zusätzlich mit einem zweiten Hof oder einem Händler arbeiten.", "Unsere Gäste schätzen die regionale Qualität. Wie sichern wir sie?"]] },
};

// what the learner did in one contribution
function pxAnalyze(text) {
  const lex = ltLexicon();
  const raw = text.toLowerCase().match(/[a-zäöüß]{2,}/g) || [];
  const share = raw.length ? raw.filter(w => ltKnown(lex, w) || ltOwn(LT_UMLAUT, w)).length / raw.length : 0;
  const n = words(text);
  const t = " " + spWords(text).join(" ") + " "; // lower case, ä → ae, no punctuation: speech recognition has none anyway
  const is = (rx) => rx.test(t);
  return {
    text, n,
    german: share >= 0.6 && !/[Ѐ-ӿ؀-ۿ]/.test(text),
    help: n <= 12 && is(/ (wie bitte|noch ?mal|noch einmal|wiederholen|nicht verstanden|verstehe (ich )?(das |die frage )?nicht|was bedeutet|was heisst|langsamer) /),
    question: /\?/.test(text) || is(/ (und du|und bei (dir|ihnen)|und was|was (meinst|denkst|sagst|machst) du|was (meinen|denken|machen) sie|wie (siehst|findest) du|wie (sehen|finden) sie|(hast|bist|kennst|magst|machst|kannst|willst) du) /) || /(^ | und )(haben|sind|machen|moegen|koennen) sie /.test(t),
    proposal: is(/ (ich schlage|ich wuerde|wir koennten|wir koennen|wir sollten|wir muessen|wie waere es|was haeltst du|lass uns|am besten|meine idee|vielleicht (koennen|koennten|sollten)|ich (kann|koennte|uebernehme|rufe|mache|schreibe|kuemmere|frage|informiere)|wir (rufen|machen|schreiben|bestellen|fragen|informieren|bieten|suchen|kaufen|holen)) /),
    agree: /^ (ja|genau|stimmt|einverstanden|gern|natuerlich|klar|okay|ok|richtig|super|perfekt) /.test(t) || is(/ (gute idee|so machen wir|deiner meinung|ihrer meinung|du hast recht|sie haben recht|klingt gut|bin dafuer|das ist gut) /),
    disagree: is(/ (nein|nicht sicher|glaube ich nicht|sehe ich anders|aber|allerdings|zwar|lieber nicht|keine gute idee|bin dagegen) /),
    reason: is(/ (weil|denn|deshalb|deswegen|damit|naemlich|da|sonst|darum|daher) /),
    react: is(/ (toll|schoen|interessant|wirklich|klingt|super|cool|ach so|das kenne ich|oh|prima|spannend|schade) /),
    bye: is(/ (tschuess|bis spaeter|bis bald|bis morgen|schoenen tag|schoenes wochenende|auf wiedersehen|wir sehen uns|hat mich gefreut|nettes gespraech|mach s gut) /),
    closing: is(/ (aufmerksamkeit|noch fragen|das war (es|alles|meine)|damit bin ich (fertig|am ende)) /),
    example: is(/ (zum beispiel|beispielsweise|bei mir|bei uns|ich selbst|aus erfahrung|neulich|letztes jahr|letzte woche|einmal habe|frueher) /),
    conclusion: is(/ (am besten|kompromiss|einigen wir uns|so machen wir|zusammenfassend|insgesamt|am ende|ich wuerde|wir koennten|wir sollten|wie waere es|vorschlag|schlage|deshalb|also) /),
  };
}
const pxHas = (text, stems) => { const t = " " + spWords(text).join(" ") + " "; return stems.some(s => { const k = spWords(s).join(" "); return k && t.includes(k.includes(" ") || k.length < 5 ? " " + k : k); }); };

const PX_ACK = { proposal: ["Gute Idee!", "Das klingt vernünftig.", "Ja, das könnte funktionieren."], disagree: ["Da hast du vielleicht recht.", "Okay, ich verstehe deine Bedenken."], agree: ["Schön, dass du das auch so siehst.", "Gut, da sind wir uns einig."], other: ["Aha, verstehe.", "In Ordnung.", "Okay."] };

// the script of one conversation; start() and reply() return {msgs, done}
function pxEngine(part, it) {
  const turns = [];
  // Teil 2 speaks from the sample talk of the topic: the opening opinion, then the objection written for the partner
  const sie = part === "sp1" || (part === "sp2" && /\bstehen Sie\b/.test(it.situation));
  const sc = part === "sp1" ? PX_SP1[it.id] : part === "sp3" ? PX_SP3[it.id] : null;
  let done = false, step = null, queue = [], hints = 0, rot = 0, last = [], objections = 0, whys = 0;
  const pick = (a) => a[rot++ % a.length];
  const out = (msgs) => { last = msgs; return { msgs, done }; };
  const enter = (before = []) => {
    step = queue.shift() || null;
    if (!step) { done = true; return out(before); }
    return out([...before, ...step.say]);
  };
  const retryText = sie ? "Entschuldigung, das habe ich nicht verstanden. Können Sie das bitte auf Deutsch sagen?" : "Entschuldigung, das habe ich nicht verstanden. Kannst du das bitte auf Deutsch sagen?";

  if (part === "sp3") {
    sc.p.forEach(([q, idea, but], i) => queue.push({ kind: "point", i, say: [i === 0 ? "Fangen wir an. " + q : pick(["Nächster Punkt: ", "Weiter: ", "Und noch etwas: "]) + q], q, idea, but }));
    queue.push({ kind: "summary", say: ["Ich glaube, wir haben alles besprochen. Kannst du kurz zusammenfassen, was wir jetzt machen?"] });
  } else if (part === "sp2") {
    // two long contributions of the learner: the own opinion, then the answer to the objection with a conclusion
    [it.model[0].t, it.counter].forEach((say, i) => queue.push({ kind: "point", i, say: [say] }));
  } else {
    queue.push({ kind: "pres", say: [`Guten Tag. Bitte halten Sie jetzt Ihre Präsentation zum Thema „${it.title}“. Sie haben etwa zwei Minuten. Sagen Sie am Ende: „Vielen Dank für Ihre Aufmerksamkeit.“`] });
  }

  // after the presentation: questions (a point that was missed first), then the colleague's part
  function afterPres() {
    const text = turns.filter(t => t.kind === "pres").map(t => t.a.text).join(" ");
    const missed = it.points.findIndex((p, i) => !pxHas(text, sc.k[i] || spKeys(p)));
    const qs = (missed >= 0 ? [`Über den Punkt „${it.points[missed]}“ haben Sie wenig gesagt. Können Sie das noch ergänzen?`] : []).concat(sc.q);
    queue = qs.map((q, i) => ({ kind: "question", i, say: [i === 0 ? "Vielen Dank für Ihre Präsentation. Ich habe ein paar Fragen. " + q : "Danke. " + q], q }));
    queue.push({ kind: "aspect", say: ["Danke. Jetzt hören Sie bitte Ihrer Kollegin zu.", `„${sc.talk}“`, "Fassen Sie kurz zusammen, was Ihre Kollegin gesagt hat, und stellen Sie ihr eine Frage."] });
    return enter();
  }

  function reply(text) {
    if (done || !step) return out([]);
    const a = pxAnalyze(text);
    if (!a.german || (a.n < 2 && !a.agree && !a.bye)) {
      turns.push({ kind: "unclear", i: step.i, a });
      if (!step.retried) { step.retried = true; return out([retryText]); }
      return step.kind === "pres" ? afterPres() : enter();
    }
    if (a.help && !step.helped) {
      step.helped = true; turns.push({ kind: "help", i: step.i, a });
      const again = step.kind === "aspect" ? `„${sc.talk}“` : step.q || step.say[step.say.length - 1];
      return out([(sie ? "Natürlich, ich wiederhole: " : "Klar, ich wiederhole: ") + again]);
    }
    turns.push({ kind: step.kind, i: step.i, a, extra: step.extra });

    if (step.kind === "pres") {
      const total = turns.filter(t => t.kind === "pres").reduce((s, t) => s + t.a.n, 0);
      return a.closing || total >= 170 ? afterPres() : out(["Mhm, ja. Erzählen Sie ruhig weiter."]);
    }
    if (step.kind === "question") {
      if (a.n < 10 && !step.extra) { step.extra = "more"; return out(["Können Sie das genauer erklären oder ein Beispiel nennen?"]); }
      return enter();
    }
    if (step.kind === "aspect") {
      if (!a.question && !step.extra) { step.extra = "ask"; return out(["Möchten Sie Ihrer Kollegin noch eine Frage stellen?"]); }
      const asks = turns.some(t => t.kind === "aspect" && t.a.question);
      queue = [];
      return enter([...(asks ? ["Gute Frage! " + sc.ans] : []), "Vielen Dank. Damit ist Teil 1 beendet."]);
    }
    if (part === "sp2") {
      // one follow-up if the contribution is too short for this exam part
      if (!step.extra && a.n < (step.i === 0 ? 25 : 12)) {
        step.extra = "more";
        return out([step.i === 0
          ? (sie ? "Erzählen Sie ruhig noch mehr: Warum sehen Sie das so? Haben Sie ein Beispiel?" : "Erzähl ruhig noch mehr: Warum siehst du das so? Hast du ein Beispiel?")
          : (sie ? "Und wie könnte man das Ihrer Meinung nach lösen?" : "Und wie könnte man das deiner Meinung nach lösen?")]);
      }
      if (step.i === 0) return enter([a.disagree ? (sie ? "Interessant, Sie sehen das also etwas anders." : "Interessant, du siehst das also etwas anders.") : "Das kann ich nachvollziehen."]);
      const answer = a.question ? "Gute Frage, darüber muss ich selbst noch nachdenken." : a.proposal ? "Das klingt nach einem guten Vorschlag." : "Gut, darüber denke ich noch einmal nach.";
      return enter([answer + (sie ? " Vielen Dank, das war ein interessantes Gespräch!" : " Danke dir, das war ein interessantes Gespräch!")]);
    }
    // Teil 3
    if (step.kind === "summary") return enter(["Perfekt, so machen wir es. Danke dir!"]);
    if (!step.extra) {
      if (a.n < 7 && !a.question) { step.extra = "more"; return out(["Kannst du das genauer erklären? Wie genau stellst du dir das vor?"]); }
      if (a.question && !a.proposal) { step.extra = "idea"; return out([`Ich hätte eine Idee: ${step.idea} Was hältst du davon?`]); }
      if (step.i % 2 === 1 && objections < 3) { step.extra = "but"; objections++; return out(["Hm. " + step.but]); }
      if (!a.reason && whys < 2) { step.extra = "why"; whys++; return out(["Und warum findest du das am besten?"]); }
    }
    const ack = step.extra === "but" ? (a.reason ? "Das überzeugt mich." : "Gut, probieren wir es so.") : pick(PX_ACK[a.proposal ? "proposal" : a.agree ? "agree" : a.disagree ? "disagree" : "other"]);
    const add = step.extra !== "idea" && step.i % 2 === 0 ? [`Ich würde noch ergänzen: ${step.idea}`] : [];
    return enter([ack, ...add]);
  }

  // Redemittel that fit the current moment; in training also an example sentence
  function hint(example) {
    hints++;
    const g = (k, i) => SP_REDE[k][i].items;
    if (!step) return { phrases: [], ex: "" };
    if (part === "sp3") {
      const phrases = step.kind === "summary" ? g("sp3", 2) : step.extra === "but" ? g("sp3", 1) : g("sp3", 0);
      return { phrases, ex: example && step.idea ? step.idea : "" };
    }
    if (part === "sp2") {
      // first turn: react and give an opinion; second turn: answer the objection and conclude
      const phrases = step.i === 0 ? [...g("sp2", 1).slice(0, 3), ...g("sp2", 0)] : [...g("sp2", 2).slice(0, 3), ...g("sp2", 3)];
      const line = it.model.filter(s => s.who === "B")[step.i];
      return { phrases, ex: example && line ? line.t : "" };
    }
    if (step.kind === "pres") return { phrases: [...g("sp1", 0).slice(0, 3), ...g("sp1", 3)], ex: example && it.model[0] ? it.model[0].t : "" };
    if (step.kind === "aspect") return { phrases: ["Meine Kollegin hat erzählt, dass …", "Wenn ich richtig verstanden habe, …", "Ich hätte noch eine Frage: …"], ex: "" };
    return { phrases: g("sp1", 4), ex: "" };
  }

  return {
    part, it, turns,
    start: () => enter(part === "sp3" ? [sc.open] : []),
    reply, hint,
    finishPresentation: () => step && step.kind === "pres" && turns.some(t => t.kind === "pres") ? afterPres() : null,
    stepKind: () => step && step.kind,
    last: () => last,
    done: () => done,
    report: () => pxRate(part, it, turns, hints),
  };
}

const PX_LV = ["A", "B", "C", "D"];
const PX_PTS = { "1A": [5, 3.5, 2, 0], "1B": [5, 3.5, 2, 0], "1C": [2, 1.5, 1, 0], "2": [8, 6, 3, 0], "3": [10, 7.5, 4, 0] };
const PX_CRIT = [10, 7.5, 4, 0];
const pxLevel = (r) => r >= 0.8 ? 0 : r >= 0.6 ? 1 : r >= 0.35 ? 2 : 3;

// criteria II–IV over all contributions of the learner
function pxLanguage(texts, hints = 0) {
  const turns = texts.map(pxAnalyze), good = turns.filter(t => t.german);
  const all = good.map(t => t.text).join(". ");
  const ws = spWords(all), n = ws.length;
  const flat = " " + ws.join(" ") + " ";
  const conn = SP_CONN.filter(c => flat.includes(" " + c + " "));
  const sub = (" " + all + " ").match(/\s(weil|dass|obwohl|wenn|damit|nachdem|bevor|ob|falls|sobald|sodass|während|indem)(?=\s)/gi) || [];
  const share = turns.length ? good.length / turns.length : 0;
  const avg = good.length ? n / good.length : 0;
  const longest = good.reduce((m, t) => Math.max(m, t.n), 0);
  const ttr = n ? new Set(ws).size / n : 0;
  const errors = good.map(t => ({ text: t.text, errs: ltErrors(t.text, { kind: "speech" }).filter(e => e.type === "gram") })).filter(x => x.errs.length);
  const count = errors.reduce((s, x) => s + x.errs.length, 0);
  const rate = n ? count * 100 / n : 100;
  const step = (v, a, b) => v >= a ? 2 : v >= b ? 1 : 0;
  const lvl = (p) => p >= 5 ? 0 : p >= 3 ? 1 : p >= 2 ? 2 : 3;
  let ii = lvl(step(avg, 12, 7) + step(conn.length, 4, 2) + step(share, 0.9, 0.7) - (hints > 3 ? 1 : 0));
  let iii = rate <= 1.5 ? 0 : rate <= 3.5 ? 1 : rate <= 7 ? 2 : 3;
  let iv = lvl(step(sub.length, 4, 2) + step(ttr, 0.5, 0.38) + step(longest, 20, 12));
  // too little speech proves little
  if (n < 80) { ii = Math.max(ii, 1); iii = Math.max(iii, 1); iv = Math.max(iv, 2); }
  if (n < 40) { ii = Math.max(ii, 2); iii = Math.max(iii, 2); }
  if (n < 20 || share < 0.5) ii = iii = iv = 3;
  const lv = [ii, iii, iv];
  return { levels: lv.map(x => PX_LV[x]), pts: lv.map(x => PX_CRIT[x]), sum: lv.reduce((s, x) => s + PX_CRIT[x], 0), words: n, conn, sub: sub.length, errors };
}

// criterion I per Teil, from what happened in the conversation
function pxRate(part, it, turns, hints) {
  const good = (k) => turns.filter(t => t.a.german && (!k || t.kind === k));
  const sum = (a) => a.reduce((s, t) => s + t.a.n, 0);
  const cnt = (a, f) => a.filter(t => t.a[f]).length;
  const st = (v, ok, warn) => v >= ok ? "ok" : v >= warn ? "warn" : "bad";
  const item = (id, title, ratio, spoken, checks) => {
    let l = pxLevel(ratio);
    if (spoken < 25 && id !== "1C") l = Math.max(l, 2);
    if (spoken < 8) l = 3;
    return { id, title, level: PX_LV[l], pts: PX_PTS[id][l], max: PX_PTS[id][0], checks };
  };
  const items = [];
  if (part === "sp1") {
    const sc = PX_SP1[it.id];
    const pres = good("pres"), text = pres.map(t => t.a.text).join(" "), n = sum(pres);
    const covered = it.points.filter((p, i) => pxHas(text, sc.k[i] || spKeys(p))).length / it.points.length;
    const intro = /(vorstellen|präsentation|gegliedert|thema|zuerst|ich möchte|heute)/i.test(text.slice(0, 300));
    const end = /(aufmerksamkeit|zum schluss|abschließend|zusammenfass|noch fragen)/i.test(text);
    items.push(item("1A", "Презентация", 0.4 * covered + 0.4 * Math.min(1, n / 130) + (intro ? 0.1 : 0) + (end ? 0.1 : 0), n, [
      ["Раскрыты все пункты презентации", st(covered, 0.99, 0.5)], ["Объём около двух минут речи", st(n, 120, 70)], ["Есть вступление с планом", intro ? "ok" : "bad"], ["Есть заключение и благодарность", end ? "ok" : "bad"]]));
    const q = good("question"), groups = {};
    q.forEach(t => { const g = groups[t.i] || (groups[t.i] = { n: 0, reason: false }); g.n += t.a.n; g.reason = g.reason || t.a.reason; });
    const qs = Object.values(groups);
    const askedQ = Math.max(sc.q.length, qs.length);
    const full = qs.reduce((s, g) => s + (g.n >= 15 ? 1 : g.n >= 7 ? 0.5 : 0), 0) / askedQ;
    const why = qs.filter(g => g.reason).length / askedQ;
    items.push(item("1B", "Ответы на вопросы", 0.8 * full + 0.2 * Math.min(1, why * 2), sum(q), [["Ответы на вопросы развёрнутые", st(full, 0.8, 0.4)], ["Ответы с обоснованием", st(why, 0.5, 0.2)]]));
    const asp = good("aspect"), said = asp.map(t => t.a.text).join(" ");
    const keys = spKeys(sc.talk), hit = keys.filter(k => spHas(spWords(said), k)).length;
    const asks = asp.some(t => t.a.question);
    const own = Math.min(1, hit / 4);
    items.push(item("1C", "Аспект из выступления партнёра", 0.5 * own + 0.3 * (asks ? 1 : 0) + 0.2 * Math.min(1, sum(asp) / 20), sum(asp), [["Аспект из выступления пересказан своими словами", st(hit, 3, 1)], ["Задан вопрос по теме", asks ? "ok" : "bad"]]));
  } else {
    const mine = good(), n = sum(mine);
    const per = {};
    good("point").forEach(t => { per[t.i] = (per[t.i] || 0) + t.a.n; });
    if (part === "sp2") {
      const first = mine.filter(t => t.i === 0), second = mine.filter(t => t.i === 1);
      const n0 = per[0] || 0, n1 = per[1] || 0;
      const opinion = n0 >= 35 ? 1 : n0 >= 20 ? 0.6 : n0 >= 10 ? 0.3 : 0;
      const answer = n1 >= 20 ? 1 : n1 >= 10 ? 0.6 : n1 >= 5 ? 0.3 : 0;
      const reason = cnt(first, "reason") > 0, example = cnt(first, "example") > 0;
      const reacted = n1 >= 10 && second.some(t => t.a.agree || t.a.disagree || t.a.react);
      const concluded = n1 >= 8 && cnt(second, "conclusion") > 0;
      // a talk without an answer to the objection stays at C; a very short opinion cannot earn an A
      const cap = !answer ? 0.59 : opinion < 0.6 ? 0.79 : 1;
      items.push(item("2", "Разговор с коллегой", Math.min(cap, 0.35 * opinion + 0.25 * answer + (reason ? 0.09 : 0) + (example ? 0.06 : 0) + (reacted ? 0.1 : 0) + (concluded ? 0.15 : 0)), n, [
        ["Своё мнение изложено развёрнуто", st(n0, 35, 20)], ["Мнение подкреплено причиной и примером", reason && example ? "ok" : reason || example ? "warn" : "bad"],
        ["Есть ответ на возражение собеседника", reacted && n1 >= 20 ? "ok" : n1 >= 10 ? "warn" : "bad"], ["Есть вывод или предложение", concluded ? "ok" : "bad"]]));
    } else {
      const full = Object.values(per).reduce((s, v) => s + (v >= 10 ? 1 : v >= 5 ? 0.5 : 0), 0) / PX_SP3[it.id].p.length;
      // the other signals cannot make up for skipped points: A needs most of them, B at least half
      const cap = full >= 0.75 ? 1 : full >= 0.5 ? 0.79 : 0.59;
      const pr = cnt(mine, "proposal"), re = mine.filter(t => t.a.agree || t.a.disagree).length, why = cnt(mine, "reason");
      const agreed = good("summary").some(t => t.a.n >= 5);
      items.push(item("3", "Поиск решения", Math.min(cap, 0.5 * full + 0.2 * Math.min(1, pr / 3) + 0.12 * Math.min(1, re / 2) + 0.1 * Math.min(1, why / 2) + (agreed ? 0.08 : 0)), n, [
        ["Обсуждены все пункты", st(full, 0.8, 0.4)], ["Есть собственные предложения", st(pr, 3, 1)], ["Есть реакция на идеи и возражения партнёра", st(re, 2, 1)], ["Предложения обоснованы", st(why, 2, 1)], ["Достигнута договорённость", agreed ? "ok" : "bad"]]));
    }
  }
  const lang = pxLanguage(turns.map(t => t.a.text), hints);
  const pts = items.reduce((s, x) => s + x.pts, 0), max = items.reduce((s, x) => s + x.max, 0);
  const pct = Math.round(100 * (0.5 * pts / max + 0.5 * lang.sum / 30));
  return { part, items, lang, pts, max, pct, hints, texts: turns.map(t => t.a.text) };
}

function pxReport(d) {
  const chip = (st, t) => h("span", { class: "chip " + st }, t);
  const lvSt = (l) => l === "A" || l === "B" ? "ok" : l === "C" ? "warn" : "bad";
  const sec = (title, ...kids) => h("div", { class: "stack" }, h("div", { class: "eyebrow" }, title), kids);
  const crit = ["II · Беглость и взаимодействие", "III · Грамматика", "IV · Словарный запас и предложения"];
  const verdict = d.pct >= 75 ? ["ok", "Знаний достаточно: уверенный ответ"] : d.pct >= 60 ? ["ok", "Знаний достаточно для сдачи этой части"] : d.pct >= 45 ? ["warn", "Пока на грани: потренируйтесь ещё"] : ["bad", "Пока недостаточно для сдачи"];
  const stat = (v, l) => h("div", { class: "stat" }, h("div", { class: "v" }, String(v)), h("div", { class: "l" }, l));
  const checks = d.items.flatMap(x => x.checks);
  return h("div", { class: "card stack sp-report px-report" },
    h("div", { class: "spread" }, h("h2", null, "Оценка разговора без ИИ"), h("span", { class: "chip" }, "без ИИ · ориентировочно")),
    h("div", { class: "result" }, h("span", { class: "big" }, d.pct + "%"), chip(verdict[0], verdict[1]),
      h("span", { class: "small muted", style: "flex:1;min-width:220px" }, "Оценка по правилам: произношение и смысл ответов она не проверяет. Экзаменатор может поставить другие баллы.")),
    h("div", { class: "crit" },
      d.items.map(x => h("div", null, h("span", { class: "small muted" }, h("b", null, x.id), " · ", h("span", null, x.title)), h("span", null, chip(lvSt(x.level), x.level), " ", h("b", { class: "mono" }, `${x.pts} / ${x.max}`)))),
      crit.map((c, i) => h("div", null, h("span", { class: "small muted" }, c), h("span", null, chip(lvSt(d.lang.levels[i]), d.lang.levels[i]))))),
    h("div", { class: "stats" }, stat(d.lang.words, "слов по-немецки"), stat(d.lang.conn.length, "разных связок"), stat(d.lang.sub, "придаточных"), stat(d.hints, "подсказок")),
    sec("Что получилось и что доработать", h("div", { class: "errlist" }, checks.map(([l, s]) => h("div", { class: "err sp-row" }, h("div", { class: "sp-line" }, chip(s, s === "ok" ? "✓" : s === "warn" ? "~" : "✗"), h("div", { class: "grow" }, h("span", null, l))))))),
    d.lang.errors.length ? sec("Ошибки в ваших репликах", h("div", { class: "stack" }, d.lang.errors.slice(0, 8).map(x => { const m = ltMarked(x.text, x.errs); return h("div", { class: "stack", style: "gap:6px" }, m.view, m.list); })))
      : sec("Ошибки в ваших репликах", h("div", null, chip("ok", "Ошибок по правилам не найдено"))));
}

// the chat window; cfg: {part, it, exam, onDone(report), onLeave(fn)}
function partnerTalk(cfg) {
  const { part, it } = cfg;
  const name = part === "sp1" ? "Экзаменатор (виртуальный)" : "Собеседник (виртуальный)";
  const voice = "f"; // in Teil 2 the partner is speaker A of the sample talk
  const about = part === "sp2"
    ? "Отвечайте голосом или текстом, по-немецки. Сначала своё мнение высказывает собеседник, вы отвечаете развёрнуто, затем отвечаете на возражение и подводите итог. В конце будет оценка."
    : "Отвечайте голосом или текстом, по-немецки. Собеседник идёт по пунктам задания, переспрашивает и возражает по готовому сценарию, а в конце оценивает разговор.";
  const chat = h("div", { class: "chat", "aria-live": "polite" });
  const box = h("textarea", { class: "in", id: "px-in-" + it.id, rows: part === "sp3" ? 3 : 5, lang: "de", spellcheck: "false", placeholder: "Sagen oder schreiben Sie Ihre Antwort auf Deutsch…" });
  const mic = dictation(box, { compact: true });
  const hintBox = h("div", { class: "note info px-hint", hidden: true, lang: "de" });
  const fb = h("div", { class: "stack" });
  const autoSpeak = h("input", { type: "checkbox", id: "px-voice-" + it.id, checked: store.get("spVoice", true) });
  autoSpeak.onchange = () => store.set("spVoice", autoSpeak.checked);
  let engine = null, finished = false;
  const bubble = (who, text) => { const m = h("div", { class: "msg " + (who === "me" ? "me" : "cl") }, h("span", { class: "who" }, who === "me" ? "Вы" : name), h("span", { lang: "de" }, text)); chat.append(m); return m; };
  const say = (msgs) => { if (autoSpeak.checked && msgs.length) speakText(msgs.join(" "), voice); };
  const show = (r) => {
    if (!r) return;
    r.msgs.forEach(m => bubble("cl", m));
    presBtn.hidden = engine.stepKind() !== "pres";
    say(r.msgs);
    if (r.done) finish();
  };
  const send = () => {
    mic.stop();
    const v = box.value.trim();
    if (!v || !engine || finished) return;
    bubble("me", v); box.value = ""; hintBox.hidden = true;
    show(engine.reply(v));
    if (!finished) chat.lastChild && chat.lastChild.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  function finish() {
    if (finished || !engine) return;
    mic.stop(); finished = true; area.hidden = true; againBtn.hidden = false;
    if (!engine.turns.length) { fb.replaceChildren(h("div", { class: "note" }, "Вы ещё ничего не сказали, поэтому оценивать нечего.")); return; }
    const d = engine.report();
    fb.replaceChildren(pxReport(d));
    cfg.onDone && cfg.onDone(d);
  }
  const start = () => {
    engine = pxEngine(part, it); finished = false;
    chat.replaceChildren(); fb.replaceChildren(); box.value = ""; hintBox.hidden = true;
    startBtn.hidden = true; againBtn.hidden = true; area.hidden = false;
    show(engine.start());
  };
  const startBtn = h("button", { class: "btn primary", onclick: start }, "Начать разговор");
  const againBtn = h("button", { class: "btn", hidden: true, onclick: start }, "Начать заново");
  const sendBtn = h("button", { class: "btn primary", onclick: send }, "Отправить");
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(); });
  const presBtn = h("button", { class: "btn", hidden: true, onclick: () => {
    if (box.value.trim()) send();
    if (engine && engine.stepKind() === "pres") show(engine.finishPresentation());
  } }, "Я закончил(а) презентацию");
  const hintBtn = h("button", { class: "btn", onclick: () => {
    if (!engine) return;
    const x = engine.hint(!cfg.exam);
    hintBox.hidden = !x.phrases.length;
    hintBox.textContent = x.phrases.join("\n") + (x.ex ? "\n\nZum Beispiel: " + x.ex : "");
  } }, "Подсказка");
  const repeatBtn = h("button", { class: "btn ghost", onclick: () => engine && speakText(engine.last().join(" "), voice) }, "🔊 Повторить");
  const endBtn = h("button", { class: "btn ghost", onclick: () => { if (box.value.trim()) send(); finish(); } }, "Завершить и оценить");
  const area = h("div", { class: "stack", hidden: true }, hintBox, mic.el, box, h("div", { class: "row" }, sendBtn, presBtn, hintBtn, repeatBtn, endBtn, h("span", { class: "small muted" }, "Ctrl+Enter — отправить")));
  // leaving the part of the mock exam: count what was said, without starting new audio
  if (cfg.onLeave) cfg.onLeave(() => {
    if (!engine || finished) return;
    if (box.value.trim()) engine.reply(box.value.trim());
    if (engine.turns.length) finish();
  });
  return h("div", { class: "card stack px-talk" },
    h("div", { class: "spread" }, h("h3", null, "Виртуальный собеседник (без ИИ)"), h("label", { class: "row small", for: "px-voice-" + it.id }, autoSpeak, "озвучивать ответы")),
    h("p", { class: "small muted", style: "margin:0" }, about),
    h("div", { class: "row" }, startBtn, againBtn), chat, area, fb);
}

/* ---------- «Учить наизусть»: all texts to learn in one place ---------- */
const SRC_FILE = () => null;
const SRC_CLAUDE = () => null;

function copyBtn(getText) {
  const b = h("button", { class: "btn small" }, "Копировать");
  b.onclick = () => { try { navigator.clipboard.writeText(getText()); b.textContent = "Скопировано"; setTimeout(() => { b.textContent = "Копировать"; }, 1400); } catch (e) { b.textContent = "Не вышло"; } };
  return b;
}
function learnText(title, text, opts) {
  const o = opts || {};
  const segs = [{ who: "", t: text.replace(/\s*\n+\s*/g, " "), g: o.g || "f" }];
  return h("div", { class: "stack learnbox" },
    h("div", { class: "letterview" }, text),
    h("div", { class: "row" }, copyBtn(() => text), o.noAudio ? null : makePlayer(segs, { title })));
}
function learnDialog(title, segs) {
  const text = segs.map(s => (s.who ? s.who + ": " : "") + s.t).join("\n");
  // with translations the transcript under the player is the one place to read: German, translation on demand
  const translated = segs.some(s => s.tr);
  return h("div", { class: "stack learnbox" },
    translated ? null : h("div", { class: "letterview" }, text),
    h("div", { class: "row" }, copyBtn(() => text)),
    audioBlock(title, segs, "learn"));
}
// a section entry that builds its content when it is first opened (a hundred audio players at once would be slow)
function lazyAcc(summary, build) {
  const body = h("div", { class: "stack", style: "margin-top:12px" });
  const el = h("details", { class: "card learnacc" }, h("summary", null, h("span", { class: "grow" }, summary)), body);
  el.addEventListener("toggle", () => { if (el.open && !body.firstChild) body.append(...build()); });
  return el;
}
const acc = (summary, chips, ...body) => h("details", { class: "card learnacc" }, h("summary", null, h("span", { class: "grow" }, summary), chips || null), h("div", { class: "stack", style: "margin-top:12px" }, body));
const rmList = (arr, open) => arr.map((g, i) => h("details", { class: "rm", open: i < open }, h("summary", null, g.h), h("ul", null, g.items.map(s => h("li", null, s)))));

// full Redemittel lists of the collection: German phrase + Russian translation (DB.RM, built in extra_build.py)
const rmPairs = (arr, open) => (arr || []).map((g, i) => h("details", { class: "rm", open: i < open }, h("summary", null, g.h + " · " + g.hr),
  h("ul", null, g.items.map(x => h("li", { style: "white-space:pre-line" }, x.tag ? h("div", { class: "small", style: "opacity:.7" }, x.tag) : null, h("div", null, x.de), h("div", { class: "small", style: "opacity:.75" }, x.ru))))));

function viewLearn() {
  const secs = [];
  const sec = (id, title, lead, ...kids) => { secs.push([id, title]); return h("section", { class: "stack", id: "learn-" + id }, h("h2", null, title), lead ? h("p", { class: "lead", style: "margin:0" }, lead) : null, kids); };

  const letters = sec("b", "Ответ на жалобу (Beschwerde, №21)",
    "Образцы писем для заучивания. Дословно заученный текст могут посчитать копипастой. Учите структуру и фразы, а в письме пишите своими словами и только то, о чём просил шеф.",
    DB.B.filter(b => b.models && b.models.length).map(b => acc(`Вариант ${String(b.v)} · ${b.topic || ""}`, SRC_FILE(),
      h("div", { class: "eyebrow" }, "Задание шефа"), h("div", { class: "letterview" }, (b.chef || []).join("\n")),
      b.models.map((m, i) => h("div", { class: "stack" }, h("div", { class: "eyebrow" }, "Образец письма" + (b.models.length > 1 ? " " + (i + 1) : "")), learnText(`Образец ${b.v}`, Array.isArray(m) ? m.join("\n") : m))))));

  const forum = sec("f", "Форум (Forumsbeitrag, №58)",
    "Порядок: приветствие, вступление, аргументы за, аргументы против, ваше мнение, имя. Одним абзацем, один стиль (Sie или du), не смешивать.",
    acc("Образец с шаблоном (тема «фитнес-зал»)", SRC_FILE(), learnText("Образец форума", DB.F_MODEL)),
    rmList(REDEMITTEL.forum, 1),
    h("div", { class: "eyebrow" }, "Redemittel · немецкий + перевод"), rmPairs(DB.RM && DB.RM.forum, 0),
    acc(`Все темы форума (${DB.F.length})`, SRC_FILE(), h("ol", { class: "small", style: "margin:0;padding-left:22px" }, DB.F.map(f => h("li", null, h("b", null, f.title), " — " + f.desc)))));

  const notes = sec("n", "Telefonnotiz (№42–45)",
    "Файл советует учить только суть: имя, телефон, 2–4 пункта и что нужно сделать. Детали (имена, цвета, числа) на экзамене могут меняться, поэтому слушайте внимательно.",
    h("div", { class: "card tw" }, h("table", { class: "score" },
      h("tr", null, h("th", null, "Кто"), h("th", null, "Тема"), h("th", null, "Что запомнить"), h("th", null, "Что сделать")),
      DB.N.map(n => h("tr", null, h("td", null, n.who + (n.phone ? " · " + n.phone : "")), h("td", null, n.type), h("td", null, h("ul", { style: "margin:0;padding-left:16px" }, (n.info || []).map(i => h("li", null, i.t)))), h("td", null, n.todo))))));

  const rede = sec("r", "Redemittel (готовые фразы)",
    "Свои собственные фразы запоминаются лучше всего, но эти покрывают структуру каждой части.",
    h("div", { class: "grid2" },
      h("div", { class: "card stack" }, h("div", { class: "eyebrow" }, "Beschwerde · ответ клиенту"), rmList(REDEMITTEL.beschwerde, 1), h("div", { class: "eyebrow" }, "Redemittel · немецкий + перевод"), rmPairs(DB.RM && DB.RM.beschwerde, 0)),
      [["sp1", "Sprechen Teil 1 · презентация"], ["sp2", "Sprechen Teil 2 · Smalltalk"], ["sp3", "Sprechen Teil 3 · решение"]].map(([k, t]) =>
        h("div", { class: "card stack" }, h("div", { class: "eyebrow" }, t), rmList(SP_REDE[k], 1)))));

  const sp1 = sec("sp1", "Sprechen Teil 1: образцы презентаций",
    "Темы и образцы презентаций даны как пример структуры. Выучите построение и подставляйте свои темы.",
    DB.SP1.map(s => acc(`${s.n}. ${s.title}`, SRC_CLAUDE(), h("ul", { class: "small", style: "margin:0;padding-left:20px" }, s.points.map(p => h("li", null, p))), learnText(s.title, s.model.map(m => m.t).join("\n\n")))));

  const sp2 = sec("sp2", "Sprechen Teil 2: Smalltalk",
    "Темы экзамена с образцами: разговор из четырёх больших реплик, с озвучкой и переводом по кнопке. A начинает разговор, B отвечает.",
    DB.SP2.map(s => lazyAcc(`${s.n}. ${s.title}`, () => [learnDialog(s.title, s.model)])));

  const sp3 = sec("sp3", "Sprechen Teil 3: решение проблемы",
    "Диалоги A и B даны как образец. Это один из многих возможных вариантов.",
    DB.SP3.map(s => acc(`Ситуация ${s.n}`, SRC_CLAUDE(), h("p", { style: "margin:0" }, s.text), h("ul", { class: "small", style: "margin:0;padding-left:20px" }, s.points.map(p => h("li", null, p))), learnDialog("Ситуация " + s.n, s.model))));

  return h("div", { class: "wrap narrow" },
    crumbs(h("a", { href: "#home" }, "Главная"), "Учить наизусть"),
    h("div", { class: "stack" }, h("h1", null, "Учить наизусть"),
      h("p", { class: "lead", style: "margin:0" }, "Все тексты, которые стоит выучить, собраны здесь: письма, форум, Notiz, фразы и образцы для Sprechen. У каждого есть кнопка «Копировать» и озвучка."),
),
    h("div", { class: "row" }, secs.map(([id, t]) => h("button", { class: "btn small", onclick: () => { const el = document.getElementById("learn-" + id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); } }, t.replace(/ \(.*/, "")))),
    letters, forum, notes, rede, sp1, sp2, sp3);
}

/* ---------- interface language: RU (default) / EN / DE / FR / TR / AR / IT / UK ----------
   The Russian strings stay in the source. A DOM pass swaps text and attributes for the chosen language,
   so every page, dynamic message and tooltip follows the switch without touching each renderer. */
const LANGS = { ru: "RU", en: "EN", de: "DE", fr: "FR", tr: "TR", ar: "AR", it: "IT", uk: "UK" };
const LANG_IDX = { en: 0, de: 1, fr: 2, tr: 3, ar: 4, it: 5, uk: 6 };
const LANG_TITLE = { ru: "Русский", en: "English", de: "Deutsch", fr: "Français", tr: "Türkçe", ar: "العربية", it: "Italiano", uk: "Українська" };
const CYR = /[А-Яа-яЁё]/;
const PREFIX_KEYS = ["Ошибка озвучки:", "Неверно · правильно:", "Нет ответа · правильно:", "Правильно:", "Ответ:", "Уровень текста:", "Уровень:", "Правильная записка ·", "Чаще всего ошибки в заданиях №", "Ошибки в №"];
const RULES = I18N_RULES.map(([rx, t]) => [new RegExp(rx), t]);
const fillTpl = (tpl, m, lang) => tpl.replace(/\{(~?)(\d)\}/g, (_, nest, n) => nest ? trText(m[+n], lang) : m[+n]);
const curLang = () => store.get("lang", "de");

function trText(s, lang) {
  if (lang === "ru" || !CYR.test(s)) return s;
  const li = LANG_IDX[lang];
  const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
  const core = s.trim();
  if (!core) return s;
  const hit = (c) => { const e = I18N[c]; if (e) return e[li]; for (const [rx, t] of RULES) { const m = c.match(rx); if (m) return fillTpl(t[li], m, lang); } return null; };
  let out = hit(core);
  if (out == null) {
    for (const k of PREFIX_KEYS) {
      if (core.startsWith(k) && core.length > k.length && (k.endsWith(":") || k.endsWith("№") || k.endsWith("·") || core[k.length] === " ")) {
        const e = I18N[k]; if (e) { out = e[li] + core.slice(k.length); break; }
      }
    }
  }
  if (out == null && core.includes(" · ")) {
    const parts = core.split(" · "), tr = parts.map((x) => { const y = hit(x.trim()); return y == null ? x : y; });
    if (tr.some((x, i) => x !== parts[i])) out = tr.join(" · ");
  }
  return out == null ? s : lead + out + trail;
}

const T_REC = new WeakMap(), A_REC = new WeakMap();
const L_ATTRS = ["placeholder", "title", "aria-label"];
function langNode(node, lang) {
  if (node.nodeType === 3) {
    let r = T_REC.get(node);
    if (r && node.nodeValue !== r.t) r = null;
    if (!r) { if (!CYR.test(node.nodeValue)) { T_REC.delete(node); return; } r = { o: node.nodeValue, t: node.nodeValue }; T_REC.set(node, r); }
    const v = trText(r.o, lang); r.t = v; if (node.nodeValue !== v) node.nodeValue = v;
    return;
  }
  if (node.nodeType !== 1) return;
  const tag = node.tagName;
  if (tag === "SCRIPT" || tag === "STYLE" || node.classList.contains("langsw") || node.classList.contains("notr")) return;
  for (const a of L_ATTRS) {
    if (!node.hasAttribute(a)) continue;
    const key = a; let rec = A_REC.get(node); if (!rec) { rec = {}; A_REC.set(node, rec); }
    const cur = node.getAttribute(a);
    let r = rec[key]; if (r && cur !== r.t) r = null;
    if (!r) { if (!CYR.test(cur)) { delete rec[key]; continue; } r = rec[key] = { o: cur, t: cur }; }
    const v = trText(r.o, lang); r.t = v; if (cur !== v) node.setAttribute(a, v);
  }
  if (tag === "TEXTAREA") return; // the hint (placeholder) is translated above, what was typed stays as it is
  for (let c = node.firstChild; c; c = c.nextSibling) langNode(c, lang);
}
let langObs = null;
function applyLang(root) {
  const lang = curLang();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  if (langObs) langObs.disconnect();
  langNode(root || document.body, lang);
  if (langObs) langObs.observe(document.body, { childList: true, subtree: true, characterData: true });
}
function initLang() {
  langObs = new MutationObserver((muts) => {
    langObs.disconnect();
    const lang = curLang();
    for (const m of muts) {
      if (m.type === "childList") m.addedNodes.forEach((n) => langNode(n, lang));
      else if (m.type === "characterData") langNode(m.target, lang);
    }
    langObs.takeRecords();
    langObs.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const top = document.querySelector(".top-in");
  if (top && !top.querySelector(".langsw")) {
    // compact language control: the closed state shows only the code (DE, UK, …), the native list shows full names
    const code = h("span", { class: "langsw-code", "aria-hidden": "true" }, LANGS[curLang()] || "DE");
    const sel = h("select", { class: "langsel", "aria-label": "Language / Sprache / Мова / Язык", title: "Language / Sprache / Мова / Язык",
      onchange: (e) => { store.set("lang", e.target.value); code.textContent = LANGS[e.target.value]; render(); applyLang(document.body); } },
      Object.entries(LANGS).map(([k, v]) => h("option", { value: k, "data-l": k }, LANG_TITLE[k])));
    sel.value = curLang();
    top.append(h("label", { class: "langsw", translate: "no" }, h("span", { class: "langsw-ico", "aria-hidden": "true" }, "🌐"), code, sel));
  }
  applyLang(document.body);
}

/* ---------- optional cloud sync of progress (Firebase Auth + Firestore over REST, no SDK, no own server) ----------
   Called from: e_main.js (viewProfile submit -> cloudConnect, boot -> cloudBoot, updateWho -> cloudOn) and build_web.py (concat before e_main.js).
   Reads/writes: localStorage keys dtb.{res,wrong,nstat,days,drafts,feedback,cand,log} + dtb.cloud (session), dtb.syncts; Firestore doc users/{uid} = {data: JSON string, updated: ms}.
   The web apiKey is public by design; access is protected by Firestore rules (uid == doc id). Sign-up is by e-mail + password; the trainer opens after the teacher approves the account (cloudAccess). */
const FB = { key: "AIzaSyA5_PmCPlHg-9P1OD9LQFHXXF4Svj6Vajo", project: "prufung-6e9b1" };
const SYNC_KEYS = ["res", "wrong", "nstat", "days", "drafts", "feedback", "cand", "log"];
const cloud = { s: store.get("cloud", null), timer: null, state: "" };
const cloudOn = () => !!cloud.s;

async function fbApi(url, opt) {
  const r = await fetch(url, opt);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const m = (j.error && j.error.message) || ("HTTP " + r.status); throw Object.assign(new Error(m), { msg: m, status: r.status }); }
  return j;
}
const fbAuth = (op, email, password) => fbApi(`https://identitytoolkit.googleapis.com/v1/accounts:${op}?key=${FB.key}`,
  { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, returnSecureToken: true }) });

async function fbToken() {
  const s = cloud.s; if (!s) throw new Error("no session");
  if (cloud.id && cloud.exp > Date.now() + 60000) return cloud.id;
  const j = await fbApi(`https://securetoken.googleapis.com/v1/token?key=${FB.key}`,
    { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(s.refresh)}` });
  cloud.id = j.id_token; cloud.exp = Date.now() + (+j.expires_in || 3600) * 1000;
  if (j.refresh_token && j.refresh_token !== s.refresh) { s.refresh = j.refresh_token; store.set("cloud", s); }
  return cloud.id;
}
const docUrl = () => `https://firestore.googleapis.com/v1/projects/${FB.project}/databases/(default)/documents/users/${cloud.s.uid}`;

// one stable account per person: the same name, birth date and password open the same progress on any device
async function fbMail(c) {
  const id = [c.fam, c.vor, c.geb || ""].map(x => String(x || "").trim().toLowerCase().replace(/\s+/g, " ")).join("|");
  let hex = "";
  try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dtb|" + id)); hex = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 32); }
  catch { let a = 5381, b = 52711; for (const ch of id) { a = ((a * 33) ^ ch.charCodeAt(0)) >>> 0; b = ((b * 31) + ch.charCodeAt(0)) >>> 0; } hex = a.toString(16) + b.toString(16); }
  return `u${hex}@dtb-trainer.app`;
}

const localSnap = () => { const o = {}; SYNC_KEYS.forEach(k => { const v = store.get(k, null); if (v != null) o[k] = v; }); return o; };
function mergeCloud(cd, cupd) {
  const lt = store.get("syncts", 0);
  const pickCloud = cupd >= lt;
  Object.keys(cd).forEach(k => {
    if (!SYNC_KEYS.includes(k)) return;
    const loc = store.get(k, null);
    if (loc == null) { store.set(k, cd[k]); return; }
    if (k === "days") store.set(k, [...new Set([...(loc || []), ...(cd[k] || [])])].sort().slice(-400));
    else if (k === "res") { const m = { ...loc }; Object.entries(cd[k] || {}).forEach(([v, o]) => {
        const keep = m[v];
        if (!keep || (o.ts || 0) > (keep.ts || 0)) m[v] = o;
        const f = [keep && keep.first, o && o.first].filter(x => x != null);
        if (f.length && m[v].first == null) m[v] = { ...m[v], first: f[0] };
      }); store.set(k, m); }
    else if (k === "log") {
      const byKey = new Map();
      [...(Array.isArray(loc) ? loc : []), ...(Array.isArray(cd[k]) ? cd[k] : [])].forEach(x => { if (x && x.t) byKey.set(x.t + "|" + x.vid, x); });
      store.set(k, [...byKey.values()].sort((a, b) => a.t - b.t).slice(-2000));
    }
    else if (pickCloud) store.set(k, cd[k]);
  });
}
async function cloudPull() {
  const t = await fbToken();
  let j;
  try { j = await fbApi(docUrl(), { headers: { Authorization: "Bearer " + t } }); }
  catch (e) { if (e.status === 404) return; throw e; }
  const f = j.fields || {};
  if (f.data && f.data.stringValue) mergeCloud(JSON.parse(f.data.stringValue), +((f.updated || {}).integerValue || 0));
}
async function cloudPush() {
  if (!cloud.s) return;
  const t = await fbToken();
  const now = Date.now();
  await fbApi(`${docUrl()}?updateMask.fieldPaths=data&updateMask.fieldPaths=updated`, { method: "PATCH",
    headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { data: { stringValue: JSON.stringify(localSnap()) }, updated: { integerValue: String(now) } } }) });
  store.set("syncts", now);
}
function cloudSoon() {
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(() => { cloudPush().then(() => { cloud.state = "ok"; }).catch(() => { cloud.state = "err"; }); }, 2500);
}
store.onSet = (k) => { if (cloud.s && SYNC_KEYS.includes(k)) { store.set("syncts", Date.now() - 1); cloudSoon(); } };

const fbReq = (op, body) => fbApi(`https://identitytoolkit.googleapis.com/v1/accounts:${op}?key=${FB.key}`,
  { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const NOT_FOUND = /EMAIL_NOT_FOUND|INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|USER_NOT_FOUND/;

// sign in with the student's own e-mail (or create the account on first use and send the confirmation letter),
// then merge cloud progress with this device and upload the result.
// Accounts made before the e-mail sign-up used a synthetic address from name + birth date: they still open,
// and get the real e-mail attached so the next sign-in works by e-mail.
async function cloudConnect(c, password, opt) {
  const login = !!(opt && opt.login); // "Вход": never create a new account
  const email = String(c.email || "").trim().toLowerCase();
  let a, created = false, legacy = false;
  try { a = await fbAuth("signInWithPassword", email, password); }
  catch (e) {
    if (!NOT_FOUND.test(e.msg)) throw e;
    if (c.fam && c.vor) {
      try {
        a = await fbAuth("signInWithPassword", await fbMail(c), password);
        legacy = true;
      } catch (e1) { if (!NOT_FOUND.test(e1.msg)) throw e1; a = null; }
    }
    if (!a && login) throw Object.assign(new Error("NOACC"), { msg: "NOACC" });
    if (!a) {
      try { a = await fbAuth("signUp", email, password); created = true; }
      catch (e2) { if (/EMAIL_EXISTS/.test(e2.msg)) throw Object.assign(new Error("PW"), { msg: "PW" }); throw e2; }
    }
  }
  cloud.s = { uid: a.localId, refresh: a.refreshToken, email };
  cloud.id = a.idToken; cloud.exp = Date.now() + (+a.expiresIn || 3600) * 1000;
  store.set("cloud", cloud.s);
  // an old account (opened by name + password): the server attaches the real e-mail, so the next sign-in works by e-mail
  if (legacy) {
    try { await fetch("/api/link-email", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.idToken }, body: JSON.stringify({ email }) }); } catch {}
  }
  // confirmation letter; its link leads back to the waiting screen with the WhatsApp request and the prices
  if (created) {
    const send = extra => fbReq("sendOobCode", { requestType: "VERIFY_EMAIL", idToken: a.idToken, ...extra });
    try { await send({ continueUrl: location.origin + "/#home" }); store.set("mailsent", email); }
    catch { try { await send({}); store.set("mailsent", email); } catch {} } // the domain may be missing in Firebase "Authorized domains"
  }
  await cloudPull();
  await cloudPush();
  cloud.state = "ok";
  await cloudAccess();
  cloudWatch(() => { if (typeof render === "function") render(); });
}
// organizer: ask for a new group (the main teacher approves it in /admin) -> {code, name, status}
async function cloudGroupRequest(name, email) {
  const r = await fetch("/api/group-request", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + await fbToken() }, body: JSON.stringify({ name, email }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.group) throw new Error(j.message || "Не удалось создать группу.");
  return j.group;
}
async function cloudResetPw(email) { await fbReq("sendOobCode", { requestType: "PASSWORD_RESET", email }); }

// access to the trainer: only after the teacher approved the account in /admin (server checks Firestore `verified`)
cloud.ok = store.get("approved", false) === true; cloud.contact = store.get("contact", ""); cloud.pay = store.get("pay", "");
cloud.sub = store.get("sub", null); cloud.expired = false;
// a paid month or a trial that ran out closes the trainer at once, even offline or in a tab that stayed open
function cloudTermOver() {
  const t = cloud.sub;
  if (!cloud.ok || !t || !(t.until > 0) || Date.now() < t.until) return false;
  cloud.ok = false; cloud.expired = true; store.set("approved", false);
  return true;
}
cloudTermOver();
async function cloudAccess() {
  if (!cloud.s) { cloud.ok = false; return false; }
  try {
    const r = await fetch("/api/access", { headers: { Authorization: "Bearer " + await fbToken() } });
    const j = await r.json().catch(() => ({}));
    if (j.contact) { cloud.contact = j.contact; store.set("contact", j.contact); }
    if (typeof j.pay === "string") { cloud.pay = j.pay; store.set("pay", j.pay); }
    if (j.verified === true || j.verified === false) {
      cloud.ok = j.verified; store.set("approved", j.verified); cloud.expired = j.expired === true;
      cloud.sub = j.sub || null; store.set("sub", cloud.sub);
    }
  } catch {} // offline: keep the last known answer (but a known end date still closes the trainer)
  cloudTermOver();
  cloud.checked = true;
  cloud.lastCheck = Date.now();
  return cloud.ok;
}
// keep asking the server while the page is open: the trainer closes when the trial or the month ends (and opens as
// soon as the administrator confirms a payment) without reloading. onChange re-renders the page.
const ACCESS_EVERY = 5 * 60 * 1000;
function cloudWatch(onChange) {
  if (cloud.watching) return;
  cloud.watching = true;
  let endTimer = null;
  const recheck = async () => {
    if (!cloud.s) return;
    const was = cloud.ok;
    await cloudAccess();
    plan();
    if (cloud.ok !== was) onChange();
  };
  // a timer exactly at the end of the term (setTimeout is limited to ~24 days; the periodic check covers the rest)
  const plan = () => {
    clearTimeout(endTimer);
    const t = cloud.sub, left = t && t.until > 0 ? t.until - Date.now() : -1;
    if (cloud.ok && left >= 0 && left < 2e9) endTimer = setTimeout(() => { if (cloudTermOver()) onChange(); recheck(); }, left + 1000);
  };
  plan();
  setInterval(() => { if (document.visibilityState !== "hidden") recheck(); }, ACCESS_EVERY);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !cloud.s) return;
    if (cloudTermOver()) onChange();
    if (Date.now() - (cloud.lastCheck || 0) > 60 * 1000) recheck();
  });
}
function cloudOff(wipe) {
  clearTimeout(cloud.timer);
  if (wipe) SYNC_KEYS.forEach(k => { try { localStorage.removeItem("dtb." + k); } catch {} });
  try { localStorage.removeItem("dtb.cloud"); localStorage.removeItem("dtb.syncts"); } catch {}
  try { localStorage.removeItem("dtb.approved"); localStorage.removeItem("dtb.sub"); } catch {}
  cloud.s = null; cloud.id = null; cloud.ok = false; cloud.sub = null; cloud.expired = false;
}
function cloudBoot(then) {
  if (!cloud.s) return;
  cloudAccess().then(() => { cloudWatch(() => then && then()); then && then(); });
  cloudPull().then(() => { cloud.state = "ok"; then && then(); return cloudPush(); }).catch(() => { cloud.state = "err"; });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && cloud.s) cloudPush().catch(() => {}); });
}
function cloudErrText(e) {
  if (e.msg === "NOACC") return "Неверный e-mail или пароль. Пароль можно восстановить кнопкой «Забыли пароль?». Если вы занимались раньше, до входа по e-mail, откройте «Регистрация» и введите те же фамилию, имя и пароль: старый прогресс найдётся, и e-mail привяжется к нему.";
  if (e.msg === "PW") return "Falsches Kennwort für dieses Konto. Passwort vergessen? Klicken Sie unten auf „Kennwort zurücksetzen“.";
  if (/INVALID_EMAIL/.test(e.msg || "")) return "Diese E-Mail-Adresse ist ungültig.";
  if (/TOO_MANY_ATTEMPTS/.test(e.msg || "")) return "Zu viele Versuche. Bitte später noch einmal.";
  if (/WEAK_PASSWORD/.test(e.msg || "")) return "Das Kennwort ist zu kurz (mindestens 6 Zeichen).";
  if (/OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND/.test(e.msg || "")) return "Anmeldung per E-Mail/Kennwort ist in Firebase noch nicht aktiviert. Die Daten bleiben vorerst nur auf diesem Gerät.";
  if (/PERMISSION_DENIED|Missing or insufficient/.test(e.msg || "")) return "Firestore-Regeln fehlen. Die Daten bleiben vorerst nur auf diesem Gerät.";
  return "Keine Verbindung zur Cloud. Die Daten bleiben vorerst nur auf diesem Gerät.";
}
/* Student progress, leaderboard and theme. Concatenated before e_main.js: uses store/h/trText/curLang/cloud. */
const PG_SECTIONS = ["lesen", "hoeren", "schreiben", "sprechen"];
const PG_SECTION_NAME = { lesen: "Lesen", hoeren: "Hören", schreiben: "Schreiben", sprechen: "Sprechen" };
const PG_PART = {
  L1: ["lesen", "Lesen 1"], L2: ["lesen", "Lesen 2"], L3: ["lesen", "Lesen 3"], L4: ["lesen", "Lesen 4"],
  B: ["lesen", "Lesen 19–20"], S1: ["schreiben", "Sprachbausteine 1"], S2: ["schreiben", "Sprachbausteine 2"],
  H1: ["hoeren", "Hören 1"], H2: ["hoeren", "Hören 2"], H3: ["hoeren", "Hören 3"], H4: ["hoeren", "Hören 4"],
  N: ["hoeren", "Telefonnotiz"], F: ["schreiben", "Forumsbeitrag"],
  SP1: ["sprechen", "Sprechen 1"], SP2: ["sprechen", "Sprechen 2"], SP3: ["sprechen", "Sprechen 3"],
};
const PG_ORDER = { L1: 0, L2: 1, L3: 2, L4: 3, B: 4, H1: 5, H2: 6, H3: 7, H4: 8, N: 9, S1: 10, S2: 11, BW: 12, F: 13, SP1: 14, SP2: 15, SP3: 16 };
const PG_ACH = [
  { id: "first", label: "Первый шаг", icon: "🚀", hint: "решить первое задание" },
  { id: "ten", label: "10 заданий", icon: "⚡", hint: "10 разных заданий" },
  { id: "fifty", label: "50 заданий", icon: "🎯", hint: "50 разных заданий" },
  { id: "hundred", label: "100 попыток", icon: "💯", hint: "100 попыток решения" },
  { id: "week", label: "7 дней подряд", icon: "🔥", hint: "неделя без пропусков" },
  { id: "month", label: "30 дней занятий", icon: "📅", hint: "30 активных дней" },
  { id: "perfect", label: "Без ошибок", icon: "✅", hint: "100% за задание" },
  { id: "ace", label: "Отличник", icon: "🏅", hint: "85%+ на 10 заданиях" },
  { id: "hoeren", label: "Hören-Profi", icon: "🎧", hint: "80%+ в Hören" },
  { id: "schreiben", label: "Schreiben-Profi", icon: "✍️", hint: "80%+ в Schreiben" },
];
const PG_DAY = 86400000;
const pgIso = ts => new Date(ts).toISOString().slice(0, 10);
const pgToday = () => pgIso(Date.now());
const pgDayStart = iso => Date.parse(iso + "T00:00:00Z");
const pgNum = v => (Number.isFinite(+v) ? +v : 0);
const pgMean = a => { const x = a.filter(v => v != null && Number.isFinite(v)); return x.length ? x.reduce((p, c) => p + c, 0) / x.length : null; };
const pgRound = v => (v == null ? null : Math.round(v * 10) / 10);
const pgPct = v => (v == null ? "—" : Math.round(v) + "%");
const pgFmt = n => Number(n || 0).toLocaleString(curLang() === "ru" ? "ru-RU" : curLang());
function T(s) { return typeof trText === "function" ? trText(s, curLang()) : s; }
function pgPlural(n, one, few, many) {
  if (curLang() !== "ru") return many;
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}
function pgDate(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString(curLang() === "ru" ? "ru-RU" : curLang(), { day: "2-digit", month: "2-digit" });
}
function pgShort(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T12:00:00Z");
  return d.toLocaleDateString(curLang() === "ru" ? "ru-RU" : curLang(), { day: "2-digit", month: "2-digit" });
}
function pgRel(iso) {
  if (!iso) return "—";
  const diff = Math.round((pgDayStart(pgToday()) - pgDayStart(iso)) / PG_DAY);
  if (diff <= 0) return T("Сегодня");
  if (diff === 1) return T("Вчера");
  if (diff < 30) return diff + " " + T("дн. назад");
  return pgShort(iso);
}
function svgEl(tag, attrs, ...kids) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) n.append(c.nodeType ? c : String(c));
  return n;
}
function pgPart(vid) {
  const raw = String(vid || "");
  const write = raw.startsWith("w-");
  const v = write ? raw.slice(2) : raw;
  let key = null;
  if (/^F\d*$/.test(v)) key = "F";
  else { const m = /^(SP[123]|L[1-4]|B|S[12]|H[1-4]|N)/.exec(v); if (m) key = m[1]; }
  if (!key) return { key: "?", section: "other", label: T("Другое") };
  if (key === "B" && write) return { key: "BW", section: "schreiben", label: T("Письмо · Beschwerde") };
  const meta = PG_PART[key];
  return { key, section: meta[0], label: meta[1] };
}
function pgStreak(days) {
  const set = new Set(days);
  let longest = 0, run = 0, prev = null;
  for (const d of days) {
    if (prev && pgDayStart(d) - pgDayStart(prev) === PG_DAY) run++;
    else run = 1;
    prev = d;
    if (run > longest) longest = run;
  }
  let current = 0, cursor = pgToday();
  if (!set.has(cursor)) cursor = pgIso(pgDayStart(cursor) - PG_DAY);
  while (set.has(cursor)) { current++; cursor = pgIso(pgDayStart(cursor) - PG_DAY); }
  return { current, longest };
}
function pgData() {
  const res = store.get("res", {}) || {};
  const wrong = store.get("wrong", {}) || {};
  const rawDays = store.get("days", []);
  const days = Array.isArray(rawDays) ? [...new Set(rawDays.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)))].sort() : [];
  const log = Array.isArray(store.get("log", [])) ? store.get("log", []).filter(x => x && pgNum(x.t)) : [];
  const nstat = store.get("nstat", {}) || {};
  // first attempt per task (the rating rule shared with the teacher cabinet): res.first, else the earliest log entry, else the last result
  const firstLog = new Map();
  for (const x of log) if (x.vid && pgNum(x.mx)) { const c = firstLog.get(x.vid); if (!c || pgNum(x.t) < c.t) firstLog.set(x.vid, { t: pgNum(x.t), pct: Math.max(0, Math.min(100, pgNum(x.sc) / pgNum(x.mx) * 100)) }); }
  const items = [];
  for (const [vid, o] of Object.entries(res)) {
    if (!o || !pgNum(o.max)) continue;
    const part = pgPart(vid);
    const cur = Math.max(0, Math.min(100, pgNum(o.last) / pgNum(o.max) * 100));
    items.push({
      vid, part,
      first: o.first != null ? Math.max(0, Math.min(100, pgNum(o.first) / pgNum(o.max) * 100)) : firstLog.has(vid) ? firstLog.get(vid).pct : cur,
      cur,
      best: Math.max(0, Math.min(100, pgNum(o.best) / pgNum(o.max) * 100)),
      n: Math.max(1, pgNum(o.n)), ts: pgNum(o.ts),
    });
  }
  let answersCorrect = 0, answersTotal = 0;
  for (const v of Object.values(nstat)) {
    if (!Array.isArray(v)) continue;
    const total = Math.max(0, pgNum(v[1]));
    if (!total) continue;
    answersTotal += total;
    answersCorrect += Math.max(0, Math.min(total, pgNum(v[0])));
  }
  const answers = { correct: answersCorrect, total: answersTotal, pct: answersTotal ? Math.round(answersCorrect / answersTotal * 100) : null };

  const tasks = items.length;
  const attempts = items.reduce((a, x) => a + x.n, 0);
  const scorePct = pgRound(pgMean(items.map(x => x.first)));
  const currentPct = pgRound(pgMean(items.map(x => x.cur)));
  const bestPct = pgRound(pgMean(items.map(x => x.best)));
  const success = items.filter(x => x.best >= 80).length;
  const fail = items.filter(x => x.best < 50).length;
  const mid = Math.max(0, tasks - success - fail);
  const sections = {};
  for (const id of PG_SECTIONS) sections[id] = { pct: null, tasks: 0, attempts: 0, sum: 0 };
  const partMap = new Map();
  for (const it of items) {
    const sec = sections[it.part.section];
    if (sec) { sec.tasks++; sec.attempts += it.n; sec.sum += it.first; }
    const p = partMap.get(it.part.key) || { key: it.part.key, label: it.part.label, section: it.part.section, tasks: 0, attempts: 0, sum: 0 };
    p.tasks++; p.attempts += it.n; p.sum += it.first; partMap.set(it.part.key, p);
  }
  for (const id of PG_SECTIONS) { const s = sections[id]; s.pct = s.tasks ? pgRound(s.sum / s.tasks) : null; delete s.sum; }
  const parts = [...partMap.values()].map(p => ({ key: p.key, label: p.label, section: p.section, tasks: p.tasks, attempts: p.attempts, pct: pgRound(p.sum / p.tasks) }))
    .sort((a, b) => (PG_ORDER[a.key] == null ? 99 : PG_ORDER[a.key]) - (PG_ORDER[b.key] == null ? 99 : PG_ORDER[b.key]));
  const wrongArr = Object.entries(wrong).map(([key, w]) => ({ key, vid: String((w && w.vid) || ""), part: pgPart(w && w.vid), n: pgNum(w && w.n), ts: pgNum(w && w.ts) }))
    .sort((a, b) => b.ts - a.ts);
  const weakMap = new Map();
  for (const w of wrongArr) {
    const cur = weakMap.get(w.part.key) || { key: w.part.key, label: w.part.label, section: w.part.section, count: 0 };
    cur.count++; weakMap.set(w.part.key, cur);
  }
  const weak = [...weakMap.values()].sort((a, b) => b.count - a.count);
  const dayTests = new Map();
  if (log.length) {
    for (const x of log) { const d = pgIso(pgNum(x.t)); dayTests.set(d, (dayTests.get(d) || 0) + 1); }
  } else {
    for (const it of items) if (it.ts) { const d = pgIso(it.ts); dayTests.set(d, (dayTests.get(d) || 0) + 1); }
  }
  const daySet = new Set(days);
  const activity = [];
  for (let i = 29; i >= 0; i--) {
    const date = pgIso(Date.now() - i * PG_DAY);
    activity.push({ date, tests: dayTests.get(date) || 0, active: daySet.has(date) || dayTests.has(date) });
  }
  const trend = (log.length ? log.map(x => ({ ts: pgNum(x.t), pct: pgNum(x.mx) ? Math.round(pgNum(x.sc) / pgNum(x.mx) * 100) : null, vid: x.vid }))
    : items.filter(x => x.ts).map(x => ({ ts: x.ts, pct: Math.round(x.best), vid: x.vid })))
    .filter(x => x.pct != null).sort((a, b) => a.ts - b.ts).slice(-8);
  const st = pgStreak(days);
  const achievements = PG_ACH.map(a => {
    let earned = false;
    if (a.id === "first") earned = tasks >= 1;
    else if (a.id === "ten") earned = tasks >= 10;
    else if (a.id === "fifty") earned = tasks >= 50;
    else if (a.id === "hundred") earned = attempts >= 100;
    else if (a.id === "week") earned = st.longest >= 7;
    else if (a.id === "month") earned = days.length >= 30;
    else if (a.id === "perfect") earned = items.some(x => x.best === 100);
    else if (a.id === "ace") earned = bestPct != null && bestPct >= 85 && tasks >= 10;
    else if (a.id === "hoeren") earned = (sections.hoeren.pct || 0) >= 80 && sections.hoeren.tasks >= 3;
    else if (a.id === "schreiben") earned = (sections.schreiben.pct || 0) >= 80 && sections.schreiben.tasks >= 2;
    return Object.assign({}, a, { earned });
  });
  return { days: days.length, firstDay: days[0] || null, tasks, attempts, answers, scorePct, currentPct, bestPct, success, mid, fail, failures: wrongArr.length, sections, parts, weak, recentWrong: wrongArr.slice(0, 20), activity, trend, streak: st, achievements, earned: achievements.filter(a => a.earned).length };
}

/* --------------------------------------------------------------- charts --- */
function pgActivityChart(activity, compact) {
  const data = (activity || []).slice(-30);
  if (!data.length || !data.some(d => d.tests)) return h("div", { class: "pg-empty" }, T("Пока нет данных за этот период."));
  const W = compact ? 320 : 640, H = compact ? 108 : 190;
  const pad = compact ? { l: 22, r: 6, t: 8, b: 18 } : { l: 28, r: 8, t: 10, b: 24 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const max = Math.max(1, ...data.map(d => d.tests));
  const bw = iw / data.length;
  const y = v => pad.t + ih - (v / max) * ih;
  const svg = svgEl("svg", { class: "pg-chart", viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": T("Активность") });
  for (let i = 0; i <= 3; i++) {
    const v = max * i / 3;
    svg.append(svgEl("line", { class: "grid", x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v) }));
    svg.append(svgEl("text", { x: pad.l - 4, y: y(v) + 3, "text-anchor": "end" }, String(Math.round(v))));
  }
  const step = Math.max(1, Math.ceil(data.length / (compact ? 4 : 6)));
  data.forEach((d, i) => {
    if (i % step === 0 || i === data.length - 1) svg.append(svgEl("text", { x: pad.l + i * bw + bw / 2, y: H - 6, "text-anchor": "middle" }, pgShort(d.date)));
  });
  const gap = Math.max(1.5, bw * .22);
  data.forEach((d, i) => {
    const top = y(d.tests);
    const bar = svgEl("rect", { class: "pgbar", x: pad.l + i * bw + gap / 2, y: top, width: Math.max(1, bw - gap), height: Math.max(d.tests ? 2 : 0, ih - (top - pad.t)), rx: Math.min(2, bw / 3) });
    bar.append(svgEl("title", {}, pgShort(d.date) + ": " + d.tests));
    svg.append(bar);
  });
  return svg;
}
function pgSparkline(values) {
  const v = (values || []).slice(-14);
  const W = 240, H = 46, pad = 3;
  const max = Math.max(1, ...v);
  const n = v.length;
  const x = i => pad + (n <= 1 ? (W - pad * 2) / 2 : i / (n - 1) * (W - pad * 2));
  const y = val => H - pad - (val / max) * (H - pad * 2);
  const line = v.map((val, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(val).toFixed(1)).join(" ");
  const svg = svgEl("svg", { class: "pg-chart", viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": T("Активность") });
  svg.append(svgEl("path", { d: line, class: "line", "stroke-width": 2 }));
  if (n) svg.append(svgEl("circle", { class: "dot", cx: x(n - 1), cy: y(v[n - 1]), r: 2.6 }));
  return svg;
}
function pgDonut(pct) {
  const R = 48, C = 2 * Math.PI * R;
  const val = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  const svg = svgEl("svg", { viewBox: "0 0 120 120", role: "img", "aria-label": pgPct(pct) });
  svg.append(svgEl("circle", { cx: 60, cy: 60, r: R, stroke: "var(--soft)", "stroke-width": 12, fill: "none" }));
  if (val > 0) svg.append(svgEl("circle", { cx: 60, cy: 60, r: R, stroke: "var(--accent)", "stroke-width": 12, fill: "none", "stroke-dasharray": (val / 100 * C) + " " + C, "stroke-dashoffset": 0 }));
  return h("div", { class: "pg-donut" }, svg, h("div", { class: "pg-donut-center" }, h("b", null, pgPct(pct)), h("span", null, T("средний результат"))));
}
function pgSectionBars(sections) {
  return h("div", { class: "pg-bars" }, PG_SECTIONS.map(id => {
    const s = sections[id];
    return h("div", { class: "pg-barrow " + id },
      h("div", { class: "top" }, h("b", null, PG_SECTION_NAME[id]), h("span", null, s.pct == null ? "—" : Math.round(s.pct) + "% · " + s.attempts)),
      h("div", { class: "pg-track" }, h("i", { "data-w": s.pct == null ? 0 : Math.round(s.pct) })));
  }));
}
function pgApplyWidths(root) {
  requestAnimationFrame(() => (root || document).querySelectorAll("[data-w]").forEach(i => { i.style.width = Math.max(0, Math.min(100, Number(i.getAttribute("data-w")) || 0)) + "%"; }));
}
function pgRecentList(rows, empty) {
  if (!rows || !rows.length) return h("div", { class: "pg-empty" }, empty || T("Пока нет результатов."));
  return h("div", { class: "pg-list" }, rows.map(r => h("div", { class: "pg-list-row" },
    h("span", { class: "dot" }),
    h("b", null, r.label || r.part || ""),
    h("span", null, (r.date ? r.date + " · " : "") + pgPct(r.pct)))));
}

/* ------------------------------------------------------------- progress --- */
function pgKpi(label, value, note, tone) {
  return h("div", { class: "pg-kpi", style: "--tone:" + tone },
    h("div", { class: "k" }, label),
    h("div", { class: "v" }, value),
    h("div", { class: "n" }, note || ""));
}
function viewProgress() {
  const d = pgData();
  const empty = !d.tasks && !d.days;
  const wrap = h("div", { class: "pg-wrap" },
    h("div", { class: "pg-hero" },
      h("div", null,
        h("div", { class: "eyebrow", style: "margin-bottom:5px" }, "DTB B2 · " + T("Прогресс")),
        h("h1", null, T("Мой прогресс")),
        h("p", null, T("Дни занятий, результаты по частям экзамена, ошибки и достижения — всё в одном месте."))),
      h("div", { class: "row" },
        h("a", { class: "btn primary", href: "#home" }, T("Продолжить тренировку")),
        h("a", { class: "btn", href: "#review" }, T("Мои ошибки") + (d.failures ? " · " + d.failures : "")))),
    h("div", { class: "pg-kpis" },
      pgKpi(T("Дней занятий"), pgFmt(d.days), d.firstDay ? T("с") + " " + pgShort(d.firstDay) : "", "var(--accent)"),
      pgKpi(T("Заданий решено"), pgFmt(d.tasks), T("из") + " 58", "var(--c-lesen)"),
      pgKpi(T("Попыток"), pgFmt(d.attempts), "", "var(--c-sprechen)"),
      pgKpi(T("С первой попытки"), pgPct(d.scorePct), T("Сейчас") + ": " + pgPct(d.currentPct) + " · " + T("Лучший") + ": " + pgPct(d.bestPct), "var(--c-schreiben)"),
      pgKpi(T("Ошибок к повтору"), pgFmt(d.failures), d.weak.length ? d.weak[0].label : "", "var(--bad)"),
      pgKpi(T("Серия дней"), pgFmt(d.streak.current), T("Рекорд") + ": " + d.streak.longest, "var(--c-hoeren)")));
  if (empty) {
    wrap.append(h("div", { class: "pg-card" }, h("div", { class: "pg-empty" },
      h("div", { style: "font-size:30px;line-height:1" }, "📊"),
      h("h2", { style: "margin:8px 0 4px" }, T("Пока нет данных")),
      h("p", { style: "margin:0 auto 12px;max-width:46ch" }, T("Начните с любого задания, и здесь появятся графики, результаты и достижения.")),
      h("a", { class: "btn primary", href: "#home" }, T("Начать тренировку")))));
    pgApplyWidths(wrap);
    return wrap;
  }
  const outcomeCard = h("div", { class: "pg-card" },
    h("h2", null, T("Успехи и провалы")),
    h("p", { class: "sub" }, T("По лучшему результату каждого задания")),
    h("div", { class: "pg-donut-wrap" }, pgDonut(d.scorePct),
      h("div", { style: "flex:1;min-width:140px" },
        h("div", { class: "pg-split" },
          h("div", { class: "pg-split-bar" },
            h("i", { class: "ok", style: "width:" + Math.round(d.success / Math.max(1, d.tasks) * 100) + "%" }),
            h("i", { class: "mid", style: "width:" + Math.round(d.mid / Math.max(1, d.tasks) * 100) + "%" }),
            h("i", { class: "bad", style: "width:" + Math.round(d.fail / Math.max(1, d.tasks) * 100) + "%" })),
          h("div", { class: "pg-split-legend" },
            h("span", null, h("i", { style: "background:var(--ok)" }), T("Успешно") + " · " + d.success),
            h("span", null, h("i", { style: "background:var(--warn)" }), T("Средне") + " · " + d.mid),
            h("span", null, h("i", { style: "background:var(--bad)" }), T("Слабо") + " · " + d.fail))))),
    d.answers.total ? h("p", { class: "sub", style: "margin:8px 0 0" }, T("Верных ответов") + ": " + d.answers.correct + " / " + d.answers.total + (d.answers.pct != null ? " · " + d.answers.pct + "%" : "")) : null);
  const sectionsCard = h("div", { class: "pg-card" },
    h("h2", null, T("По частям экзамена")),
    h("p", { class: "sub" }, T("Средний результат по вашим заданиям")),
    pgSectionBars(d.sections));
  const weakCard = h("div", { class: "pg-card" },
    h("h2", null, T("Слабые места")),
    h("p", { class: "sub" }, T("Что повторить в первую очередь")),
    d.weak.length
      ? h("div", { class: "pg-list" }, d.weak.slice(0, 6).map(w => h("div", { class: "pg-list-row" }, h("span", { class: "dot" }), h("b", null, w.label), h("span", null, w.count))))
      : h("div", { class: "pg-empty" }, T("Ошибок нет — отличная работа!")));
  const achievementsCard = h("div", { class: "pg-card" },
    h("h2", null, T("Достижения")),
    h("p", { class: "sub" }, T("Получено") + " " + d.earned + " " + T("из") + " " + d.achievements.length),
    h("div", { class: "pg-badge-grid" }, d.achievements.map(a => h("div", { class: "pg-badge" + (a.earned ? " on" : ""), title: T(a.hint) }, h("b", null, a.icon), h("span", null, T(a.label))))));
  const recentCard = h("div", { class: "pg-card" },
    h("h2", null, T("Последние результаты")),
    h("p", { class: "sub" }, T("Последние сохранённые попытки")),
    pgRecentList(d.trend.slice().reverse().map(r => ({ label: pgPart(r.vid).label, date: pgDate(r.ts), pct: r.pct }))));
  const wrongCard = h("div", { class: "pg-card" },
    h("h2", null, T("Последние ошибки")),
    h("p", { class: "sub" }, T("Вопросы, которые стоит повторить")),
    d.recentWrong.length
      ? h("div", { class: "pg-list" }, d.recentWrong.map(w => h("div", { class: "pg-list-row" }, h("span", { class: "dot" }), h("b", null, w.part.label), h("span", null, "№" + w.n + (w.ts ? " · " + pgRel(pgIso(w.ts)) : "")))))
      : h("div", { class: "pg-empty" }, T("Ошибок нет — отличная работа!")));
  wrap.append(
    h("div", { class: "pg-grid" },
      h("div", { class: "pg-card" },
        h("h2", null, T("Активность за 30 дней")),
        h("p", { class: "sub" }, T("Сколько заданий вы решаете каждый день")),
        pgActivityChart(d.activity, false)),
      outcomeCard),
    h("div", { class: "pg-grid two" }, sectionsCard, weakCard),
    achievementsCard,
    h("div", { class: "pg-grid two" }, recentCard, wrongCard));
  pgApplyWidths(wrap);
  return wrap;
}

/* ------------------------------------------------------------- leaderboard */
let lbPeriod = "all";
let lbCache = { at: 0, week: null, all: null };
function myLeaderboardUid() {
  try { return (typeof cloud !== "undefined" && cloud && cloud.s && cloud.s.uid) || ""; } catch { return ""; }
}
async function fetchLeaderboard(period, force) {
  const now = Date.now();
  if (!force && lbCache[period] && now - lbCache.at < 60000) return lbCache[period];
  const uid = myLeaderboardUid();
  const r = await fetch("/api/leaderboard?period=" + encodeURIComponent(period) + "&uid=" + encodeURIComponent(uid), { cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.message || "HTTP " + r.status), { code: j.code || "error" });
  lbCache[period] = j;
  lbCache.at = now;
  return j;
}
function lbAvatar(name, initials) {
  let hue = 0;
  for (const ch of String(name || "?")) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return h("span", { class: "av", style: "background:linear-gradient(140deg,hsl(" + hue + " 64% 48%),hsl(" + ((hue + 42) % 360) + " 62% 38%))", "aria-hidden": "true" }, initials || "?");
}
function lbMedal(rank) {
  return rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "";
}
function lbAward(rank) { return rank === 1 ? T("Золото") : rank === 2 ? T("Серебро") : rank === 3 ? T("Бронза") : ""; }
function homeLeadersCard() {
  const card = h("div", { class: "home-card" },
    h("h2", null, "🏆 " + T("Общий рейтинг")),
    h("p", { class: "sub" }, T("Очки копятся с момента регистрации и не сгорают")),
    h("div", { id: "home-leaders" }, h("div", { class: "pg-empty" }, T("Загрузка…"))),
    h("div", { style: "margin-top:8px" }, h("a", { class: "small", href: "#leaderboard" }, T("Смотреть весь рейтинг") + " →")));
  setTimeout(loadHomeLeaders, 0);
  return card;
}
async function loadHomeLeaders() {
  const box = document.getElementById("home-leaders");
  if (!box) return;
  try {
    const d = await fetchLeaderboard("all", false);
    const top = (d.entries || []).slice(0, 3);
    if (!top.length) { box.replaceChildren(h("div", { class: "pg-empty" }, T("Пока нет участников"))); return; }
    box.replaceChildren(h("div", { class: "home-lb-list" }, top.map(e => h("div", { class: "home-lb-row" },
      h("span", { class: "md" }, lbMedal(e.rank) || e.rank),
      lbAvatar(e.name, e.initials),
      h("b", null, e.name + (e.isMe ? " · " + T("Вы") : "")),
      h("span", null, pgFmt(e.points))))));
  } catch {
    box.replaceChildren(h("div", { class: "pg-empty" }, T("Рейтинг недоступен. Попробуйте позже.")));
  }
}
function homeProgressCard() {
  const d = pgData();
  if (!d.tasks && !d.days) {
    return h("div", { class: "home-card" },
      h("h2", null, "📈 " + T("Мой прогресс")),
      h("p", { class: "sub" }, T("Дни занятий, результаты и ошибки")),
      h("div", { class: "pg-empty", style: "padding:16px 8px 8px" },
        h("p", { style: "margin:0 0 10px" }, T("Начните с любого задания, и здесь появятся графики, результаты и достижения.")),
        h("a", { class: "btn primary", href: "#l1" }, T("Начать тренировку"))));
  }
  const card = h("div", { class: "home-card" },
    h("h2", null, "📈 " + T("Мой прогресс")),
    h("p", { class: "sub" }, T("Дни занятий, результаты и ошибки")),
    h("div", { class: "home-mini-stats" },
      h("div", null, h("div", { class: "v" }, d.days), h("div", { class: "l" }, T("Дней занятий"))),
      h("div", null, h("div", { class: "v" }, d.attempts), h("div", { class: "l" }, T("Попыток"))),
      h("div", null, h("div", { class: "v" }, pgPct(d.scorePct)), h("div", { class: "l" }, T("С первой попытки"))),
      h("div", null, h("div", { class: "v" }, d.failures), h("div", { class: "l" }, T("Ошибок к повтору")))),
    h("div", { class: "row" }, pgSparkline(d.activity.map(x => x.tests)), h("a", { class: "btn small", href: "#progress" }, T("Открыть прогресс") + " →")));
  return card;
}
function homeStrip() { return h("div", { class: "home-strip" }, homeProgressCard(), homeLeadersCard()); }
function viewLeaderboard() {
  const wrap = h("div", { class: "lb-wrap" },
    h("div", { class: "lb-hero" },
      h("div", null,
        h("div", { class: "eyebrow", style: "margin-bottom:5px" }, "DTB B2 · " + T("Рейтинг")),
        h("h1", null, T("Рейтинг учеников")),
        h("p", null, T("Копите очки за всё время и сравнивайте себя с другими учениками. Участвуют ученики с облачным прогрессом."))),
      h("button", { class: "btn small", onclick: () => renderLeaderboardView(true) }, T("Обновить"))),
    h("div", { id: "lb-content" }, h("div", { class: "lb-loading" }, T("Загрузка…"))));
  setTimeout(() => renderLeaderboardView(false), 0);
  return wrap;
}
async function renderLeaderboardView(force) {
  const box = document.getElementById("lb-content");
  if (!box) return;
  const tabs = document.querySelectorAll("[data-lb]");
  tabs.forEach(b => { const on = b.getAttribute("data-lb") === lbPeriod; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
  box.replaceChildren(h("div", { class: "lb-loading" }, T("Загрузка…")));
  try {
    const d = await fetchLeaderboard(lbPeriod, force);
    box.replaceChildren(renderLeaderboardData(d));
  } catch (e) {
    box.replaceChildren(h("div", { class: "pg-card" }, h("div", { class: "pg-empty" },
      h("h2", { style: "margin:0 0 6px" }, T("Рейтинг недоступен. Попробуйте позже.")),
      h("p", { style: "margin:0 auto 12px" }),
      h("button", { class: "btn", onclick: () => renderLeaderboardView(true) }, T("Обновить")))));
  }
}
function renderLeaderboardData(d) {
  const entries = d.entries || [];
  if (!entries.length) {
    return h("div", { class: "pg-card" }, h("div", { class: "pg-empty" },
      h("div", { style: "font-size:30px;line-height:1" }, "🏆"),
      h("h2", { style: "margin:8px 0 4px" }, T("Пока нет участников")),
      h("p", { style: "margin:0 auto 12px;max-width:50ch" }, T("Чтобы попасть в рейтинг, сохраните прогресс в облаке: анкета → пароль от 6 символов.")),
      h("a", { class: "btn primary", href: "#profile" }, T("Заполнить анкету"))));
  }
  const top = entries.slice(0, 3);
  const podium = h("div", { class: "lb-podium" }, top.map(e => h("div", { class: "lb-pod " + (e.rank === 1 ? "first" : e.rank === 2 ? "second" : "third") },
    e.isMe ? h("span", { class: "me" }, T("Вы")) : null,
    h("div", { class: "medal" }, lbMedal(e.rank) || e.rank),
    lbAvatar(e.name, e.initials),
    h("div", { class: "nm" }, e.name),
    h("div", { class: "pts" }, T("Очки") + " " + pgFmt(e.points) + " · " + lbAward(e.rank)))));
  const rows = entries.map(e => h("div", { class: "lb-row" + (e.isMe ? " me" : "") + (e.rank === 1 ? " top1" : "") },
    h("div", { class: "rank" }, h("span", { class: "md" }, lbMedal(e.rank)), e.rank),
    h("div", { class: "lb-who" }, lbAvatar(e.name, e.initials), h("b", null, e.name), e.isMe ? h("span", { class: "you" }, T("Вы")) : null),
    h("div", { class: "pts" }, pgFmt(e.points)),
    h("div", { class: "lb-num" }, pgFmt(e.tests)),
    h("div", { class: "lb-num" }, pgFmt(e.days)),
    h("div", { class: "lb-num" }, e.avg == null ? "—" : Math.round(e.avg) + "%")));
  const me = d.me;
  const meCard = me
    ? h("div", { class: "lb-me-card" },
      h("div", { class: "rank" }, "#" + me.rank),
      h("div", { class: "txt" }, h("b", null, T("Ваше место") + " · " + me.name), h("span", null, T("Очки") + ": " + pgFmt(me.points) + " · " + T("Попыток") + ": " + pgFmt(me.tests) + " · " + T("Дней") + ": " + pgFmt(me.days))),
      h("div", { class: "pts" }, pgPct(me.avg)))
    : h("div", { class: "lb-note" }, T("Чтобы попасть в рейтинг, сохраните прогресс в облаке: анкета → пароль от 6 символов."));
  return h("div", { style: "display:flex;flex-direction:column;gap:14px" },
    podium,
    meCard,
    h("div", { class: "lb-table" },
      h("div", { class: "lb-row head" },
        h("div", null, "#"), h("div", null, T("Ученик")), h("div", { class: "pts" }, T("Очки")),
        h("div", { class: "lb-num" }, T("Попыток")), h("div", { class: "lb-num" }, T("Дней")), h("div", { class: "lb-num" }, T("Средний"))),
      rows),
    h("p", { class: "lb-note" }, T("Показаны имя и первая буква фамилии.") + " " + T("Участвуют ученики с облачным прогрессом.") + " · " + T("Участников") + ": " + pgFmt(d.participants)));
}

/* ----------------------------------------------------------------- theme --- */
function initTheme() {
  const top = document.querySelector(".top-in");
  if (!top || top.querySelector(".theme-toggle")) return;
  const sun = () => svgEl("svg", { viewBox: "0 0 24 24", width: 17, height: 17, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round" },
    svgEl("circle", { cx: 12, cy: 12, r: 4 }), svgEl("path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" }));
  const moon = () => svgEl("svg", { viewBox: "0 0 24 24", width: 17, height: 17, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round" },
    svgEl("path", { d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" }));
  const root = document.documentElement;
  const current = () => root.getAttribute("data-theme") === "light" ? "light" : "dark";
  const btn = h("button", { class: "theme-toggle", type: "button" });
  const paint = () => {
    const light = current() === "light";
    const src = light ? "Включить тёмную тему" : "Включить светлую тему";
    btn.replaceChildren(light ? moon() : sun());
    btn.title = src;
    btn.setAttribute("aria-label", src);
    if (typeof applyLang === "function") applyLang(btn);
  };
  btn.onclick = () => {
    const next = current() === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    store.set("theme", next);
    document.documentElement.style.colorScheme = next;
    paint();
  };
  if (!root.getAttribute("data-theme")) root.setAttribute("data-theme", store.get("theme", "dark") === "light" ? "light" : "dark");
  document.documentElement.style.colorScheme = current();
  top.append(btn);
  paint();
}

/* ---------- pages ---------- */
const RENDER = {
  l1: (it, m, c) => rMatch(it, m, c, "l1"), l2: rL2, l3: (it, m, c) => rMatch(it, m, c, "l3"), l4: rL4,
  b: (it, m, c) => rBeschwerde(it, m, c, "quiz"), bw: (it, m, c) => rBeschwerde(it, m, c, "write"), s1: rS1, s2: rS2, f: rForum, h1: rH1, h2: rH2, h3: rH3, h4: rH4, n: rNotiz, sp1: rSprechen1, sp2: rSprechen2, sp3: rSprechen3,
};
const NO_MODE = { f: 1, bw: 1, sp1: 1, sp2: 1, sp3: 1 };
const vidOf = (sec, it) => sec === "bw" || sec === "sp1" ? "w-" + it.id : it.id || "w-F" + it.n;
function bestOf(sec, it) {
  const ids = [vidOf(sec, it)];
  if (sec === "sp2" || sec === "sp3") ids.push("w-" + it.id); // spoken answer checked by the AI (the chat rating keeps the plain id)
  let r = null;
  ids.forEach(id => { const x = resOf(id); if (x && x.max && (!r || x.best / x.max > r)) r = x.best / x.max; });
  return r;
}
const dotCls = (p) => p == null ? "" : p >= .6 ? "ok" : p >= .4 ? "warn" : "bad";
const app = () => $("#app");
const crumbs = (...xs) => h("div", { class: "crumbs" }, xs.map((x, i) => [i ? h("span", null, "›") : null, typeof x === "string" ? h("span", null, x) : x]));
let EXAM = null;

function secForNum(n) {
  if (n <= 5) return "l1"; if (n <= 9) return "l2"; if (n <= 13) return "l3"; if (n <= 18) return "l4"; if (n <= 20) return "b"; if (n === 21) return "bw";
  if (n <= 27) return "h1"; if (n <= 31) return "h2"; if (n <= 35) return "h3"; if (n <= 40) return "h4"; if (n <= 45) return "n";
  if (n <= 51) return "s1"; if (n <= 57) return "s2"; return "f";
}

function viewHome() {
  const ns = store.get("nstat", {}), res = store.get("res", {}), wrong = Object.keys(store.get("wrong", {})).length;
  const days = store.get("days", []).length;
  const tried = Object.keys(res).length;
  const fp = pgData().scorePct; // first attempts, same number as in Progress and in the teacher cabinet
  const avg = fp == null ? "—" : Math.round(fp) + "%";
  const cells = [];
  for (let n = 1; n <= 58; n++) {
    const s = ns[n]; let cls = "";
    if (s && s[1]) { const p = s[0] / s[1]; cls = p >= .75 ? "l3" : p >= .45 ? "l2" : "l1"; }
    cells.push(h("a", { class: "cell " + cls, href: "#" + secForNum(n), title: s ? `№${n}: верно ${s[0]} из ${s[1]}` : `№${n}: ещё не решали` }, n));
  }
  loadVoices();
  const voiceWarn = TTS && deVoices.length && !deVoices.some(isNatural) ? h("div", { class: "note" }, "В этом браузере нет естественного немецкого голоса, поэтому Hören может звучать по-роботски. На Mac скачайте голос Anna или Petra (Premium), на Windows лучше всего Microsoft Edge (голоса Katja, Conrad «Natural»). ", h("a", { href: "#voice" }, "Настроить голос →"))
    : TTS && !deVoices.length ? h("div", { class: "note" }, "Браузер не нашёл немецкий голос. Откройте страницу в Microsoft Edge или Chrome. ", h("a", { href: "#voice" }, "Подробнее →")) : null;
  const groups = ["Lesen", "Hören", "Schreiben", "Sprechen"].map(g => h("div", { class: "card group" }, h("h2", null, g),
    SECS.filter(s => s.grp === g).map(s => {
      const list = s.list(); const done = list.filter(it => bestOf(s.id, it) != null).length;
      return h("a", { class: "part", href: "#" + s.id }, h("span", { class: "num" }, s.nums),
        h("div", { style: "flex:1;min-width:0" }, h("div", { class: "pt" }, s.t), h("div", { class: "ps" }, `${s.ru} · ${done}/${list.length}`), h("div", { class: "bar" }, h("i", { style: `width:${Math.round(done / list.length * 100)}%` }))));
    })));
  const rndBtn = h("button", { class: "btn", onclick: () => { const s = rnd(SECS.filter(s => !s.id.startsWith("sp") && s.id !== "f")); location.hash = `#${s.id}.${1 + Math.floor(Math.random() * s.list().length)}`; } }, "🎲 Случайное задание");
  return h("div", { class: "wrap" },
    h("div", { class: "hero" },
      h("div", { class: "card stack" },
        h("div", { class: "eyebrow" }, "telc Deutsch B2 · Beruf"),
        h("h1", null, "Тренажёр по билетам экзамена"),
        h("p", { class: "lead", style: "margin:0" }, "Все варианты по частям экзамена: Lesen, Hören с озвучкой, Sprachbausteine, Telefonnotiz, письма с проверкой ИИ и Sprechen с партнёром."),
        h("div", { class: "row" }, h("a", { class: "btn primary", href: "#bw" }, "✍ Писать письма"), h("a", { class: "btn", href: "#learn" }, "📖 Учить наизусть"), h("a", { class: "btn", href: "#exam" }, "Пробный экзамен"), h("a", { class: "btn", href: "#review" }, `Мои ошибки${wrong ? " · " + wrong : ""}`), rndBtn),
        h("div", { class: "stats" },
          h("div", { class: "stat" }, h("div", { class: "v" }, days), h("div", { class: "l" }, "дней занятий")),
          h("div", { class: "stat" }, h("div", { class: "v" }, tried), h("div", { class: "l" }, "заданий пройдено")),
          h("div", { class: "stat" }, h("div", { class: "v" }, avg), h("div", { class: "l" }, "средний результат")),
          h("div", { class: "stat" }, h("div", { class: "v" }, wrong), h("div", { class: "l" }, "вопросов на повтор")))),
      h("div", { class: "card" },
        h("div", { class: "eyebrow" }, "Antwortbogen · задания 1–58"),
        h("div", { class: "sheetgrid" }, cells),
        h("div", { class: "legend" },
          h("span", null, h("i", { style: "background:var(--ok-soft)" }), "уверенно"), h("span", null, h("i", { style: "background:var(--warn-soft)" }), "бывает ошибка"),
          h("span", null, h("i", { style: "background:var(--bad-soft)" }), "слабое место"), h("span", null, h("i", { style: "border:1px solid var(--line)" }), "не решали")))),
    voiceWarn,
    homeStrip(),
    h("div", { class: "groups" }, groups),
    h("div", { class: "card stack" }, h("h2", null, "Как устроен экзамен и сколько нужно"),
      h("div", { class: "tw" }, h("table", { class: "score" },
        h("tr", null, h("th", null, "Часть"), h("th", null, "Задания"), h("th", null, "Баллы")),
        h("tr", null, h("td", null, "Lesen"), h("td", null, "1–20, каждое по 3 балла"), h("td", null, "60")),
        h("tr", null, h("td", null, "Hören"), h("td", null, "22–40 и 41 (причина звонка), каждое по 3 балла, всё звучит один раз"), h("td", null, "60")),
        h("tr", null, h("td", null, "Schreiben"), h("td", null, "письмо-ответ 21 (7), Notiz 42–45 (6), Sprachbausteine 46–57 (6), форум 58 (14) и язык всех текстов (27)"), h("td", null, "60")),
        h("tr", null, h("td", null, "Sprechen"), h("td", null, "Teil 1A/1B/1C, Teil 2, Teil 3, около 16 минут в паре"), h("td", null, "60")))),
      h("p", { class: "small muted", style: "margin:0" }, "Для сдачи нужно в сумме от 144 из 240 баллов (60%). В каждой части желательно от 36 из 60; одна часть может быть от 24 до 36.")));
}

function viewSec(sec) {
  const s = SEC[sec]; const list = s.list();
  const rows = list.map((it, i) => {
    const p = bestOf(sec, it);
    return h("a", { class: "li", href: `#${sec}.${i + 1}` }, h("span", { class: "num" }, i + 1),
      h("div", { class: "grow" }, h("div", { class: "pt" }, s.label(it)), ),
      p == null ? h("span", { class: "chip" }, "не решали") : h("span", { class: "chip " + dotCls(p) }, Math.round(p * 100) + "%"));
  });
  return h("div", { class: "wrap narrow" },
    crumbs(h("a", { href: "#home" }, "Главная"), s.grp),
    h("div", { class: "stack" }, h("h1", null, s.t), h("p", { class: "lead", style: "margin:0" }, s.task)),
    h("div", { class: "row" }, h("a", { class: "btn primary", href: `#${sec}.${1 + Math.floor(Math.random() * list.length)}` }, "🎲 Случайный вариант"), h("span", { class: "small muted" }, `Вариантов: ${list.length} · задания ${s.nums}`)),
    h("div", { class: "card list" }, rows));
}

function variantPicker(sec, idx) {
  const s = SEC[sec]; const list = s.list();
  if (list.length > 18) {
    const sel = h("select", { class: "in", "aria-label": "Вариант", style: "max-width:100%" }, list.map((it, i) => h("option", { value: i + 1, selected: i + 1 === idx }, `${i + 1}. ${s.label(it)}`)));
    sel.onchange = () => { location.hash = `#${sec}.${sel.value}`; };
    return sel;
  }
  return h("div", { class: "variants" }, list.map((it, i) => h("a", { href: `#${sec}.${i + 1}`, class: i + 1 === idx ? "on" : "", title: s.label(it) }, h("span", { class: "d " + dotCls(bestOf(sec, it)) }), i + 1)));
}

function viewItem(sec, idx) {
  const s = SEC[sec]; const list = s.list(); const it = list[idx - 1];
  if (!it) return viewSec(sec);
  const mode = modeStore.get();
  const next = idx < list.length ? `#${sec}.${idx + 1}` : null;
  const vid = vidOf(sec, it);
  const shown = NO_MODE[sec] ? it : shuffleForAttempt(sec, it, attemptSeed(vid));
  const ctx = { restart: () => { resetAttempt(vid); render(); }, next };
  LAST_QZ = null;
  const body = RENDER[sec](shown, NO_MODE[sec] ? "train" : mode, ctx);
  const qz = LAST_QZ;
  return h("div", { class: "wrap" },
    crumbs(h("a", { href: "#home" }, "Главная"), h("a", { href: "#" + sec }, s.t), s.label(it)),
    h("div", { class: "spread" }, h("div", { class: "stack", style: "gap:4px" }, h("div", { class: "eyebrow" }, `${s.grp} · задания ${s.nums} · ${T("Попыток")}: ${(resOf(vid)?.n || 0) + 1}`), h("h1", null, s.t + " · " + s.label(it))),
      h("div", { class: "row" }, idx > 1 ? h("a", { class: "btn small", href: `#${sec}.${idx - 1}` }, "←") : null, next ? h("a", { class: "btn small", href: next }, "→") : null)),
    variantPicker(sec, idx),
    h("p", { class: "lead", style: "margin:0" }, s.task),
    NO_MODE[sec] ? null : modeSwitch(mode, (m) => { modeStore.set(m); render(); }),
    PAPER_SECS.includes(sec) ? h("label", { class: "row small" }, h("input", { type: "checkbox", checked: store.get("paper", true), onchange: (e) => { store.set("paper", e.target.checked); render(); } }), "Бланк как на экзамене") : null,
    NO_MODE[sec] ? null : srcNote(it.src),
    paperOn(sec) ? sheetEl(sec, s, it, body, qz) : body);
}

/* exam-paper skin: telc-like Prüfungsbogen around the test */
const PAPER_SECS = ["l1", "l2", "l3", "l4", "b", "s1", "s2", "h1", "h2", "h3", "h4", "n"];
const paperOn = (sec) => PAPER_SECS.includes(sec) && store.get("paper", true);
// booklet header per part: [subtest on the side tab, minutes in the header, title, "Teil …", answer-sheet page]
const PAPER_HEAD = {
  l1: ["Lesen", "45 Minuten", "Lesen", "Teil 1", 3], l2: ["Lesen", "45 Minuten", "Lesen", "Teil 2", 3], l3: ["Lesen", "45 Minuten", "Lesen", "Teil 3", 3], l4: ["Lesen", "45 Minuten", "Lesen", "Teil 4", 3],
  b: ["Lesen und Schreiben", "20 Minuten", "Lesen und Schreiben", "", 3],
  h1: ["Hören", "20 Minuten", "Hören", "Teil 1", 4], h2: ["Hören", "20 Minuten", "Hören", "Teil 2", 4], h3: ["Hören", "20 Minuten", "Hören", "Teil 3", 4], h4: ["Hören", "20 Minuten", "Hören", "Teil 4", 4],
  n: ["Hören und Schreiben", "5 Minuten", "Hören und Schreiben", "", 6],
  s1: ["Sprachbausteine und Schreiben", "35 Minuten", "Sprachbausteine", "Teil 1", 4], s2: ["Sprachbausteine und Schreiben", "35 Minuten", "Sprachbausteine", "Teil 2", 4],
};
// answer-sheet section of each part: [panel title, icon]
const BOGEN_SEC = { l: ["Lesen", "book"], b: ["Lesen", "book"], h: ["Hören", "speaker"], s: ["Sprachbausteine", "blocks"] };
const ICONS = {
  book: '<svg viewBox="0 0 24 24"><path d="M6 3h11l1 1v16l-1 1H6l-1-1V4z" fill="currentColor"/><path d="M8 3v18" stroke="#fff" stroke-opacity=".35"/></svg>',
  speaker: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
  blocks: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" fill="currentColor"/><rect x="13" y="3" width="8" height="8" fill="currentColor"/><rect x="13" y="13" width="8" height="8" fill="currentColor"/></svg>',
  pencil: '<svg viewBox="0 0 24 24"><path d="M15.5 4.5l4 4L9 19l-5 1 1-5z" fill="currentColor"/></svg>',
  talk: '<svg viewBox="0 0 24 24"><path d="M4 5h16v10H9l-4 4v-4H4z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};
const icon = (k) => { const s = h("span", { class: "ico", "aria-hidden": "true" }); s.innerHTML = ICONS[k]; return s; };
const PAPER_DE = {
  l1: "Lesen Sie zuerst die Aufgaben 1 bis 5 und dann die Anzeigen a bis h. Welche Anzeige passt zu wem? Sie können jede Anzeige nur einmal verwenden. Markieren Sie Ihre Lösungen für die Aufgaben 1–5 auf dem Antwortbogen.",
  l2: "Lesen Sie den Text und die Aufgaben 6 bis 9. Ist die Aussage richtig oder falsch und welche Antwort (a, b oder c) passt am besten? Markieren Sie Ihre Lösungen für die Aufgaben 6–9 auf dem Antwortbogen.",
  l3: "Lesen Sie die Beiträge 10 bis 13 und die Antworten a bis f. Welche Antwort passt zu welchem Beitrag? Wenn keine Antwort passt, markieren Sie X. Markieren Sie Ihre Lösungen für die Aufgaben 10–13 auf dem Antwortbogen.",
  l4: "Lesen Sie das Protokoll und die Aufgaben 14 bis 18. Welche Antwort (a, b oder c) passt am besten? Markieren Sie Ihre Lösungen für die Aufgaben 14–18 auf dem Antwortbogen.",
  b: "Ihre Teamleitung leitet Ihnen die E-Mail einer Kundin / eines Kunden weiter und bittet Sie zu antworten. Welche Lösung (a, b oder c) passt am besten? Markieren Sie Ihre Lösungen für die Aufgaben 19 und 20 auf dem Antwortbogen.",
  s1: "Lesen Sie den Text und entscheiden Sie, welche Lösung (a–j) in die Lücken 46–51 passt. Jedes Wort passt nur einmal. Nicht alle Wörter passen in den Text. Markieren Sie Ihre Lösungen auf dem Antwortbogen.",
  s2: "Lesen Sie den Text und entscheiden Sie, welche Lösung (a, b oder c) in die Lücken 52–57 passt. Markieren Sie Ihre Lösungen auf dem Antwortbogen.",
  h1: "Sie hören drei Gespräche. Zu jedem Gespräch gibt es zwei Aufgaben. Ist die Aussage dazu richtig oder falsch und welche Antwort (a, b oder c) passt am besten? Markieren Sie Ihre Lösungen für die Aufgaben 22–27 auf dem Antwortbogen.",
  h2: "Sie hören vier Gespräche. Welcher der Sätze a–f passt am besten zu welchem Gespräch? Markieren Sie Ihre Lösungen für die Aufgaben 28–31 auf dem Antwortbogen.",
  h3: "Sie hören eine Präsentation. Welche Antwort (a, b oder c) passt am besten? Markieren Sie Ihre Lösungen für die Aufgaben 32–35 auf dem Antwortbogen.",
  h4: "Sie hören fünf telefonische Mitteilungen. Zu jeder Mitteilung gibt es eine Aufgabe. Welche Lösung (a, b oder c) passt am besten? Markieren Sie Ihre Lösungen für die Aufgaben 36–40 auf dem Antwortbogen.",
  n: "Sie hören eine telefonische Mitteilung. Informieren Sie Ihre Kollegin. 41: Wählen Sie den Grund für den Anruf (a, b oder c). 42–45: Notieren Sie Name, Telefonnummer, weitere Informationen und was zu erledigen ist, direkt auf dem Antwortbogen. Sie hören die Mitteilung einmal.",
};
// candidate data from the cover page of the Antwortbogen S30 (mock exam), shown in each sheet header
const cand = () => store.get("cand", { fam: "", vor: "" });
function bogenHead() {
  const c = cand();
  const boxes = (v, n) => h("span", { class: "bx" }, Array.from({ length: n }, (_, i) => h("i", null, (v || "")[i] || "")));
  return h("div", { class: "bg-data" },
    h("div", null, boxes(c.fam.toUpperCase(), 20), h("small", null, L7("Familienname", "Surname", "Nom", "Cognome", "Soyadı", "Фамилия"))),
    h("div", null, boxes(c.vor.toUpperCase(), 20), h("small", null, L7("Vorname", "First Name", "Prénom", "Nome", "Adı", "Имя"))));
}
// one Antwortbogen panel (Lesen / Hören / Sprachbausteine) with the rows of the current task
function bogenPanel(sec, qz) {
  const hd = PAPER_HEAD[sec]; const [title, ic] = BOGEN_SEC[sec[0]] || BOGEN_SEC.l;
  const teil = sec === "b" ? "Lesen und Schreiben" : hd[3];
  return h("aside", { class: "bogen", "aria-label": "Antwortbogen" },
    h("div", { class: "bg-top" }, h("b", null, "Deutsch-Test für den Beruf B2"), h("span", { class: "bg-pg" }, "Antwortbogen · Seite " + hd[4])),
    bogenHead(),
    h("div", { class: "bg-sub" }, "Schriftliche Prüfung"),
    h("div", { class: "bg-panel" }, h("span", { class: "bg-ico" }, icon(ic)), h("div", { class: "bg-ttl" }, title), h("div", { class: "bg-teil" }, teil), qz.bogen()));
}
function sheetEl(sec, s, it, body, qz) {
  const hd = PAPER_HEAD[sec] || [s.grp, "", s.grp, s.t, 0];
  const ic = sec === "n" || sec === "b" ? "pencil" : (BOGEN_SEC[sec[0]] || BOGEN_SEC.l)[1];
  const booklet = h("div", { class: "bk" },
    h("div", { class: "bk-side" }, icon(ic), h("span", { class: "bk-vert" }, hd[0])),
    h("div", { class: "bk-main" },
      h("div", { class: "bk-head" }, h("span", null, hd[1] + " "), h("b", null, hd[0])),
      sec.match(/^(l1|h1|s1)$/) ? h("div", { class: "bk-big" }, "Schriftliche Prüfung") : null,
      h("h2", { class: "bk-title" }, h("b", null, hd[2]), hd[3] ? h("span", null, " " + hd[3]) : null),
      h("div", { class: "bk-inst" }, PAPER_DE[sec] || ""),
      body,
      h("div", { class: "bk-foot" }, h("span", null, "Формулировка заданий дана по образцу telc, оригинальный бланк может немного отличаться."), h("b", null, "Deutsch-Test für den Beruf B2"))));
  return h("div", { class: "sheet" + (qz ? " desk" : "") }, booklet, qz ? bogenPanel(sec, qz) : null);
}

function viewReview() {
  const w = store.get("wrong", {}), day = rpDay();
  const by = {};
  Object.values(w).forEach(x => { if (!SEC[x.sec]) return; const g = (by[x.vid] = by[x.vid] || { sec: x.sec, qs: [] }); g.qs.push(Object.assign({ n: x.n }, rpState(x))); });
  const entries = Object.entries(by).map(([vid, g]) => {
    const list = SEC[g.sec].list(); const i = list.findIndex(it => vidOf(g.sec, it) === vid);
    if (i < 0) return null;
    const qs = g.qs.sort((a, b) => a.n - b.n);
    const due = qs.map(q => q.due).sort()[0];
    return { vid, sec: g.sec, idx: i + 1, it: list[i], qs, due, ready: due <= day };
  }).filter(Boolean).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || SECS.indexOf(SEC[a.sec]) - SECS.indexOf(SEC[b.sec]));
  const weak = Object.entries(store.get("nstat", {})).filter(([, s]) => s[1] >= 2 && s[0] / s[1] < .5).map(([n]) => +n).sort((a, b) => a - b);
  const dots = (q) => "●".repeat(q.ok) + "○".repeat(REPEAT_NEED - q.ok);
  const row = (e) => h("a", { class: "li", href: `#${e.sec}.${e.idx}` }, h("span", { class: "num" }, SEC[e.sec].nums),
    h("div", { class: "grow" }, h("div", { class: "pt" }, `${SEC[e.sec].t} · ${SEC[e.sec].label(e.it)}`),
      h("div", { class: "ps small muted" }, e.qs.map(q => "№" + q.n + " " + dots(q)).join(" · "))),
    h("span", { class: "chip " + (e.ready ? "bad" : "") }, e.ready ? "Повторить сегодня" : "Можно с " + rpPretty(e.due)));
  const ready = entries.filter(e => e.ready), later = entries.filter(e => !e.ready);
  return h("div", { class: "wrap narrow" },
    crumbs(h("a", { href: "#home" }, "Главная"), "Ошибки"),
    h("h1", null, "Повторить ошибки"),
    h("p", { class: "lead", style: "margin:0" }, "Ошибка не исчезает после одного верного ответа: так легко угадать. Она закрывается, когда вы ответили на этот вопрос правильно 3 раза в разные дни."),
    h("div", { class: "note info rp-how" }, h("b", null, "Как это работает"),
      h("div", null, "1️⃣ ", h("span", null, "1-й повтор: через 1 день после ошибки")),
      h("div", null, "2️⃣ ", h("span", null, "2-й повтор: через 3 дня после ошибки")),
      h("div", null, "3️⃣ ", h("span", null, "3-й повтор: через 7 дней после ошибки")),
      h("div", null, "Ответ раньше срока засчитывается как тренировка, но ошибка остаётся в списке. Неверный ответ начинает отсчёт заново."),
      h("div", null, "Серия ●○○ показывает, сколько повторов уже засчитано."),
      h("div", { class: "small muted" }, "Если вы видите ошибку здесь после верного ответа, это не сбой: ещё не наступил срок или нужно повторить ещё раз.")),
    weak.length ? h("div", { class: "note info" }, "Чаще всего ошибки в заданиях №", weak.join(", "), ". Начните с них.") : null,
    ready.length ? h("h3", null, "Пора повторить · " + ready.length) : null,
    ready.length ? h("div", { class: "card list" }, ready.map(row)) : null,
    later.length ? h("h3", null, "Ждут своего дня · " + later.length) : null,
    later.length ? h("div", { class: "card list" }, later.map(row)) : null,
    entries.length ? null : h("div", { class: "card" }, h("p", { style: "margin:0" }, "Ошибок пока нет. Решите несколько вариантов, и здесь появятся вопросы для повторения."), h("p", null, h("a", { class: "btn primary", href: "#exam" }, "Пробный экзамен"))));
}

function viewVoice() {
  loadVoices();
  const c = vcfg();
  const box = h("div", { class: "stack", "data-voices": "" });
  const fill = () => {
    loadVoices();
    if (!TTS) { box.replaceChildren(h("div", { class: "note" }, "Этот браузер не умеет озвучивать текст. Откройте тренажёр в Microsoft Edge или Chrome.")); return; }
    if (!deVoices.length) { box.replaceChildren(h("div", { class: "note" }, "Немецких голосов не найдено. В Edge и Chrome они есть сразу; на iPhone: Настройки → Универсальный доступ → Устной контент → Голоса → Deutsch, скачайте «Anna (улучшенный)»."), h("button", { class: "btn", onclick: fill }, "Проверить ещё раз")); return; }
    const mkSel = (g) => {
      const sel = h("select", { class: "in", id: "v-" + g }, h("option", { value: "" }, "Автовыбор (лучший голос)"), deVoices.map(v => h("option", { value: v.name, selected: c[g] === v.name }, `${v.name}${isNatural(v) ? " ★" : ""}`)));
      sel.onchange = () => { const x = vcfg(); x[g] = sel.value; store.set("voice", x); };
      return sel;
    };
    const rate = h("input", { type: "range", min: "0.75", max: "1.2", step: "0.05", value: c.rate || 1, id: "v-rate", style: "width:100%" });
    const rl = h("span", { class: "mono small" }, (c.rate || 1).toFixed(2) + "×");
    rate.oninput = () => { const x = vcfg(); x.rate = +rate.value; store.set("voice", x); rl.textContent = (+rate.value).toFixed(2) + "×"; };
    const nat = deVoices.filter(isNatural);
    const na = new Set(Object.values(AUDIO)).size;
    box.replaceChildren(
      h("div", { class: "card stack" },
        h("div", { class: "voice" },
          h("label", { for: "v-f" }, "Женский голос"), mkSel("f"), speakBtn("Guten Tag, hier spricht Frau Möller von der Firma Elektro Schneider. Bitte rufen Sie mich unter null sieben elf, zwei drei vier fünf zurück.", "f"),
          h("label", { for: "v-m" }, "Мужской голос"), mkSel("m"), speakBtn("Hallo, ich bin Markus aus der Werkstatt. Können wir morgen früh kurz über den neuen Schichtplan sprechen?", "m"),
          h("label", { for: "v-rate" }, "Скорость"), rate, rl)),
      h("div", { class: "card stack" }, h("h3", null, `Немецкие голоса в этом браузере: ${deVoices.length}`),
        h("p", { class: "small muted", style: "margin:0" }, nat.length ? `Естественных (★): ${nat.length}. Они выбираются автоматически, а у каждого собеседника в диалоге свой голос.` : "Естественных голосов нет: звучание будет механическим."),
        h("div", { class: "list" }, deVoices.slice(0, 30).map(v => h("div", { class: "li" }, h("div", { class: "grow" }, v.name, h("span", { class: "small muted" }, " · " + v.lang)),
          isNatural(v) ? h("span", { class: "chip ok" }, "естественный") : h("span", { class: "chip" }, "обычный"), h("span", { class: "chip" }, voiceGender(v) === "m" ? "муж." : voiceGender(v) === "f" ? "жен." : "?"))))));
  };
  box._refresh = fill; fill();
  return h("div", { class: "wrap narrow" },
    crumbs(h("a", { href: "#home" }, "Главная"), "Голос"),
    h("h1", null, "Голос диктора"),
    h("p", { class: "lead", style: "margin:0" }, "Озвучка идёт через голоса вашего браузера. Самые живые голоса, почти как на экзамене:"),
    h("div", { class: "note info" }, h("b", null, "Mac: "), "Системные настройки → Универсальный доступ → Устной контент → Системный голос → Управлять голосами → Немецкий: скачайте Anna (Premium), Petra (Premium) или Markus/Yannick (Premium), затем перезапустите браузер. Лучше всего в Safari или Chrome. ", h("b", null, "Windows: "), "Microsoft Edge, голоса «Katja Online (Natural)», «Seraphina», «Conrad», «Killian». ", h("b", null, "Chrome: "), "«Google Deutsch». ", h("b", null, "iPhone / Mac: "), "скачайте улучшенный голос Anna или Helena в настройках «Устной контент». ", h("b", null, "Android: "), "Google TTS → Deutsch, скачайте голос высокого качества."),
    box);
}

/* ---------- mock exam ---------- */
function newExam() {
  TRY_SEEDS.clear();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const bq = pick(DB.B.filter(b => b.qs.length));
  const steps = [
    { sec: "l1", it: pick(DB.L1), part: "Lesen", t: "Lesen 1", per: 3 },
    { sec: "l2", it: pick(DB.L2.filter(x => x.part === 1)), part: "Lesen", t: "Lesen 2 · Text 1", per: 3 },
    { sec: "l2", it: pick(DB.L2.filter(x => x.part === 2)), part: "Lesen", t: "Lesen 2 · Text 2", per: 3 },
    { sec: "l3", it: pick(DB.L3), part: "Lesen", t: "Lesen 3", per: 3 },
    { sec: "l4", it: pick(DB.L4), part: "Lesen", t: "Lesen 4", per: 3 },
    { sec: "b", it: bq, only: "quiz", part: "Lesen", t: "Beschwerde 19–20", per: 3 },
    { sec: "bw", it: bq, only: "write", part: "Schreiben", t: "Письмо 21", write: true },
    { sec: "h1", it: pick(DB.H1), part: "Hören", t: "Hören 1", per: 3 },
    { sec: "h2", it: pick(DB.H2), part: "Hören", t: "Hören 2", per: 3 },
    { sec: "h3", it: pick(DB.H3), part: "Hören", t: "Hören 3", per: 3 },
    { sec: "h4", it: pick(DB.H4), part: "Hören", t: "Hören 4", per: 3 },
    { sec: "n", it: pick(DB.N), part: "Notiz", t: "Telefonnotiz" },
    { sec: "s1", it: pick(DB.S1), part: "Schreiben", t: "Sprachbausteine 1", per: 0.5 },
    { sec: "s2", it: pick(DB.S2), part: "Schreiben", t: "Sprachbausteine 2", per: 0.5 },
    { sec: "f", it: pick(DB.F), part: "Schreiben", t: "Форум 58", write: true },
    { sec: "sp1", it: pick(DB.SP1), part: "Sprechen", t: "Sprechen 1" },
    { sec: "sp2", it: pick(DB.SP2), part: "Sprechen", t: "Sprechen 2" },
    { sec: "sp3", it: pick(DB.SP3), part: "Sprechen", t: "Sprechen 3" },
  ];
  return { steps, i: -1, res: {} };
}
function examScore(E) {
  const P = { Lesen: 0, "Hören": 0, Schreiben: 0 };
  const notes = [], talk = [];
  E.steps.forEach((s, i) => {
    const r = E.res[i]; if (!r) { if (s.write) notes.push(s.t); return; }
    if (s.part === "Sprechen") { talk.push(r.pts.speak); return; }
    if (s.part === "Notiz") { if (r.pts) { P["Hören"] += r.pts.h; P.Schreiben += r.pts.s; } else { const f = r.sc / r.mx; P["Hören"] += 3 * f; P.Schreiben += 6 * f; } }
    else if (s.write) P.Schreiben += r.sc;
    else P[s.part] += r.sc * s.per;
  });
  // Sprechen: criterion I per Teil, criteria II–IV over everything said, in proportion to the parts that were done
  let lang = null;
  if (talk.length) {
    E.steps.forEach((s, i) => { if (s.part === "Sprechen" && !E.res[i]) notes.push(s.t); });
    const all = pxLanguage(talk.flatMap(d => d.texts), talk.reduce((a, d) => a + d.hints, 0));
    const share = talk.reduce((a, d) => a + d.max, 0) / 30;
    lang = { ...all, points: Math.round(all.sum * share * 10) / 10 };
    P.Sprechen = talk.reduce((a, d) => a + d.pts, 0) + lang.points;
  }
  Object.keys(P).forEach(k => P[k] = Math.round(P[k] * 10) / 10);
  return { P, notes, lang };
}
// the written exam runs in three timed blocks (telc DTB B2): Lesen 65 min, Hören 25 min, Sprachbausteine und Schreiben 35 min; then the oral exam
const EXAM_BLOCKS = { A: ["Lesen · Lesen und Schreiben", 65], B: ["Hören · Hören und Schreiben", 25], C: ["Sprachbausteine und Schreiben", 35], D: ["Sprechen", 16] };
const blockOf = (sec) => /^sp/.test(sec) ? "D" : /^(l|b)/.test(sec) ? "A" : /^(h|n)/.test(sec) ? "B" : "C";
function blockTimer(E, sec) {
  const k = blockOf(sec), [name, min] = EXAM_BLOCKS[k];
  E.t0 = E.t0 || {}; if (!E.t0[k]) E.t0[k] = Date.now();
  const out = h("span", { class: "mono" });
  const box = h("div", { class: "examtimer" }, h("span", null, name), out);
  const tick = () => {
    if (box._shown && !box.isConnected) return clearInterval(iv); // page left: stop
    box._shown = box.isConnected;
    const left = Math.round((E.t0[k] + min * 60000 - Date.now()) / 1000);
    out.textContent = left > 0 ? `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}` : "Zeit ist um";
    box.classList.toggle("over", left <= 0); box.classList.toggle("soon", left > 0 && left <= 300);
  };
  const iv = setInterval(tick, 1000); tick();
  return box;
}
// cover page of the Antwortbogen S30: before the exam the candidate fills in the data fields
function coverEl() {
  const c = cand();
  const inp = (k, label) => { const i = h("input", { class: "in", value: c[k] || "", maxlength: 20, autocomplete: "off", "aria-label": label, oninput: () => { const x = cand(); x[k] = i.value; store.set("cand", x); } }); return h("label", { class: "cv-f" }, i, h("small", null, label)); };
  return h("div", { class: "cover" },
    h("div", { class: "cv-head" }, h("b", null, "Deutsch-Test für den Beruf"), h("span", null, "Antwortbogen S30")),
    h("p", { class: "small", style: "margin:0" }, "Как на экзамене: перед началом заполните данные на бланке ответов. Они появятся в шапке каждой страницы бланка."),
    inp("fam", L7("Familienname", "Surname", "Nom", "Cognome", "Soyadı", "Фамилия")),
    inp("vor", L7("Vorname", "First Name", "Prénom", "Nome", "Adı", "Имя")));
}
function viewExam() {
  if (!EXAM) EXAM = newExam();
  const E = EXAM;
  const steps = h("div", { class: "examsteps" }, E.steps.map((s, i) => h("span", { class: i === E.i ? "on" : E.res[i] ? "done" : "" }, s.t)));
  if (E.i < 0) {
    return h("div", { class: "wrap narrow" },
      crumbs(h("a", { href: "#home" }, "Главная"), "Пробный экзамен"),
      h("h1", null, "Пробный экзамен"),
      h("p", { class: "lead", style: "margin:0" }, "Случайный вариант каждой части, как на настоящем экзамене: ответы проверяются в конце части, каждое аудио звучит один раз, транскрипт скрыт. Письма проверяются без ИИ или с ИИ, а в части Sprechen с вами говорит виртуальный собеседник. Любую часть можно пропустить."),
      steps,
      h("div", { class: "card stack" }, h("div", { class: "eyebrow" }, "Время на экзамене"),
        h("p", { style: "margin:0" }, "Lesen + Lesen und Schreiben: 65 минут · Hören + Hören und Schreiben: 25 минут · Sprachbausteine + Schreiben: 35 минут. Всего 125 минут. Таймер блока идёт с первой части блока, паузу между блоками можно делать."),
        h("p", { class: "small muted", style: "margin:0" }, "После письменной части идёт Sprechen: около 16 минут. Для голосовых ответов откройте страницу в Chrome, Edge или Safari и разрешите микрофон."),
        coverEl(),
        h("div", { class: "row" }, h("button", { class: "btn primary", onclick: () => { E.i = 0; render(); } }, "Начать экзамен"), h("button", { class: "btn", onclick: () => { EXAM = newExam(); render(); } }, "🎲 Другие варианты"))));
  }
  if (E.i >= E.steps.length) return examResult(E, steps);
  const s = E.steps[E.i];
  const done = !!E.res[E.i];
  const last = E.i === E.steps.length - 1;
  const label = (d) => last ? (d ? "Посмотреть результат →" : "Пропустить и посмотреть результат →") : d ? "Следующая часть →" : "Пропустить часть →";
  let leave = null; // a letter or a conversation that was not rated yet is rated when the part is left
  const nexts = [0, 1].map(() => h("button", { class: "btn " + (done ? "primary" : ""), onclick: () => { if (leave) leave(); E.i++; render(); } }, label(done)));
  const mark = (sc, mx, pts) => { E.res[E.i] = { sc, mx, pts }; nexts.forEach(b => { b.className = "btn primary"; b.textContent = label(true); }); };
  const ctx = { onDone: mark, onWriteDone: mark, onSpeakDone: (d) => mark(d.pts, d.max, { speak: d }), onLeave: (fn) => { leave = fn; }, onSkip: () => { E.i++; render(); } };
  const talking = s.part === "Sprechen";
  const S = SEC[s.sec];
  const timer = blockTimer(E, s.sec);
  LAST_QZ = null;
  const shown = shuffleForAttempt(s.sec, s.it, attemptSeed(vidOf(s.sec, s.it)));
  const body = s.only ? rBeschwerde(shown, "exam", ctx, s.only) : RENDER[s.sec](shown, "exam", ctx);
  const qz = LAST_QZ;
  return h("div", { class: "wrap" },
    crumbs(h("a", { href: "#home" }, "Главная"), "Пробный экзамен", `часть ${E.i + 1} из ${E.steps.length}`),
    steps, timer,
    h("div", { class: "spread" }, h("div", { class: "stack", style: "gap:4px" }, h("div", { class: "eyebrow" }, talking ? `Sprechen · Teil ${s.sec.slice(2)}` : `${S.grp} · задания ${s.only === "quiz" ? "19–20" : s.only === "write" ? "21" : S.nums}`), h("h1", null, s.t)), nexts[0]),
    h("p", { class: "lead", style: "margin:0" }, talking ? "Устный экзамен: вместо партнёра и экзаменатора здесь виртуальный собеседник. Отвечайте вслух, как на экзамене." : s.only === "quiz" ? "Прочитайте записку и письмо клиента и ответьте на вопросы 19–20. Письмо напишете на следующем шаге." : S.task),
    paperOn(s.sec === "b" || !s.only ? s.sec : "x") ? sheetEl(s.sec, S, shown, body, qz) : body,
    h("div", { class: "row", style: "justify-content:flex-end" }, nexts[1]));
}
function examResult(E, steps) {
  const { P, notes, lang } = examScore(E);
  const cls = (v) => v >= 36 ? "ok" : v >= 24 ? "warn" : "bad";
  const parts = Object.entries(P);
  const strong = parts.filter(([, v]) => v >= 36).length, mid = parts.filter(([, v]) => v >= 24 && v < 36).length;
  const sum = Math.round(parts.reduce((a, [, v]) => a + v, 0) * 10) / 10;
  // at most one subtest may be between 24 and 36; with Sprechen the whole exam needs 144 of 240
  const full = parts.length === 4;
  const pass = strong >= parts.length - 1 && strong + mid === parts.length && (!full || sum >= 144);
  const SP_MAX = { sp1: 12, sp2: 8, sp3: 10 };
  const rows = E.steps.map((s, i) => { const r = E.res[i], talking = s.part === "Sprechen"; const pts = !r ? null : s.write || talking ? r.sc : s.part === "Notiz" ? (r.pts ? Math.round((r.pts.h + r.pts.s) * 10) / 10 : Math.round(9 * r.sc / r.mx * 10) / 10) : r.sc * s.per;
    const mx = talking ? SP_MAX[s.sec] : s.write ? (s.sec === "f" ? 29 : 19) : s.part === "Notiz" ? 9 : (r ? r.mx : 0) * s.per;
    return h("tr", null, h("td", null, s.t), h("td", null, SEC[s.sec].label(s.it)), h("td", { class: "mono" }, pts == null ? "—" : `${pts}${mx ? " / " + mx : ""}`)); });
  if (lang) rows.push(h("tr", null, h("td", null, "Sprechen II–IV"), h("td", null, "Беглость, грамматика, словарный запас"), h("td", { class: "mono" }, `${lang.points} / 30`)));
  // the detailed corrections of the letters and conversations stay available after the exam
  const reviews = E.steps.map((s, i) => { const p = E.res[i] && E.res[i].pts; const d = p && p.letter ? ltReport(p.letter) : p && p.speak ? pxReport(p.speak) : null;
    return d ? h("details", { class: "card px-review" }, h("summary", null, h("span", null, "Разбор ошибок"), " · ", h("span", null, s.t)), d) : null; });
  return h("div", { class: "wrap narrow" },
    crumbs(h("a", { href: "#home" }, "Главная"), "Пробный экзамен", "Результат"),
    steps,
    h("h1", null, "Результат пробного экзамена"),
    h("div", { class: "card stack" },
      h("div", { class: "stats" }, parts.map(([k, v]) => h("div", { class: "stat" }, h("div", { class: "v" }, `${v}`, h("span", { class: "small muted" }, " / 60")), h("div", { class: "l" }, h("span", { class: "chip " + cls(v) }, k))))),
      h("div", { class: "note " + (pass ? "info" : "") },
        h("b", null, pass ? (full ? "Экзамен сдан. Так держать!" : "Письменная часть сдана. Так держать!") : "Пока не сдано."),
        " ", h("span", { class: "mono" }, `${sum} / ${parts.length * 60}`), " ",
        pass ? null : h("span", null, full ? "Нужно от 144 баллов из 240 и от 36 в каждой части (одна может быть 24–36). Посмотрите разбор и повторите слабые части." : "Нужно от 36 баллов в каждой части (одна может быть 24–36). Посмотрите «Ошибки» и повторите слабые части.")),
      notes.length ? h("p", { class: "small muted", style: "margin:0" }, notes.map(x => [h("span", null, x), ": ", h("span", null, "не оценено"), ". "]), h("span", null, "Неоценённые части считаются как 0.")) : null,
      h("p", { class: "small muted", style: "margin:0" }, full ? "Проверка без ИИ и виртуальный собеседник считают баллы по правилам: это ориентир, а не оценка экзаменатора." : "Sprechen (ещё 60 баллов) не пройден, поэтому результат посчитан только по письменной части.")),
    h("div", { class: "card tw" }, h("table", { class: "score" }, h("tr", null, h("th", null, "Часть"), h("th", null, "Вариант"), h("th", null, "Баллы")), rows)),
    reviews,
    h("div", { class: "row" }, h("button", { class: "btn primary", onclick: () => { EXAM = newExam(); render(); } }, "Новый пробный экзамен"), h("a", { class: "btn", href: "#review" }, "Мои ошибки")));
}

/* ---------- router ---------- */
function updateNav() {
  const n = Object.keys(store.get("wrong", {})).length;
  const a = document.querySelector('.nav a[href="#review"]'); if (!a) return;
  let c = a.querySelector(".cnt");
  if (!n) { if (c) c.remove(); return; }
  if (!c) { c = h("span", { class: "cnt" }); a.append(c); }
  c.textContent = n;
}
/* ---------- candidate data: the cover page of the Antwortbogen S30, filled in on the first visit ----------
   Stored only in this browser (localStorage), never sent anywhere. */
const LANG_CODES = [["001", "Deutsch"], ["002", "English"], ["003", "Français"], ["004", "Español"], ["005", "Italiano"], ["006", "Português"], ["007", "Magyar"],
  ["008", "Polski"], ["009", "Русский язык"], ["010", "Český jazyk"], ["011", "Türkçe"], ["012", "عربي"], ["013", "汉语"], ["000", "andere/other"]];
// official German label plus its translation into the chosen interface language (none for German); Arabic is not on the printed form, so it is added here
const L7_AR = { "E-Mail *": "البريد الإلكتروني *", "Kennwort * (mindestens 6 Zeichen)": "كلمة المرور * (6 أحرف على الأقل)", "Kennwort (nur zum Wechseln des Kontos)": "كلمة المرور (لتغيير الحساب فقط)", "männlich": "ذكر", "weiblich": "أنثى", "Testversion": "نسخة الاختبار", "Familienname": "اللقب", "Vorname": "الاسم الأول", "Geburtsdatum": "تاريخ الميلاد", "Geburtsort": "مكان الميلاد",
  "Erstsprache": "اللغة الأولى", "Geschlecht": "الجنس", "Straße und Hausnummer": "الشارع ورقم المنزل", "Postleitzahl und Ort": "الرمز البريدي والمدينة", "Prüfungszentrum": "مركز الامتحان", "Prüfungsdatum": "تاريخ الامتحان" };
// Ukrainian is not on the printed form either
const L7_UK = { "Familienname": "Прізвище", "Vorname": "Ім'я", "männlich": "чоловіча", "weiblich": "жіноча", "Geburtsdatum": "Дата народження", "Geburtsort": "Місце народження",
  "Erstsprache": "Рідна мова", "Geschlecht": "Стать", "Straße und Hausnummer": "Вулиця й будинок", "Postleitzahl und Ort": "Індекс і місто", "Prüfungszentrum": "Екзаменаційний центр", "Prüfungsdatum": "Дата іспиту" };
const L7 = (de, en, fr, it, tr, ru) => { const t = { en, fr, it, tr, ru, ar: L7_AR[de], uk: L7_UK[de] }[curLang()]; return t ? de + " · " + t : de; };
// sign-up / sign-in card (and the profile of a signed-in account). Required at sign-up: surname, first name, e-mail, phone, password, group.
// The Antwortbogen fields (birth date, address, …) are optional and only used for the printed answer sheet.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneOk = v => /^\+?[\d\s().\/-]{6,24}$/.test(v) && v.replace(/\D/g, "").length >= 7;
let regMode = "reg"; // "reg" (new account) | "login" (existing account)
function viewProfile(first) {
  const c = cand();
  const dm = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(c.geb || ""); // older entries were typed as TT.MM.JJJJ
  if (dm) c.geb = `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
  const signedIn = cloudOn();
  const mode = signedIn ? "edit" : regMode;
  const reg = mode === "reg";
  const fixed = signedIn && c.done && !!c.role; // an existing account keeps its role and group
  const field = (label, input, wide) => h("label", { class: "reg-field" + (wide ? " wide" : "") }, h("span", null, label), input);
  const inp = (name, attrs) => h("input", { class: "reg-input", name, value: c[name] || "", ...attrs });
  const err = h("p", { class: "reg-error", role: "alert", hidden: true });
  const fail = t => { err.textContent = t; err.hidden = false; err.scrollIntoView({ block: "nearest" }); };
  const seg = (items, cur, on) => h("div", { class: "reg-seg", role: "group" }, items.map(([v, l]) =>
    h("button", { type: "button", class: cur === v ? "on" : "", "aria-pressed": cur === v, onclick: () => on(v) }, l)));

  // who are you: a student picks a group; an organizer names a new group (approved by the main administrator)
  let role = c.role || "student";
  const grpSel = h("select", { class: "reg-input", name: "group", disabled: fixed }, h("option", { value: "" }, "— выберите группу —"),
    c.group ? h("option", { value: c.group, selected: true }, c.groupName || c.group) : null);
  const grpRow = field("Ваша группа *", grpSel, true);
  const orgRow = field("Название вашей группы *", inp("gname", { value: c.groupName || "", maxlength: 60, disabled: fixed, placeholder: "Deutsch B2 Berlin" }), true);
  const roleSeg = h("div", { class: "reg-who" });
  const syncWho = () => {
    roleSeg.replaceChildren(h("span", { class: "reg-label" }, "Кто вы? *"), seg([["student", "Я ученик"], ["org", "Я организатор группы"]], role, v => { if (!fixed) { role = v; syncWho(); } }));
    grpRow.hidden = role === "org"; orgRow.hidden = role !== "org";
  };
  syncWho();
  if (!fixed && mode !== "login") fetch("/api/groups").then(r => r.json()).then(j => {
    const list = (j && j.groups) || [];
    // the open group comes first for people without a teacher
    const pub = list.filter(g => g.code === "PUBLIC"), rest = list.filter(g => g.code !== "PUBLIC");
    pub.forEach(g => { if (g.code !== c.group) grpSel.append(h("option", { value: g.code }, "Общая группа: занимаюсь сам, без учителя")); });
    if (rest.length) grpSel.append(h("option", { disabled: true }, "──────────"));
    rest.forEach(g => { if (g.code !== c.group) grpSel.append(h("option", { value: g.code }, g.name)); });
  }).catch(() => {});

  const mail = c.email || (cloud.s && cloud.s.email && !/@dtb-trainer\.app$/.test(cloud.s.email) ? cloud.s.email : "");
  const emailIn = inp("email", { type: "email", value: mail, autocomplete: "email", placeholder: "name@example.com", maxlength: 120, required: true, readonly: signedIn, dir: "ltr" });
  const pwIn = h("input", { class: "reg-input", type: "password", name: "pw", autocomplete: reg ? "new-password" : "current-password", placeholder: "••••••", minlength: 6, dir: "ltr" });
  const lang = h("select", { class: "reg-input", name: "sprache" }, h("option", { value: "" }, "—"), LANG_CODES.map(([v, l]) => h("option", { value: v, selected: c.sprache === v }, `${v} - ${l}`)));
  const sex = h("select", { class: "reg-input", name: "geschl" }, h("option", { value: "" }, "—"),
    h("option", { value: "m", selected: c.geschl === "m" }, L7("männlich", "male", "masculin", "maschile", "erkek", "мужской")),
    h("option", { value: "w", selected: c.geschl === "w" }, L7("weiblich", "female", "féminin", "femminile", "kadın", "женский")));
  const sheet = h("details", { class: "reg-more" }, h("summary", null, "Данные для бланка ответов (необязательно)"),
    h("div", { class: "reg-grid" },
      field(L7("Geburtsdatum", "Date of Birth", "Date de naissance", "Data di nascita", "Doğum tarihi", "Дата рождения"), inp("geb", { type: "date" })),
      field(L7("Geburtsort", "Place of Birth", "Lieu de naissance", "Luogo di nascita", "Doğum yeri", "Место рождения"), inp("gort", { maxlength: 30 })),
      field(L7("Erstsprache", "First Language", "Langue maternelle", "Madrelingua", "Anadili", "Родной язык"), lang),
      field(L7("Geschlecht", "Sex", "Sexe", "Sesso", "Cinsiyeti", "Пол"), sex),
      field(L7("Straße und Hausnummer", "Street and number", "Rue et numéro", "Via e numero civico", "Sokak ve numara", "Улица и дом"), inp("str", { maxlength: 30 })),
      field(L7("Postleitzahl und Ort", "Postcode and town", "Code postal et ville", "CAP e città", "Posta kodu ve şehir", "Индекс и город"), inp("ort", { maxlength: 30 })),
      field(L7("Prüfungszentrum", "Examination Centre", "Centre d'examen", "Centro d'esame", "Sınav merkezi", "Экзаменационное учреждение"), inp("zentrum", { maxlength: 30 })),
      field(L7("Prüfungsdatum", "Date of Examination", "Date d'examen", "Data dell'esame", "Sınav tarihi", "Дата экзамена"), inp("datum", { type: "date" }))));

  const person = h("div", { class: "reg-grid" },
    field("Фамилия *", inp("fam", { maxlength: 30, autocomplete: "family-name", required: true })),
    field("Имя *", inp("vor", { maxlength: 30, autocomplete: "given-name", required: true })),
    field("E-mail *", emailIn),
    field("Телефон (WhatsApp) *", inp("tel", { type: "tel", maxlength: 24, autocomplete: "tel", placeholder: "+49 151 2345678", dir: "ltr" })));
  const form = h("form", { class: "reg-form", autocomplete: "on", novalidate: true },
    mode === "login"
      ? h("div", { class: "reg-grid" }, field("E-mail *", emailIn, true), field("Пароль *", pwIn, true))
      : h("div", null, roleSeg, person, reg ? h("div", { class: "reg-grid" }, field("Пароль * (минимум 6 символов)", pwIn, true)) : null, grpRow, orgRow, sheet),
    reg ? priceBox() : null,
    reg ? h("p", { class: "reg-note" }, "После регистрации на e-mail придёт письмо с подтверждением. Доступ откроется после разрешения администратора: напишите ему в WhatsApp. Пожалуйста, только сообщение, не звоните.") : null,
    err,
    h("button", { class: "reg-btn", type: "submit" }, mode === "login" ? "Войти" : reg ? "Зарегистрироваться" : "Сохранить"));

  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form), x = {};
    for (const [k, v] of fd.entries()) x[k] = String(v).trim();
    const pw = x.pw || ""; delete x.pw;
    x.email = String(emailIn.value || "").trim().toLowerCase();
    if (mode !== "login" && (!x.fam || !x.vor)) return fail("Укажите фамилию и имя.");
    if (!EMAIL_RE.test(x.email)) return fail("Укажите правильный e-mail: по нему проходят регистрация и вход.");
    if (mode !== "login") {
      if (!phoneOk(x.tel || "")) return fail("Укажите номер телефона с WhatsApp, например +49 151 2345678.");
      if (!fixed && role === "org" && !x.gname) return fail("Укажите название группы.");
      if (!fixed && role !== "org" && !x.group) return fail("Выберите свою группу.");
    }
    if (!signedIn && pw.length < 6) return fail("Введите пароль (минимум 6 символов).");
    const who = fixed || mode === "login" ? null : role === "org"
      ? { role: "org", groupName: x.gname }
      : { role: "student", group: x.group, groupName: (grpSel.selectedOptions[0] || {}).textContent || "" };
    delete x.group; delete x.gname;
    const filled = {}; Object.entries(x).forEach(([k, v]) => { if (v) filled[k] = v; });
    const btn = form.querySelector(".reg-btn");
    if (!signedIn) {
      err.hidden = true; btn.disabled = true;
      try { localStorage.removeItem("dtb.cand"); } catch {} // take the name saved in the cloud, if there is one
      try { await cloudConnect({ ...x }, pw, { login: mode === "login" }); }
      catch (ex) { btn.disabled = false; if (mode !== "login") store.set("cand", { ...c, ...x, done: false }); return fail(cloudErrText(ex)); }
    }
    const cc = cand();
    let next = mode === "login" ? { ...cc, email: x.email } : { ...cc, ...filled };
    if (who && !(cc.role && (cc.group || cc.role === "org"))) next = { ...next, ...who }; // an account from the cloud keeps its own group
    if (next.role === "org" && !next.group && next.groupName) {
      try { const g = await cloudGroupRequest(next.groupName, x.email); next.group = g.code; next.groupName = g.name; }
      catch (ex) { btn.disabled = false; store.set("cand", { ...next, done: false }); return fail(ex.message || "Не удалось создать группу."); }
    }
    store.set("cand", { ...next, done: true });
    location.hash = first ? (location.hash && location.hash !== "#profile" ? location.hash : "#home") : "#home";
    render();
  };
  const reset = h("button", { type: "button", class: "reg-link", onclick: async () => {
    const m = String(emailIn.value || "").trim().toLowerCase();
    if (!EMAIL_RE.test(m)) return fail("Сначала укажите e-mail.");
    try { await cloudResetPw(m); err.replaceChildren(h("span", null, "Письмо для сброса пароля отправлено:"), " ", h("b", { dir: "ltr" }, m)); }
    catch { err.textContent = "Не удалось отправить письмо. Проверьте e-mail."; }
    err.hidden = false;
  } }, "Забыли пароль?");
  const out = signedIn ? h("button", { type: "button", class: "reg-link", onclick: () => { cloudOff(true); store.set("cand", { fam: "", vor: "" }); regMode = "login"; render(); } }, "Выйти / сменить аккаунт") : null;
  return h("div", { class: "reg" },
    h("div", { class: "reg-card" },
      h("div", { class: "reg-top" }, h("span", { class: "reg-mark" }, "DTB"), h("span", { class: "reg-brand" }, h("b", null, "DTB B2 Beruf"), h("span", null, "Тренажёр к экзамену telc"))),
      h("h1", null, mode === "login" ? "Вход" : reg ? "Регистрация" : "Данные участника"),
      h("p", { class: "reg-sub" }, mode === "login" ? "Войдите с e-mail и паролем, которые вы указали при регистрации. Прогресс подтянется из облака." : reg ? "Создайте аккаунт: прогресс сохраняется в облаке и доступен на любом устройстве." : "Эти данные видит ваш преподаватель."),
      signedIn ? null : seg([["reg", "Регистрация"], ["login", "Вход"]], mode, v => { regMode = v; render(); }),
      form,
      h("div", { class: "reg-links" }, mode === "edit" ? null : reset, out, first || signedIn ? null : h("a", { class: "reg-link", href: "#home" }, "Назад"))));
}
// prices: the trainer alone, or the trainer with the AI that checks homework
// payment under a price card: the PayPal.me link with the amount filled in, then the receipt to the administrator on
// WhatsApp. The administrator checks the payment and opens access by hand; the month starts then.
// the administrator's PayPal.me (the server may send another one as `pay`, PAYPAL_ME) and WhatsApp with a ready text
const PAY_ME = "https://paypal.me/RustemDzhuraiev";
const payMe = () => cloud.pay || PAY_ME;
function waHref(text) {
  const m = String(cloud.contact || "").match(/\+?\d[\d\s().\/-]{5,}\d/), digits = m ? m[0].replace(/\D/g, "") : "";
  return digits ? "https://wa.me/" + digits + "?text=" + encodeURIComponent(text) : "";
}
function whoText() {
  const c = cand(), mail = (cloud.s && cloud.s.email) || c.email || "";
  return "\nName: " + [c.fam, c.vor].filter(Boolean).join(" ") + "\nE-Mail: " + mail + (c.groupName ? "\nGruppe: " + c.groupName : "");
}
function waBtn(text, label, cls) {
  const href = waHref(text);
  return href ? h("a", { class: "reg-btn wa " + (cls || ""), href, target: "_blank", rel: "noopener" }, label)
    : h("p", { class: "reg-note" }, "Номер администратора пока не указан.");
}
// the first thing a new student sees: pay now, ask for a free trial, or say "I have paid, please activate"
function accessChoice(expired) {
  const opt = (n, title, note, ...body) => h("div", { class: "choice-card" },
    h("div", { class: "choice-head" }, h("span", { class: "choice-num" }, String(n)), h("b", null, title)),
    note ? h("p", { class: "reg-note" }, note) : null, ...body);
  let n = 0;
  return h("div", { class: "choice" },
    h("div", { class: "price-head" }, "Как получить доступ"),
    opt(++n, "Оплатить подписку", "Оплата через PayPal. Сумма уже подставлена.",
      h("div", { class: "choice-pay" },
        h("a", { class: "reg-btn pay-link", href: payMe() + "/5EUR", target: "_blank", rel: "noopener" }, h("span", null, "Тренажёр"), " · 5 €"),
        h("a", { class: "reg-btn pay-link best", href: payMe() + "/10EUR", target: "_blank", rel: "noopener" }, h("span", null, "Тренажёр + ИИ"), " · 10 €"))),
    expired ? null : opt(++n, "Попробовать бесплатно 3 дня", "Напишите администратору, и он включит пробный период.",
      waBtn("Hallo! Ich möchte den DTB-B2-Beruf-Trainer 3 Tage kostenlos testen." + whoText(), "Запросить пробный период", "ghost")),
    opt(++n, "Я уже оплатил(а)", "Отправьте скриншот оплаты. Администратор проверит его и откроет доступ, с этого дня начнётся месяц подписки.",
      waBtn("Hallo! Ich habe per PayPal bezahlt. Bitte schalten Sie meinen Zugang frei, der Beleg ist im Anhang." + whoText(), "Активируйте мой доступ", "ghost")),
    h("p", { class: "contact-warn" }, "📵 ", h("span", null, "Только сообщения, пожалуйста, не звоните.")));
}
function priceBox(pay) {
  return h("div", { class: "price" },
    h("div", { class: "price-head" }, "Стоимость подписки"),
    h("div", { class: "price-grid" },
      h("div", { class: "price-card" },
        h("div", { class: "price-name" }, "Тренажёр"),
        h("div", { class: "price-sum", dir: "ltr" }, h("b", null, "5 €"), h("span", null, " / ", h("span", null, "месяц"))),
        h("p", null, "Все задания экзамена, проверка ответов, работа над ошибками и рейтинг группы. Без ИИ."),
        null),
      h("div", { class: "price-card best" },
        h("span", { class: "price-tag" }, "Лучшая подготовка"),
        h("div", { class: "price-name" }, "Тренажёр + ИИ"),
        h("div", { class: "price-sum", dir: "ltr" }, h("b", null, "10 €"), h("span", null, " / ", h("span", null, "месяц"))),
        h("p", null, "Всё из тарифа «Тренажёр» и ИИ, который проверяет домашние задания, письма и устные ответы и помогает лучше подготовиться к экзамену."),
        null)));
}
// waiting room: the account exists, but the teacher has not admitted it yet
function viewPending() {
  const c = cand(), mail = (cloud.s && cloud.s.email) || c.email || "";
  const sent = store.get("mailsent", "") === mail;
  const msg = h("p", { class: "reg-note", hidden: true });
  if (!cloud.checked) { cloudAccess().then(() => { cloud.checked = true; render(); }); return h("div", { class: "wrap narrow" }, h("p", { class: "lead" }, "Проверяем доступ…")); }
  const org = c.role === "org";
  return h("div", { class: "reg" },
    h("div", { class: "reg-card wide" },
      h("div", { class: "reg-top" }, h("span", { class: "reg-mark" }, "DTB"), h("span", { class: "reg-brand" }, h("b", null, "DTB B2 Beruf"), h("span", null, "Тренажёр к экзамену telc"))),
      h("h1", null, cloud.expired ? (cloud.sub && cloud.sub.trial ? "Пробный период закончился" : "Подписка закончилась") : "Ожидает разрешения"),
      cloud.expired ? h("p", { class: "reg-sub" }, "Доступ закрыт, ваш прогресс сохранён.") : null,
      h("p", { class: "reg-sub" }, h("span", null, sent ? "Регистрация прошла. Мы отправили письмо с подтверждением на адрес:" : "Вы вошли как:"), " ", h("b", { dir: "ltr" }, mail)),
      cloud.expired ? h("p", null, "Чтобы продолжить, оплатите 5 € в месяц (без ИИ) или 10 € в месяц (с ИИ) и напишите администратору в WhatsApp.") : null,
      org ? h("p", null, h("span", null, "Ваша группа ждёт одобрения главного администратора:"), " ", h("b", null, c.groupName || ""), ". ", h("span", null, "После одобрения откроется тренажёр, а кабинет группы будет по адресу /admin (вход «Организатор группы» с вашим e-mail и паролем)."))
        : accessChoice(cloud.expired),
      !org && !cloud.expired && sent ? h("p", { class: "reg-note" }, "Подтвердите e-mail: откройте письмо и нажмите на ссылку.") : null,
      !org && c.groupName ? h("p", { class: "reg-note" }, h("span", null, "Ваша группа:"), " ", h("b", null, c.groupName)) : null,
      contactBlock(cloud.contact, c, mail),
      org ? null : priceBox(),
      msg,
      h("div", { class: "reg-actions" },
        h("button", { class: "reg-btn", onclick: async () => { msg.hidden = false; msg.textContent = "Проверяем…"; if (await cloudAccess()) render(); else msg.textContent = "Доступ ещё не подтверждён."; } }, "Проверить снова"),
        h("a", { class: "reg-link", href: "#profile" }, "Сменить аккаунт"))));
}
// teacher's WhatsApp from VERIFY_CONTACT, shown in full; the button opens WhatsApp with a ready request (no call button: write, don't call)
function contactBlock(contact, c, mail) {
  contact = String(contact || "").trim();
  if (!contact) return h("p", { class: "reg-note" }, "Номер администратора пока не указан.");
  const m = contact.match(/\+?\d[\d\s().\/-]{5,}\d/), digits = m ? m[0].replace(/\D/g, "") : "";
  c = c || {};
  const text = "Hallo! Ich bitte um Zugang zum DTB-B2-Beruf-Trainer.\nName: " + [c.fam, c.vor].filter(Boolean).join(" ") + "\nE-Mail: " + (mail || "") + (c.groupName ? "\nGruppe: " + c.groupName : "") + "\nTarif: 5 € / 10 € (mit KI)";
  return h("div", { class: "contact-box" },
    h("div", { class: "contact-label" }, "WhatsApp администратора:"),
    h("div", { class: "contact-num", dir: "ltr" }, contact),
    h("div", { class: "contact-warn" }, "📵 ", h("span", null, "Только сообщения, пожалуйста, не звоните.")),
    digits ? h("a", { class: "reg-btn wa", href: "https://wa.me/" + digits + "?text=" + encodeURIComponent(text), target: "_blank", rel: "noopener" }, "Написать в WhatsApp") : null);
}
// header badge: who is signed in on this device. Only the first name is shown so the header stays on one line; the full name is in the tooltip.
function updateWho() {
  const top = document.querySelector(".top-in"); if (!top) return;
  let a = top.querySelector(".who");
  const c = cand();
  const menu = document.querySelector(".nav .more-menu");
  const dropCab = () => { const x = document.querySelector(".more-cab"); if (x) x.remove(); };
  if (!c.done) { if (a) a.remove(); dropCab(); return; }
  if (!a) { a = h("a", { class: "who", href: "#profile" }); top.insertBefore(a, top.querySelector(".langsw")); }
  const full = `${c.vor || ""} ${c.fam || ""}`.trim();
  const short = c.vor || c.fam || String(c.email || "").split("@")[0];
  // the translator pass does not watch attributes, so the header's hints are set in the interface language right here
  const label = trText("Данные участника", curLang());
  a.title = [full, c.email].filter(Boolean).join(" · ") || label;
  a.setAttribute("aria-label", label);
  const kids = [h("span", { class: "who-ico", "aria-hidden": "true" }, "👤"), h("span", { class: "who-name" }, short)];
  if (cloudOn()) kids.push(h("span", { class: "who-ico who-cloud", title: "Cloud", "aria-hidden": "true" }, "☁"));
  a.replaceChildren(...kids);
  // the group cabinet link lives in the "More" menu
  if (c.role === "org" && cloud.ok && menu) { if (!menu.querySelector(".more-cab")) menu.append(h("a", { class: "more-cab", href: "/admin" }, "👥 ", h("span", null, "Кабинет группы"))); }
  else dropCab();
}
function render() {
  stopAll();
  const r = (location.hash || "#home").slice(1);
  const [sec, idx] = r.split(".");
  let v;
  if ((!cand().done || !cloudOn()) && sec !== "profile") v = viewProfile(true);
  else if (sec === "profile") v = viewProfile(!cloudOn());
  else if (!cloud.ok) v = viewPending();
  else if (sec === "review") v = viewReview();
  else if (sec === "exam") v = viewExam();
  else if (sec === "voice") v = viewVoice();
  else if (sec === "learn") v = viewLearn();
  else if (sec === "progress") v = viewProgress();
  else if (sec === "leaderboard") v = viewLeaderboard();
  else if (SEC[sec]) v = idx ? viewItem(sec, +idx) : viewSec(sec);
  else v = viewHome();
  app().replaceChildren(v);
  const top = ["home", "review", "exam", "voice", "learn", "progress", "leaderboard"].includes(sec) ? sec : "home";
  document.querySelectorAll(".nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + (SEC[sec] ? "" : top)));
  const more = document.querySelector(".nav .more");
  if (more) { more.open = false; more.classList.toggle("on", !!more.querySelector(".more-menu a.on")); }
  // before sign-in (and while waiting for access) the sections cannot be opened: the header shows only theme and language
  document.body.classList.toggle("pre", !(cand().done && cloudOn() && cloud.ok));
  refreshAI(); updateNav(); updateWho();
}
let lastHash = location.hash;
window.addEventListener("hashchange", () => { render(); if (location.hash !== lastHash) window.scrollTo(0, 0); lastHash = location.hash; });
try { localStorage.removeItem("dtb.mode"); } catch {}
initTheme();
initLang();
// "More" menu in the header: closes on a click outside or on Escape
document.addEventListener("click", (e) => { const m = document.querySelector(".nav .more[open]"); if (m && !m.contains(e.target)) m.open = false; });
document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; const m = document.querySelector(".nav .more[open]"); if (m) { m.open = false; m.querySelector("summary").focus(); } });
cloudBoot(() => render());
audioReady.then(render);
})();

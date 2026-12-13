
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
  // confirmation letter; its link leads back to the site, which then opens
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

// access to the trainer: the server decides (GET /api/access): confirmed e-mail, then one free day, then paid months
cloud.ok = store.get("approved", false) === true; cloud.contact = store.get("contact", ""); cloud.pay = store.get("pay", "");
cloud.sub = store.get("sub", null); cloud.expired = false; cloud.needMail = false; cloud.owner = false;
// the confirmation letter once more (the link leads back to the site)
async function cloudResendMail() {
  const idToken = await fbToken();
  const send = extra => fbReq("sendOobCode", { requestType: "VERIFY_EMAIL", idToken, ...extra });
  try { await send({ continueUrl: location.origin + "/#home" }); }
  catch (e) { if (/TOO_MANY_ATTEMPTS/.test(e.msg || "")) throw e; await send({}); }
}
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
      cloud.needMail = j.needMail === true; cloud.owner = j.owner === true;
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
    const state = () => [cloud.ok, cloud.expired, cloud.needMail, cloud.sub && cloud.sub.until].join("|");
    const was = state();
    await cloudAccess();
    plan();
    if (state() !== was) onChange();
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
  cloud.s = null; cloud.id = null; cloud.ok = false; cloud.sub = null; cloud.expired = false; cloud.needMail = false; cloud.owner = false; cloud.checked = false;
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

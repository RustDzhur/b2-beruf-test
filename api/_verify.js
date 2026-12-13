// Who may use the trainer right now (GET /api/access).
// The browser proves who it is with its Firebase ID token (Authorization: Bearer ...), which is checked against Google.
// Admission is in _admit.js (Firestore `admitted`), the term of access in _subs.js (Firestore `subs`); both are read
// and written only on the server, so a student cannot grant access to himself or herself.
const crypto = require("crypto");
const admin = require("./_admin.js");

const WEB_KEY = process.env.FIREBASE_WEB_API_KEY || "AIzaSyA5_PmCPlHg-9P1OD9LQFHXXF4Svj6Vajo"; // public by design (same key as in the page)
const UID_RE = /^[A-Za-z0-9_-]{6,128}$/;
// an account with a confirmed e-mail is remembered for 5 minutes; an unconfirmed one only for a moment, so that the
// page opens as soon as the student has clicked the link in the letter
const TOKEN_TTL = 5 * 60 * 1000, UNCONFIRMED_TTL = 3 * 1000;
const tokenCache = new Map(), created = new Map(), emails = new Map(), mailOk = new Map();
// ADMIN_EMAILS (comma separated): the site owner's own accounts. With a confirmed e-mail they are always admitted
// and may sign in to /admin as the main administrator (see _admin.js login).
const adminEmails = () => String(process.env.ADMIN_EMAILS || "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
const isOwner = uid => { const e = emails.get(uid); return !!e && mailOk.get(uid) === true && adminEmails().includes(e); };

const contact = () => String(process.env.VERIFY_CONTACT || "").slice(0, 120);
const fail = (status, code, message) => Object.assign(new Error(message), { status, code });

async function lookupUid(idToken) {
  const key = crypto.createHash("sha256").update(idToken).digest("hex");
  const hit = tokenCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.uid;
  let r, j;
  try {
    r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(WEB_KEY), {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
    j = await r.json().catch(() => ({}));
  } catch { throw fail(502, "verify_unavailable", "Нет связи с Google."); }
  if (!r.ok) {
    if (r.status === 400 || r.status === 401) return null; // expired or forged token
    throw fail(502, "verify_unavailable", "Google: HTTP " + r.status);
  }
  const uid = j.users && j.users[0] && j.users[0].localId;
  if (!uid) return null;
  if (tokenCache.size > 2000) tokenCache.clear();
  tokenCache.set(key, { uid, exp: Date.now() + (j.users[0].emailVerified === true ? TOKEN_TTL : UNCONFIRMED_TTL) });
  emails.set(uid, String(j.users[0].email || "").toLowerCase()); // the sign-in address (old accounts: u…@dtb-trainer.app)
  mailOk.set(uid, j.users[0].emailVerified === true);
  created.set(uid, Number(j.users[0].createdAt || 0)); // account creation time: old accounts are admitted automatically
  return uid;
}

// hooks so tests can run without Google
// sub(uid): the term of access (see _subs.js); a Firestore hiccup must not lock everybody out, so it counts as "no term"
const impl = { lookupUid,
  isAdmitted: (uid, createdAt) => require("./_admit.js").isAdmitted(uid, createdAt),
  welcome: uid => require("./_admit.js").welcome(uid),
  sub: async uid => { try { return await require("./_subs.js").get(uid); } catch { return null; } } };
const isExpired = sub => require("./_subs.js").expired(sub);

// PayPal.me link for the payment button (PAYPAL_ME, e.g. "YourName"); payments are checked by hand by the administrator
const payLink = () => {
  const n = String(process.env.PAYPAL_ME || "RustemDzhuraiev").replace(/^.*paypal\.me\//i, "").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 60);
  return n ? "https://paypal.me/" + n : "";
};

// GET /api/access -> {verified, needMail?, expired?, sub: {until, trial} | null, contact, pay}
// "verified" keeps its old name for the page; it means "the trainer is open".
async function access(authHeader) {
  const [code, o] = await accessCheck(authHeader);
  return [code, Object.assign(o, { pay: payLink() })];
}
async function accessCheck(authHeader) {
  const closed = extra => [200, Object.assign({ verified: false, contact: contact() }, extra)];
  const m = /^Bearer\s+(\S{20,4096})$/.exec(String(authHeader || ""));
  if (!m) return closed();
  try {
    const uid = await impl.lookupUid(m[1]);
    if (!uid) return closed();
    if (isOwner(uid)) return [200, { verified: true, owner: true, sub: null, contact: contact() }];
    let admitted = await impl.isAdmitted(uid, created.get(uid));
    if (!admitted && !require("./_admit.js").isOld(created.get(uid))) {
      // a new account: first the e-mail has to be confirmed, then one free day starts by itself
      if (mailOk.get(uid) !== true) return closed({ needMail: true });
      admitted = await impl.welcome(uid);
    }
    if (!admitted) return closed();
    const sub = await impl.sub(uid);
    const term = sub && sub.until > 0 ? { until: sub.until, trial: !!sub.trial } : null;
    if (isExpired(sub)) return closed({ expired: true, sub: term }); // closes by itself
    return [200, { verified: true, sub: term, contact: contact() }];
  } catch (e) {
    return [e.status || 503, { code: e.code || "verify_unavailable", verified: null, contact: contact() }];
  }
}

module.exports = { emails, mailOk, adminEmails, isOwner, access, contact, UID_RE, _hooks: impl };

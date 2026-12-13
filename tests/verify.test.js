// Access to the trainer: a new account first confirms the e-mail, then gets one free day by itself; after it the
// trainer closes until the administrator confirms a payment.
const fs = require("fs"), os = require("os"), path = require("path");
const { makeUsers } = require("./fixtures.js");
const file = path.join(os.tmpdir(), "dtb-access-fixture-" + process.pid + ".json");
const users = makeUsers();
fs.writeFileSync(file, JSON.stringify(users));
process.env.ADMIN_FIXTURES = file;
process.env.VERIFY_CONTACT = "+49 000 0000000";
process.env.ADMIN_PASSWORD = "test-password";
process.env.ADMIN_SECRET = "test-secret";
delete process.env.ADMIN_EMAILS;
delete process.env.FIREBASE_SERVICE_ACCOUNT;
delete process.env.FIREBASE_SERVICE_ACCOUNT_B64;

const test = require("node:test");
const assert = require("node:assert/strict");
const verify = require("../api/_verify.js");
const admin = require("../api/_admin.js");
const A = require("../api/_admit.js");
const subs = require("../api/_subs.js");

const BEARER = "Bearer " + "x".repeat(40);
// a signed-in account that was created after the switch to e-mail sign-up
const signIn = (uid, confirmed) => { verify._hooks.lookupUid = async () => uid; verify.mailOk.set(uid, confirmed); A._memNew.add(uid); };

test("no or forged login token: closed, with the contact", async () => {
  let [code, out] = await verify.access(undefined);
  assert.equal(code, 200); assert.equal(out.verified, false); assert.equal(out.contact, "+49 000 0000000");
  verify._hooks.lookupUid = async () => null;
  [code, out] = await verify.access(BEARER);
  assert.equal(out.verified, false); assert.equal(out.needMail, undefined);
});

test("a new account gets nothing before the e-mail is confirmed", async () => {
  signIn("new-unconfirmed", false);
  const [code, out] = await verify.access(BEARER);
  assert.equal(code, 200); assert.equal(out.verified, false); assert.equal(out.needMail, true);
  assert.equal(await subs.get("new-unconfirmed"), null); // the free day does not start yet
});

test("a confirmed e-mail opens the trainer for exactly one day, only once", async () => {
  signIn("new-confirmed", true);
  const start = Date.now();
  let [, out] = await verify.access(BEARER);
  assert.equal(out.verified, true); assert.equal(out.sub.trial, true);
  assert.ok(Math.abs(out.sub.until - (start + subs.DAY)) < 5000);
  const until = out.sub.until;
  [, out] = await verify.access(BEARER);
  assert.equal(out.sub.until, until); // coming back does not restart the day

  subs._mem.set("new-confirmed", Object.assign(subs._mem.get("new-confirmed"), { until: Date.now() - 1000 }));
  [, out] = await verify.access(BEARER);
  assert.equal(out.verified, false); assert.equal(out.expired, true); assert.equal(out.sub.trial, true);
  assert.equal(out.pay, "https://paypal.me/RustemDzhuraiev");
});

test("a student blocked by the teacher gets no free day", async () => {
  signIn("new-blocked", true);
  await A.setAdmitted("new-blocked", false);
  const [, out] = await verify.access(BEARER);
  assert.equal(out.verified, false); assert.equal(out.needMail, undefined);
  assert.equal(await subs.get("new-blocked"), null);
});

test("if the check itself fails, nobody gets a free pass", async () => {
  verify._hooks.lookupUid = async () => { throw Object.assign(new Error("down"), { status: 502, code: "verify_unavailable" }); };
  const [code, out] = await verify.access(BEARER);
  assert.equal(code, 502); assert.equal(out.code, "verify_unavailable"); assert.equal(out.verified, null);
});

test("the teacher cabinet shows e-mail and access per student", () => {
  const now = Date.now();
  const list = [
    { uid: "uidOpen000001", updated: now, data: { cand: { fam: "Test", vor: "Anna", email: "Anna@Example.com" } } },
    { uid: "uidClosed0001", updated: now, data: { cand: { fam: "Test", vor: "Bob", email: "not-an-email" } } },
  ];
  const d = admin.dashboard(list, now, new Set(["uidOpen000001"]));
  const a = d.students.find(s => s.uid === "uidOpen000001"), b = d.students.find(s => s.uid === "uidClosed0001");
  assert.equal(a.admitted, true);
  assert.equal(a.email, "anna@example.com");
  assert.equal(b.admitted, false);
  assert.equal(b.email, "");
});

test("uids are validated before they reach Firestore paths", async () => {
  await assert.rejects(() => A.setAdmitted("../users/other", true), { code: "bad_uid" });
  await assert.rejects(() => A.setAdmitted("", true), { code: "bad_uid" });
  assert.equal(await A.welcome("../users/other"), false);
});

test("accounts created before the switch to e-mail sign-up count as admitted", async () => {
  assert.equal(A.isOld(Date.parse("2026-10-01T00:00:00Z")), true);
  assert.equal(A.isOld(Date.parse("2026-11-22T00:00:00Z")), false);
  assert.equal(A.isOld(0), false);
  assert.equal(await A.isAdmitted("student-old-2", Date.parse("2026-10-01T00:00:00Z")), true);
});

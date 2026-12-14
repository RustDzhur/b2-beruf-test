const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8");
const util = read("a_util.js");
const LET = "abcdefghijklmnopqrstuvwxyz";
const shuffleForAttempt = new Function(
  `const LET = "${LET}";` +
  util.slice(util.indexOf("const TRY_SEEDS"), util.indexOf("function markActive")) +
  "return shuffleForAttempt;")();
const data = read("data.js");
const DB = JSON.parse(data.slice(data.indexOf("{"), data.lastIndexOf(";")));

// the content behind each correct answer, independent of the letter it is shown under
function answers(sec, d) {
  const card = (list, l) => { const c = list.find((x) => x.l === l); return c && JSON.stringify({ ...c, l: undefined }); };
  if (sec === "l1") return d.persons.map((p) => card(d.ads, p.ans) || p.ans);
  if (sec === "l3") return d.persons.map((p) => card(d.posts, p.ans) || p.ans);
  if (sec === "h2" && d.ans) return d.ans.map((a) => d.opts[LET.indexOf(a)] || a);
  if (sec === "s1") return d.ans.map((a) => (d.opts.find((o) => o[0] === a) || [])[1]);
  if (sec === "s2") return d.ans.map((a, g) => d.opts[g][LET.indexOf(a)]);
  const qs = sec === "h4" && d.msgs ? d.msgs.map((m) => m.q) : d.qs || [];
  return qs.map((q) => (q.type === "mc" ? q.opts[LET.indexOf(q.ans)] : q.ans));
}

test("reshuffling the options never changes which answer is correct", () => {
  for (const sec of ["l1", "l2", "l3", "l4", "h1", "h2", "h3", "h4", "b", "s1", "s2"]) {
    for (const item of DB[sec.toUpperCase()]) {
      const want = answers(sec, item);
      assert.ok(want.every((w) => w !== undefined), `${item.id}: a correct answer is missing from the options`);
      for (let seed = 1; seed <= 200; seed++) {
        assert.deepEqual(answers(sec, shuffleForAttempt(sec, item, seed)), want, `${item.id}, seed ${seed}`);
      }
    }
  }
});

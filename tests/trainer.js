// Loads the letter check and the virtual partner into a vm, the way the browser sees them (no DOM needed).
const fs = require("fs"), path = require("path"), vm = require("vm");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const NAMES = ["DB", "REDEMITTEL", "BW_TASKS", "LT_MSG", "LT_TYPE", "ltCheck", "ltErrors", "pxEngine", "pxLanguage", "PX_SP1", "PX_SP2", "PX_SP3", "I18N"];

module.exports = () => {
  const util = read("src/a_util.js"), pages = read("src/d_pages.js");
  const ctx = vm.createContext({ window: {}, navigator: { userAgent: "" }, h: () => ({}) });
  const block = (src, start) => { const i = src.indexOf(start); return src.slice(i, src.indexOf("\n};", i) + 3); };
  const line = (src, rx) => src.match(rx)[0];
  vm.runInContext([read("src/data.js"), read("src/i18n.js"), line(util, /const words = [^\n]+/), line(util, /const norm = [^\n]+/),
    block(pages, "const REDEMITTEL = {"), line(pages, /const WMAX = [^\n]+/), block(pages, "const SP_REDE = {"),
    read("src/d4_speak.js"), read("src/d7_check.js"), read("src/d8_partner.js"),
    NAMES.map((n) => `this.${n} = ${n};`).join(" ")].join("\n"), ctx);
  return ctx;
};

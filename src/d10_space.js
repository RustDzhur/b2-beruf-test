/* ---------- space design: start page, reading settings, phone menu, result effects ----------
   Concatenated before e_main.js by build_web.py. Uses h/store of a_util.js, pgData of d6_progress.js, SECS/SEC of c_parts.js. */
const SP_GOAL = 3; // tasks a day
const SP_GROUPS = [["Lesen", "📖", "lesen"], ["Hören", "🎧", "hoeren"], ["Schreiben", "✍️", "schreiben"], ["Sprechen", "🎙️", "sprechen"]];

function spToday(now = new Date()) {
  const day = now.toDateString();
  return new Set((store.get("log", []) || []).filter(x => x && new Date(x.t).toDateString() === day).map(x => x.vid)).size;
}

// where "continue" leads: the last opened task while it is unsolved, then the next unsolved one of that part
function spNext() {
  const [sec, n] = String(store.get("last", "")).slice(1).split(".");
  const open = (s, i) => bestOf(s.id, s.list()[i]) == null;
  const from = SEC[sec] ? [SEC[sec], ...SECS.filter(s => s.id !== sec)] : SECS;
  for (const s of from) {
    const len = s.list().length, start = s.id === sec ? Math.max(0, (+n || 1) - 1) : 0;
    for (let k = 0; k < len; k++) { const i = (start + k) % len; if (open(s, i)) return { s, i }; }
  }
  return { s: SECS[0], i: 0 };
}

function spHero() {
  const c = cand(), d = pgData(), done = spToday(), next = spNext();
  return h("section", { class: "sp-hero" },
    h("div", { class: "sp-hero-main" },
      h("div", { class: "sp-eyebrow" }, "telc Deutsch B2 · Beruf"),
      h("h1", null, h("span", null, "Привет"), c.vor ? ", " + c.vor : "", " 👋"),
      h("p", null, h("span", null, "Дальше по плану"), ": ", h("b", null, next.s.t + " · " + next.s.label(next.s.list()[next.i]))),
      h("div", { class: "row" },
        h("a", { class: "btn primary", href: `#${next.s.id}.${next.i + 1}` }, "🚀 ", h("span", null, "Продолжить тренировку")),
        h("a", { class: "btn", href: "#exam" }, "Пробный экзамен"),
        h("a", { class: "btn", href: "#learn" }, "📖 ", h("span", null, "Учить наизусть")))),
    h("div", { class: "sp-goal" },
      h("div", { class: "sp-ring", style: `--p:${Math.min(100, done / SP_GOAL * 100)}` }, h("i", { dir: "ltr" }, done >= SP_GOAL ? "✓" : `${done}/${SP_GOAL}`)),
      h("div", null, h("b", null, done >= SP_GOAL ? "Цель дня выполнена" : "Цель на сегодня"),
        h("span", null, "Серия дней"), h("span", { dir: "ltr" }, ` 🔥 ${d.streak.current}`))));
}

function spPlanets() {
  const d = pgData();
  return h("div", { class: "sp-planets" }, SP_GROUPS.map(([grp, icon, id]) => {
    const s = d.sections[id], pct = s.pct == null ? 0 : Math.round(s.pct);
    return h("button", { type: "button", class: "sp-planet " + id, onclick: () => { const el = document.getElementById("grp-" + grp); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); } },
      h("span", { class: "sp-ring", style: `--p:${pct}` }, h("i", { "aria-hidden": "true" }, icon)),
      h("b", null, grp), h("small", { dir: "ltr" }, s.pct == null ? "—" : pct + "%"));
  }));
}

function spBurst() {
  if (document.documentElement.hasAttribute("data-calm") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = h("div", { class: "sp-burst", "aria-hidden": "true" }, Array.from({ length: 28 }, (_, i) => {
    const a = i / 28 * Math.PI * 2, r = 140 + Math.random() * 220;
    return h("i", { style: `--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r)}px;font-size:${12 + i % 4 * 5}px;color:${["#ffd36e", "#6ee7ff", "#ff7ac8", "#8b7bff"][i % 4]}` }, "★");
  }));
  document.body.append(box);
  setTimeout(() => box.remove(), 1500);
}

/* reading settings: text size, line spacing, warm background, no animations */
function spApplyRead() {
  const r = store.get("read", {}) || {}, root = document.documentElement;
  root.style.setProperty("--rs", [1, 1.15, 1.3][r.size] || 1);
  for (const k of ["air", "warm", "calm"]) root.toggleAttribute("data-" + k, !!r[k]);
}
const spSetRead = (patch) => { store.set("read", Object.assign({}, store.get("read", {}), patch)); spApplyRead(); };

function spReadPanel() {
  const r = store.get("read", {}) || {};
  const step = (d) => spSetRead({ size: Math.max(0, Math.min(2, ((store.get("read", {}) || {}).size || 0) + d)) });
  const flag = (k, label) => h("label", null, h("span", null, label), h("input", { type: "checkbox", checked: !!r[k], onchange: (e) => spSetRead({ [k]: e.target.checked }) }));
  return h("div", { class: "sp-panel", role: "dialog" },
    h("b", null, "Настройки чтения"),
    h("div", { class: "sp-line" }, h("span", null, "Размер текста"), h("span", { class: "row", dir: "ltr" },
      h("button", { type: "button", class: "btn small", onclick: () => step(-1) }, "A−"), h("button", { type: "button", class: "btn small", onclick: () => step(1) }, "A+"))),
    flag("air", "Больше расстояние между строками"),
    flag("warm", "Тёплый фон"),
    flag("calm", "Без анимаций"));
}

function spInit() {
  spApplyRead();
  const top = document.querySelector(".top-in");
  if (!top || top.querySelector(".sp-read")) return;
  const close = () => { const p = document.querySelector(".sp-panel"); if (p) p.remove(); };
  const btn = h("button", { class: "sp-read", type: "button", onclick: (e) => { e.stopPropagation(); if (document.querySelector(".sp-panel")) close(); else document.body.append(spReadPanel()); } }, "Aa");
  top.insertBefore(btn, top.querySelector(".theme-toggle"));
  document.addEventListener("click", (e) => { if (!e.target.closest(".sp-panel")) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  document.body.append(h("nav", { class: "sp-tabs" },
    [["#home", "🚀", "Главная"], ["#exam", "📝", "Экзамен"], ["#review", "🔁", "Ошибки"], ["#progress", "📊", "Прогресс"], ["#profile", "👤", "Кабинет"]]
      .map(([href, icon, label]) => h("a", { href }, h("i", { "aria-hidden": "true" }, icon), h("span", null, label)))));
}

// called after every render: which menu item is lit and whether this page is a task (focus mode)
function spAfterRender(sec, task) {
  document.body.classList.toggle("focus", !!task);
  document.querySelectorAll(".sp-tabs a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + (sec || "home")));
}

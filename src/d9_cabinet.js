/* ---------- personal cabinet ----------
   Called from: e_main.js (render: #profile and every page after the term has ended; viewHome: the term strip) and
   build_web.py (concatenated before e_main.js). Uses cand/viewProfile/waBtn/payMe/whoText/SECS of e_main.js and c_parts.js. */
const CAB_DAY = 86400000;
const cabLocale = () => curLang() === "ru" ? "ru-RU" : curLang() === "de" ? "de-DE" : curLang();
const cabDate = (ms, time) => new Date(ms).toLocaleString(cabLocale(), Object.assign({ day: "2-digit", month: "2-digit", year: "numeric" }, time ? { hour: "2-digit", minute: "2-digit" } : {}));
const cab2 = n => String(n).padStart(2, "0");

// what the counter shows right now: {value, label, share of the ring 0..1, tone}
function cabTerm(now = Date.now()) {
  const t = cloud.sub;
  if (cloud.expired) return { value: "0", label: "Доступ закрыт", share: 0, tone: "bad" };
  if (!t || !(t.until > 0)) return cloud.checked || cloud.owner ? { value: "∞", label: "Бессрочный доступ", share: 1, tone: "ok" } : { value: "…", label: "Проверяем доступ…", share: 0, tone: "ok" };
  const left = Math.max(0, t.until - now);
  if (t.trial && left < 2 * CAB_DAY) { // the free day is counted in hours and minutes
    const min = Math.ceil(left / 60000);
    return { value: `${cab2(Math.floor(min / 60))}:${cab2(min % 60)}`, label: "Часов и минут осталось", share: Math.min(1, left / CAB_DAY), tone: left < 3 * 3600000 ? "warn" : "ok", until: t.until, trial: true };
  }
  const days = Math.ceil(left / CAB_DAY);
  return { value: String(days), label: "Дней осталось", share: Math.min(1, left / (31 * CAB_DAY)), tone: days <= 3 ? "warn" : "ok", until: t.until, days, trial: t.trial };
}

// the glowing ring with the counter; it keeps counting while the page is open
function cabOrb() {
  const R = 86, C = 2 * Math.PI * R;
  const grad = svgEl("linearGradient", { id: "cab-grad", x1: "0", y1: "0", x2: "1", y2: "1" },
    svgEl("stop", { offset: "0", class: "cab-s1" }), svgEl("stop", { offset: "1", class: "cab-s2" }));
  const arc = svgEl("circle", { class: "cab-arc", cx: 100, cy: 100, r: R, stroke: "url(#cab-grad)", "stroke-dasharray": `0 ${C}` });
  const value = h("b", { class: "cab-value", dir: "ltr" }), label = h("span", { class: "cab-label" });
  const until = h("div", { class: "cab-until" });
  const box = h("div", { class: "cab-orb" },
    h("div", { class: "cab-ring" },
      svgEl("svg", { viewBox: "0 0 200 200", "aria-hidden": "true" }, svgEl("defs", {}, grad), svgEl("circle", { class: "cab-track", cx: 100, cy: 100, r: R }), arc),
      h("div", { class: "cab-center" }, value, label)),
    until);
  const paint = () => {
    const s = cabTerm();
    box.dataset.tone = s.tone;
    value.textContent = s.value;
    if (label.dataset.k !== s.label) { label.dataset.k = s.label; label.textContent = T(s.label); }
    arc.setAttribute("stroke-dasharray", `${s.share * C} ${C}`);
    const key = s.until ? `${s.until}|${!!s.trial}` : "";
    if (until.dataset.k !== key) {
      until.dataset.k = key;
      until.replaceChildren(...(s.until ? [h("span", null, s.trial ? T("Пробный доступ до") : T("Подписка действует до")), " ", h("b", { dir: "ltr" }, cabDate(s.until, s.trial))] : []));
    }
  };
  paint();
  const iv = setInterval(() => { if (!box.isConnected) { clearInterval(iv); return; } paint(); }, 15000);
  return box;
}

// after the term (and shortly before the end of a paid month): the only place where the price is shown
function cabPay() {
  const expired = cloud.expired;
  const msg = h("p", { class: "cab-msg", hidden: true });
  return h("section", { class: "cab-pay" + (expired ? "" : " soft") },
    h("div", { class: "cab-pay-main" },
      h("h2", null, !expired ? "Срок подписки подходит к концу" : cloud.sub && cloud.sub.trial ? "Пробный день закончился" : "Подписка закончилась"),
      h("p", null, expired ? "Чтобы дальше пользоваться платформой, пополните счёт на 5 €. Ваш прогресс сохранён." : "Чтобы доступ не прервался, пополните счёт на 5 € заранее."),
      h("ol", null,
        h("li", null, "Оплатите 5 € через PayPal: сумма уже подставлена."),
        h("li", null, "Отправьте администратору скриншот оплаты в WhatsApp. Пожалуйста, только сообщение, не звоните."),
        h("li", null, "Администратор проверит оплату и откроет доступ на 1 месяц."))),
    h("div", { class: "cab-pay-side" },
      h("div", { class: "cab-price" }, h("b", { dir: "ltr" }, "5 €"), h("span", null, "1 месяц")),
      h("a", { class: "reg-btn pay-link", href: payMe() + "/5EUR", target: "_blank", rel: "noopener" }, "Пополнить на 5 €"),
      waBtn("Hallo! Ich habe 5 € per PayPal bezahlt. Bitte schalten Sie meinen Zugang frei, der Beleg ist im Anhang." + whoText(), "Я оплатил(а)", "ghost"),
      expired ? h("button", { class: "reg-link", type: "button", onclick: async () => { msg.hidden = false; msg.textContent = T("Проверяем…"); if (await cloudAccess()) render(); else msg.textContent = T("Оплата ещё не подтверждена."); } }, "Проверить снова") : null,
      msg));
}

const CAB_GROUPS = [["Lesen", "📖", "lesen"], ["Hören", "🎧", "hoeren"], ["Schreiben", "✍️", "schreiben"], ["Sprechen", "🎙️", "sprechen"]];

function viewCabinet() {
  const c = cand(), d = pgData(), expired = cloud.expired;
  const mail = (cloud.s && cloud.s.email) || c.email || "";
  const name = [c.vor, c.fam].filter(Boolean).join(" ") || mail;
  const initials = ((c.vor || "").charAt(0) + (c.fam || "").charAt(0)).toUpperCase() || mail.charAt(0).toUpperCase() || "?";
  const term = cabTerm();

  const hero = h("section", { class: "cab-hero" },
    h("div", { class: "cab-sky", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("span", { class: "cab-planet" }), h("span", { class: "cab-comet" })),
    h("div", { class: "cab-id" },
      h("div", { class: "cab-avatar", "aria-hidden": "true" }, h("span", null, initials)),
      h("div", { class: "cab-who" },
        h("div", { class: "cab-eyebrow" }, "Личный кабинет"),
        h("h1", null, name),
        h("div", { class: "cab-chips" },
          c.groupName ? h("span", { class: "cab-chip" }, "👥 ", h("span", null, c.groupName)) : null,
          mail ? h("span", { class: "cab-chip", dir: "ltr" }, "✉️ " + mail) : null,
          h("span", { class: "cab-chip " + (expired ? "bad" : "ok") }, expired ? "Ожидает оплаты" : term.trial ? "Пробный доступ" : "Доступ открыт")),
        expired ? null : h("div", { class: "cab-cta" },
          h("a", { class: "cab-btn main", href: "#home" }, "🚀 ", h("span", null, "Продолжить тренировку")),
          h("a", { class: "cab-btn", href: "#exam" }, "Пробный экзамен")))),
    cabOrb());

  const stat = (icon, value, label) => h("div", { class: "cab-stat" }, h("i", { "aria-hidden": "true" }, icon), h("b", { dir: "ltr" }, value), h("span", null, label));
  const stats = h("div", { class: "cab-stats" },
    stat("🔥", String(d.streak.current), "Серия дней"),
    stat("📅", String(d.days), "Дней занятий"),
    stat("🎯", String(d.tasks), "Заданий решено"),
    stat("📈", d.scorePct == null ? "—" : Math.round(d.scorePct) + "%", "Средний результат"),
    stat("❗", String(d.failures), "Ошибок к повтору"),
    stat("🏅", `${d.earned}/${d.achievements.length}`, "Достижения"));

  const sections = h("div", { class: "cab-sections" }, CAB_GROUPS.map(([grp, icon, id]) => {
    const s = d.sections[id], first = SECS.find(x => x.grp === grp), pct = s.pct == null ? 0 : Math.round(s.pct);
    return h(expired ? "div" : "a", { class: "cab-sec " + id, href: expired ? null : "#" + first.id, style: `--p:${pct}` },
      h("div", { class: "cab-sec-ring" }, h("span", { "aria-hidden": "true" }, icon)),
      h("b", null, grp),
      h("span", null, s.pct == null ? "—" : pct + "%"));
  }));

  const links = expired ? null : h("div", { class: "cab-links" },
    [["#review", "🔁", "Мои ошибки"], ["#progress", "📊", "Прогресс"], ["#leaderboard", "🏆", "Рейтинг"], ["#learn", "📖", "Учить наизусть"], ["#voice", "🔊", "Голос"]]
      .map(([href, icon, label]) => h("a", { href }, h("i", { "aria-hidden": "true" }, icon), h("span", null, label))),
    c.role === "org" ? h("a", { href: "/admin" }, h("i", { "aria-hidden": "true" }, "👥"), h("span", null, "Кабинет группы")) : null);

  const badges = h("section", { class: "cab-panel" },
    h("h2", null, "Достижения"),
    h("div", { class: "pg-badge-grid" }, d.achievements.map(a => h("div", { class: "pg-badge" + (a.earned ? " on" : ""), title: T(a.hint) }, h("b", null, a.icon), h("span", null, a.label)))));

  return h("div", { class: "cab" },
    hero,
    expired || (term.days != null && !term.trial && term.days <= 3) ? cabPay() : null,
    stats,
    h("section", { class: "cab-panel" }, h("h2", null, "Мои разделы экзамена"), sections, links),
    badges,
    h("details", { class: "cab-panel cab-data" }, h("summary", null, "Мои данные и выход из аккаунта"), viewProfile(false)));
}

// a small strip on the start page: how long the access still lasts
function cabStrip() {
  const s = cabTerm();
  if (!s.until) return null;
  return h("a", { class: "cab-strip " + s.tone, href: "#profile" },
    h("span", { "aria-hidden": "true" }, "⏳"), h("span", null, s.label), h("b", { dir: "ltr" }, s.value), h("span", { class: "cab-strip-go" }, "Личный кабинет"));
}

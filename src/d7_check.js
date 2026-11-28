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

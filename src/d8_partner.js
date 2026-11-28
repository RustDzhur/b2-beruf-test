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

// Teil 2 per topic: open = start with the first question, say[i] = the partner's own answer to point i, q = questions for the other points
const PX_SP2 = {
  "SP2-1": { open: "Guten Morgen! Schön, dich zu sehen. Na, was hast du am Wochenende gemacht?", q: ["Und wie war das Wetter bei dir?", "Hast du für das nächste Wochenende schon etwas vor?"], say: ["Ich war mit Freunden wandern.", "Bei uns hat zum Glück die Sonne geschienen.", "Wir wollen nächstes Wochenende ein kleines Grillfest machen."] },
  "SP2-2": { open: "Hallo! Ich bin gerade aus dem Urlaub zurück. Und du, wohin bist du in deinem letzten Urlaub gefahren?", q: ["Was hat dir dort am besten gefallen?", "Wohin möchtest du gern einmal fahren?"], say: ["Ich war eine Woche an der Ostsee.", "Mir hat besonders die Ruhe am Strand gefallen.", "Ich träume schon lange von einer Reise nach Norwegen."] },
  "SP2-3": { open: "Hallo, du bist neu hier, oder? Was machst du eigentlich gern in deiner Freizeit?", q: ["Seit wann machst du das schon?", "Und warum gefällt dir das so gut?"], say: ["Ich spiele gern Volleyball in einem Verein.", "Ich bin seit ungefähr drei Jahren in meinem Verein.", "Mir gefällt vor allem, dass ich dabei mit anderen Menschen zusammen bin."] },
  "SP2-4": { open: "Sag mal, du wohnst doch hier in der Gegend. Wie lange lebst du schon in deiner Stadt?", q: ["Was gefällt dir dort besonders?", "Und was fehlt dir in deiner Stadt?"], say: ["Ich lebe seit fünf Jahren hier.", "Ich mag die vielen Parks und die kurzen Wege.", "Mir fehlt ein gutes Schwimmbad in der Nähe."] },
  "SP2-5": { open: "Guten Morgen! Ich habe heute wieder im Stau gestanden. Wie kommst du eigentlich zur Arbeit?", q: ["Und wie lange brauchst du für den Weg?", "Welche Vor- und Nachteile hat das für dich?"], say: ["Ich fahre meistens mit dem Auto.", "Ich brauche etwa vierzig Minuten, wenn die Straßen frei sind.", "Mit dem Auto bin ich flexibel, aber das Benzin ist ziemlich teuer."] },
  "SP2-6": { open: "Mahlzeit! Das sieht lecker aus. Was isst du denn am liebsten in der Mittagspause?", q: ["Kochst du eigentlich selbst?", "Hast du ein Lieblingsgericht?"], say: ["Ich nehme oft einen Salat oder eine Suppe.", "Am Wochenende koche ich gern, aber unter der Woche fehlt mir die Zeit.", "Mein Lieblingsgericht ist Gemüselasagne."] },
  "SP2-7": { open: "Stell dir vor, ich habe mit Sport angefangen! Machst du auch Sport? Welchen?", q: ["Wie oft trainierst du denn?", "Warum ist Bewegung deiner Meinung nach wichtig?"], say: ["Ich gehe seit Kurzem joggen.", "Ich laufe zweimal pro Woche, meistens abends.", "Ich finde, Bewegung hilft gegen Stress, und man schläft besser."] },
  "SP2-8": { sie: true, open: "Guten Tag! Der Bus lässt wieder auf sich warten. Wie finden Sie das Wetter heute?", q: ["Welche Jahreszeit mögen Sie am liebsten?", "Und was machen Sie gern bei so einem Wetter?"], say: ["Mir ist es heute ehrlich gesagt zu windig.", "Ich mag den Frühling, weil dann alles blüht.", "Bei diesem Wetter bleibe ich gern zu Hause und lese ein Buch."] },
  "SP2-9": { open: "Am Wochenende hatten wir die ganze Familie zu Besuch. Erzähl mir doch ein bisschen von deiner Familie!", q: ["Hast du Kinder, oder gibt es Kinder in deiner Familie?", "Wie findest du Zeit für deine Familie?"], say: ["Meine Eltern wohnen leider ziemlich weit weg.", "Ich habe zwei Neffen, die sehr lebhaft sind.", "Wir telefonieren oft, und sonntags essen wir manchmal zusammen."] },
  "SP2-10": { open: "Du sprichst schon richtig gut! Wie lernst du eigentlich Deutsch?", q: ["Was findest du beim Deutschlernen schwierig?", "Hast du einen Tipp für mich? Ich lerne gerade auch eine Sprache."], say: ["Ich lerne gerade Spanisch, meistens mit einer App.", "Beim Sprachenlernen fällt mir die Grammatik am schwersten.", "Mir hilft es, jeden Tag zehn Minuten laut zu sprechen."] },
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
  };
}
const pxHas = (text, stems) => { const t = " " + spWords(text).join(" ") + " "; return stems.some(s => { const k = spWords(s).join(" "); return k && t.includes(k.includes(" ") || k.length < 5 ? " " + k : k); }); };

const PX_ACK = { proposal: ["Gute Idee!", "Das klingt vernünftig.", "Ja, das könnte funktionieren."], disagree: ["Da hast du vielleicht recht.", "Okay, ich verstehe deine Bedenken."], agree: ["Schön, dass du das auch so siehst.", "Gut, da sind wir uns einig."], other: ["Aha, verstehe.", "In Ordnung.", "Okay."] };

// the script of one conversation; start() and reply() return {msgs, done}
function pxEngine(part, it) {
  const turns = [];
  const sie = part === "sp1" || (part === "sp2" && !!(PX_SP2[it.id] || {}).sie);
  const sc = part === "sp1" ? PX_SP1[it.id] : part === "sp2" ? PX_SP2[it.id] : PX_SP3[it.id];
  let done = false, step = null, queue = [], hints = 0, rot = 0, last = [], objections = 0, whys = 0, asked = 0;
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
    [sc.open, ...sc.q].forEach((q, i) => queue.push({ kind: "point", i, say: [q], say2: sc.say[i] }));
    queue.push({ kind: "bye", say: [sie ? "Oh, da kommt der Bus. Es war nett, mit Ihnen zu plaudern!" : "So, ich muss leider weiterarbeiten. Es war nett, mit dir zu plaudern!"] });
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
      if (step.kind === "bye") { return enter([sie ? "Auf Wiedersehen!" : "Bis bald!"]); }
      if (a.question) asked++;
      if (step.kind === "askback") return enter([a.question ? "Gute Frage! " + sc.say[sc.say.length - 1] : "Na gut."]);
      if (a.n < 8 && !a.question && !step.extra) { step.extra = "more"; return out([sie ? "Ach ja? Erzählen Sie doch ein bisschen mehr!" : "Ach ja? Erzähl doch ein bisschen mehr!"]); }
      const comment = a.question ? [step.say2] : step.i === 1 ? [pick(["Ach, interessant!", "Schön!"]) + " " + step.say2] : [pick(["Ach, interessant!", "Das klingt gut.", "Wirklich? Schön!"])];
      // nobody asked anything yet: give the learner the chance before saying goodbye
      if (!asked && queue.length === 1) queue.unshift({ kind: "askback", i: sc.say.length, say: [sie ? "Und möchten Sie mich auch etwas fragen?" : "Und möchtest du mich auch etwas fragen?"] });
      return enter(comment);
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
      const phrases = step.kind === "bye" ? g("sp2", 3) : step.kind === "askback" ? g("sp2", 2) : [...g("sp2", 1), ...g("sp2", 2).slice(0, 2)];
      const line = (it.model || []).filter(s => s.who === "A")[step.i];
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
    const total = part === "sp2" ? PX_SP2[it.id].say.length : PX_SP3[it.id].p.length;
    const per = {};
    good("point").forEach(t => { per[t.i] = (per[t.i] || 0) + t.a.n; });
    const full = Object.values(per).reduce((s, v) => s + (v >= 10 ? 1 : v >= 5 ? 0.5 : 0), 0) / total;
    // the other signals cannot make up for skipped points: A needs most of them, B at least half
    const cap = full >= 0.75 ? 1 : full >= 0.5 ? 0.79 : 0.59;
    if (part === "sp2") {
      const q = cnt(mine, "question"), r = cnt(mine, "react"), bye = cnt(mine, "bye") > 0;
      items.push(item("2", "Разговор с коллегой", Math.min(cap, 0.6 * full + 0.25 * Math.min(1, q / 2) + (r ? 0.08 : 0) + (bye ? 0.07 : 0)), n, [
        ["Ответы на вопросы собеседника развёрнутые", st(full, 0.8, 0.4)], ["Заданы встречные вопросы", st(q, 2, 1)], ["Есть реакция на слова собеседника", r ? "ok" : "warn"], ["Разговор вежливо завершён", bye ? "ok" : "warn"]]));
    } else {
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
  const voice = part === "sp2" && it.id !== "SP2-8" ? "m" : "f";
  const chat = h("div", { class: "chat", "aria-live": "polite" });
  const box = h("textarea", { class: "in", id: "px-in-" + it.id, rows: part === "sp1" ? 5 : 3, lang: "de", spellcheck: "false", placeholder: "Sagen oder schreiben Sie Ihre Antwort auf Deutsch…" });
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
    h("p", { class: "small muted", style: "margin:0" }, "Отвечайте голосом или текстом, по-немецки. Собеседник идёт по пунктам задания, переспрашивает и возражает по готовому сценарию, а в конце оценивает разговор."),
    h("div", { class: "row" }, startBtn, againBtn), chat, area, fb);
}

// Erzeugt iCalendar-Text (RFC 5545). Läuft im Browser und in Node.
export const UID_ZUSATZ = "@feste-der-kulturen"; // nie ändern, sonst entstehen Dubletten bei Abonnenten

const enc = new TextEncoder();
const tag = (iso, plus = 0) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + plus);
  return d.toISOString().slice(0, 10);
};
const kompakt = (iso) => iso.replaceAll("-", "");
export const maske = (s) =>
  s.replaceAll("\\", "\\\\").replaceAll(";", "\\;").replaceAll(",", "\\,").replace(/\r\n|\r|\n/g, "\\n");

// Zeilen höchstens 75 Oktette lang, ohne ein Zeichen zu zerschneiden
export function falte(zeile) {
  const teile = [];
  let akt = "", len = 0;
  for (const z of zeile) {
    const n = enc.encode(z).length;
    if (len + n > 75) { teile.push(akt); akt = " "; len = 1; }
    akt += z; len += n;
  }
  teile.push(akt);
  return teile.join("\r\n");
}

export const langesDatum = (iso) =>
  new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

const SONNENUNTERGANG = ["islam", "judentum", "bahai", "jesidentum"];
export function hinweise(f) {
  const h = [];
  if (f.vorabend) {
    const abend = langesDatum(tag(f.von, -1));
    h.push(SONNENUNTERGANG.includes(f.kulturen[0])
      ? `Beginnt am Abend davor: ${abend}, mit Sonnenuntergang.`
      : `Schon am Vorabend wird gefeiert: ${abend}.`);
  }
  if (f.art === "mond") h.push("Vorausberechnetes Datum. Je nach Mondsichtung, Land und Gemeinde kann es einen Tag früher oder später sein.");
  if (f.hinweis) h.push(f.hinweis);
  return h;
}

export function notiz(f, quellen) {
  const teile = [f.text];
  const h = hinweise(f);
  if (h.length) teile.push("Zum Datum: " + h.join(" "));
  if (f.quellen.length) teile.push("Datum geprüft mit: " + f.quellen.map((q) => quellen[q][0]).join("; "));
  return teile.join("\n\n");
}

export function kalender({ titel, beschreibung, farbe, feste, quellen, kulturen }) {
  const z = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Feste der Kulturen//Kalender//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "NAME:" + maske(titel), "X-WR-CALNAME:" + maske(titel),
    "DESCRIPTION:" + maske(beschreibung), "X-WR-CALDESC:" + maske(beschreibung),
    "REFRESH-INTERVAL;VALUE=DURATION:P1D", "X-PUBLISHED-TTL:P1D",
  ];
  if (farbe) z.push("X-APPLE-CALENDAR-COLOR:" + farbe.toUpperCase());
  const name = Object.fromEntries(kulturen.map((k) => [k.id, k.name]));
  for (const f of [...feste].sort((a, b) => a.von.localeCompare(b.von) || a.id.localeCompare(b.id))) {
    z.push(
      "BEGIN:VEVENT", "UID:" + f.id + UID_ZUSATZ, "DTSTAMP:" + f.geaendert, "LAST-MODIFIED:" + f.geaendert, "SEQUENCE:" + f.fassung,
      "DTSTART;VALUE=DATE:" + kompakt(f.von), "DTEND;VALUE=DATE:" + kompakt(tag(f.bis, 1)), // DTEND ist ausschließend
      "SUMMARY;LANGUAGE=de:" + maske(f.name), "DESCRIPTION;LANGUAGE=de:" + maske(notiz(f, quellen)),
      "CATEGORIES:" + f.kulturen.map((k) => maske(name[k])).join(","), "CLASS:PUBLIC", "TRANSP:TRANSPARENT",
      "X-MICROSOFT-CDO-BUSYSTATUS:FREE", "END:VEVENT");
  }
  z.push("END:VCALENDAR");
  return z.map(falte).join("\r\n") + "\r\n";
}

import { kalender, hinweise } from "./ics.mjs";
const { feste, kulturen, quellen } = await (await fetch("daten.json")).json();
const $ = (id) => document.getElementById(id);
const K = Object.fromEntries(kulturen.map((k) => [k.id, k]));
feste.sort((a, b) => a.von.localeCompare(b.von) || a.id.localeCompare(b.id));
const gewaehlt = new Set();
const el = (tag, eig = {}, ...kinder) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eig)) k === "farbe" ? e.style.setProperty("--k", v) : k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...kinder); return e;
};
const sichtbar = () => (gewaehlt.size ? feste.filter((f) => f.kulturen.some((k) => gewaehlt.has(k))) : feste);
const farbeVon = (f) => K[f.kulturen.find((k) => gewaehlt.has(k)) || f.kulturen[0]].farbe;
const dt = (iso, o) => new Intl.DateTimeFormat("de-DE", { ...o, timeZone: "UTC" }).format(new Date(iso + "T00:00Z"));
const sonntag = (iso) => new Date(iso + "T00:00Z").getUTCDay() === 0;
const ruhig = matchMedia("(prefers-reduced-motion:reduce)").matches;
const heute = new Date().toLocaleDateString("sv-SE");
let akt = feste.find((f) => "#" + f.id === location.hash) || feste.find((f) => f.bis >= heute) || feste[0];

function blatt(abreissen) {
  const b = $("blatt"), f = akt;
  if (abreissen && !ruhig) {
    document.querySelectorAll(".weg").forEach((w) => w.remove());
    const w = b.cloneNode(true); w.removeAttribute("id"); w.removeAttribute("aria-live"); w.setAttribute("aria-hidden", "true"); w.inert = true;
    w.classList.add("weg"); w.addEventListener("animationend", () => w.remove()); b.parentNode.append(w);
  }
  document.documentElement.style.setProperty("--f", farbeVon(f));
  b.className = sonntag(f.von) ? "sonntag" : "";
  const kinder = [
    el("div", { className: "kopf" }, el("span", {}, dt(f.von, { month: "long" })), el("span", {}, dt(f.von, { weekday: "long" }))),
    el("div", { className: "zahl" }, String(+f.von.slice(8))),
    el("h2", {}, f.name),
    el("div", {}, ...f.kulturen.map((k) => el("span", { className: "marke", farbe: K[k].farbe }, K[k].name)),
      ...(f.bis !== f.von ? [el("span", {}, `bis ${dt(f.bis, { day: "numeric", month: "long", year: "numeric" })}`)] : [])),
    el("p", {}, f.text),
  ];
  const h = hinweise(f);
  if (h.length) kinder.push(el("p", { className: "datum" }, h.join(" ")));
  const q = el("p", { className: "q" }, "Datum geprüft mit: ");
  f.quellen.forEach((x, i) => q.append(i ? ", " : "", el("a", { href: quellen[x][1], target: "_blank", rel: "noopener" }, quellen[x][0])));
  kinder.push(q);
  const auch = sichtbar().filter((x) => x !== f && x.von <= f.von && x.bis >= f.von);
  if (auch.length) kinder.push(el("div", { className: "auch" }, "Am selben Tag: ", ...auch.map((x) => el("button", { onclick: () => zeige(x) }, x.name))));
  b.replaceChildren(...kinder);
  document.querySelectorAll(".tag.an").forEach((t) => t.classList.remove("an"));
  document.querySelector(`[data-tag="${f.von}"]`)?.classList.add("an");
}
function zeige(f, abreissen) { akt = f; history.replaceState(null, "", "#" + f.id); blatt(abreissen); }
function schritt(n) { const s = sichtbar(); zeige(s[(s.indexOf(akt) + n + s.length) % s.length], n > 0); }
$("weiter").onclick = () => schritt(1);
$("zurueck").onclick = () => schritt(-1);

$("register").append(...kulturen.map((k) => {
  const n = feste.filter((f) => f.kulturen.includes(k.id)).length;
  const b = el("button", { farbe: k.farbe, "aria-pressed": "false" }, el("i"), el("span", {}, el("b", {}, k.name), ...(k.unter ? [el("small", {}, k.unter)] : [])), el("em", { title: n + " Termine" }, String(n)));
  b.onclick = () => {
    gewaehlt.has(k.id) ? gewaehlt.delete(k.id) : gewaehlt.add(k.id);
    b.setAttribute("aria-pressed", gewaehlt.has(k.id));
    const s = sichtbar();
    if (!s.includes(akt)) akt = s.find((f) => f.bis >= heute) || s[0];
    auswahl();
  };
  return b;
}));

const lokal = /^(localhost|127\..*|\[::1\]|.*\.local)$/.test(location.hostname);
async function kopiere(url) {
  try { await navigator.clipboard.writeText(url); $("meldung").textContent = "Adresse kopiert."; }
  catch { $("meldung").textContent = "Kopieren ging nicht. Bitte die Adresse markieren und selbst kopieren."; }
}
function auswahl() {
  const n = sichtbar().length;
  $("stand").textContent = gewaehlt.size ? `${gewaehlt.size === 1 ? "Eine Kultur" : gewaehlt.size + " Kulturen"} gewählt, ${n} Termine.` : `Noch nichts gewählt. Du siehst alle ${n} Termine.`;
  $("laden").textContent = `${n} Termine als Datei laden`;
  $("abohinweis").textContent = lokal
    ? "Diese Seite läuft nur auf deinem Rechner. Abonnieren klappt erst, wenn sie im Netz steht. Die Adressen zeigen, wie es dann aussieht."
    : "Ein Abo holt spätere Korrekturen automatisch. Wie oft, bestimmt deine Kalender-App. In Google Kalender die Adresse unter „Per URL“ einfügen.";
  const liste = gewaehlt.size ? kulturen.filter((k) => gewaehlt.has(k.id)) : [{ id: "alle", name: "Alle Kulturen", farbe: "#dddddd" }];
  $("abos").replaceChildren(...liste.map((k) => {
    const url = new URL(`ics/${k.id}.ics`, location.href.split("#")[0]).href;
    return el("li", { farbe: k.farbe }, el("span", {}, el("strong", {}, k.name), el("code", {}, url)),
      el("button", { onclick: () => kopiere(url), "aria-label": `Adresse für ${k.name} kopieren` }, "Kopieren"),
      ...(lokal ? [] : [el("a", { href: url.replace(/^https?:/, "webcal:") }, "Abonnieren")]));
  }));
  planer(); blatt();
}
export function dateiText() {
  const ks = kulturen.filter((k) => gewaehlt.has(k.id));
  return kalender({ titel: ks.length === 1 ? "Feste: " + ks[0].name : "Feste der Kulturen", beschreibung: "Feste 2027 mit Erklärungen: " + (ks.length ? ks.map((k) => k.name).join(", ") : "alle Kulturen"), feste: sichtbar(), quellen, kulturen });
}
$("laden").onclick = () => {
  const url = URL.createObjectURL(new Blob([dateiText()], { type: "text/calendar;charset=utf-8" }));
  el("a", { href: url, download: "feste-2027.ics" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1e4);
};

function planer() {
  const s = sichtbar(), zwei = (n) => String(n).padStart(2, "0");
  $("planer").replaceChildren(...Array.from({ length: 12 }, (_, m) => {
    const tage = new Date(Date.UTC(2027, m + 1, 0)).getUTCDate();
    const zeile = el("div", { className: "monat" }, el("h3", {}, dt(`2027-${zwei(m + 1)}-01`, { month: "long" })));
    zeile.style.setProperty("--start", ((new Date(Date.UTC(2027, m, 1)).getUTCDay() + 6) % 7) + 1);
    for (let t = 1; t <= tage; t++) {
      const iso = `2027-${zwei(m + 1)}-${zwei(t)}`, klasse = "tag" + (sonntag(iso) ? " so" : "");
      const da = s.filter((f) => f.von <= iso && f.bis >= iso).sort((a, b) => b.von.localeCompare(a.von));
      if (!da.length) { zeile.append(el("span", { className: klasse }, String(t))); continue; }
      const farben = [...new Set(da.map(farbeVon))], namen = da.map((f) => f.name);
      const b = el("button", { className: klasse, title: namen.join("\n"), "aria-label": `${dt(iso, { day: "numeric", month: "long" })}: ${namen.join(", ")}`, "data-tag": iso }, String(t));
      b.style.background = `linear-gradient(to bottom, ${farben.map((c, i) => `${c} ${(i / farben.length) * 100}% ${((i + 1) / farben.length) * 100}%`).join(",")})`;
      b.onclick = () => { zeige(da[0], true); document.querySelector(".block").scrollIntoView({ behavior: ruhig ? "auto" : "smooth" }); };
      zeile.append(b);
    }
    return zeile;
  }));
}
$("quellen").append(...Object.values(quellen).map(([n, u]) => el("li", {}, el("a", { href: u, target: "_blank", rel: "noopener" }, n))));
auswahl();

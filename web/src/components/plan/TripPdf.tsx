/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> is not an HTML img */
import { Document, Font, Image, Link, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import { budgetSplit, money, niceDate } from "@/lib/format";
import type { Photo, PlanResult, TripRequest } from "@/lib/types";
import { KIND_LABEL, summarizeChecks } from "./ChecksPanel";
import { verdict } from "./ScoreRing";

/*
 * A real PDF file, built in the browser and downloaded in one click (no print dialog).
 * Loaded on demand from PlanView, so the library never weighs down the page itself.
 */

let fontsReady = false;
function registerFonts() {
  if (fontsReady) return;
  const base = `${window.location.origin}/fonts`;
  Font.register({
    family: "Jakarta",
    fonts: [
      { src: `${base}/Jakarta-Regular.ttf`, fontWeight: 400 },
      { src: `${base}/Jakarta-SemiBold.ttf`, fontWeight: 600 },
      { src: `${base}/Jakarta-Bold.ttf`, fontWeight: 700 },
    ],
  });
  Font.register({ family: "Bricolage", src: `${base}/Bricolage-Bold.ttf`, fontWeight: 700 });
  Font.registerHyphenationCallback((word) => [word]); // never split words with hyphens
  fontsReady = true;
}

const INK = "#15161b";
const MUTED = "#5b5e69";
const FAINT = "#8a8d97";
const LINE = "#e4e5ea";
const ACCENT = "#e8502a";

const CATS = [
  { key: "stay", label: "Stay", color: "#257de0" },
  { key: "transport", label: "Transport", color: "#e0631f" },
  { key: "activities", label: "Activities & tickets", color: "#009d80" },
  { key: "food", label: "Food", color: "#c28100" },
] as const;

const s = StyleSheet.create({
  page: { fontFamily: "Jakarta", fontSize: 9.5, color: INK, paddingTop: 36, paddingBottom: 48, paddingHorizontal: 40, lineHeight: 1.35 },
  brandRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  brand: { fontFamily: "Bricolage", fontSize: 14 },
  brandNote: { fontSize: 8, color: FAINT },
  cover: { width: "100%", height: 170, objectFit: "cover", borderRadius: 8 },
  title: { fontFamily: "Bricolage", fontSize: 24, marginTop: 14, lineHeight: 1.15 },
  summary: { fontSize: 10, color: MUTED, marginTop: 6 },
  facts: { flexDirection: "row", flexWrap: "wrap", marginTop: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: LINE, paddingVertical: 8 },
  fact: { width: "33.33%", paddingVertical: 4, paddingRight: 8 },
  factLabel: { fontSize: 7, color: FAINT, textTransform: "uppercase", letterSpacing: 0.8 },
  factValue: { fontSize: 10, fontWeight: 600, marginTop: 2 },
  h2: { fontFamily: "Bricolage", fontSize: 13, marginBottom: 6 },
  section: { marginTop: 18 },
  bar: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 4, borderBottomWidth: 1, borderColor: LINE },
  swatch: { width: 7, height: 7, borderRadius: 2, marginRight: 6 },
  num: { textAlign: "right" },
  dayHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 1.2, borderColor: INK, paddingBottom: 3, marginBottom: 2 },
  dayTitle: { fontFamily: "Bricolage", fontSize: 12.5, flex: 1, paddingRight: 8 },
  dayMeta: { fontSize: 8, color: MUTED },
  act: { flexDirection: "row", paddingVertical: 5, borderBottomWidth: 1, borderColor: LINE },
  time: { width: 70, color: MUTED, fontSize: 9 },
  travel: { fontSize: 7.5, color: FAINT, marginTop: 1 },
  actBody: { flex: 1, paddingRight: 8 },
  actTitle: { fontWeight: 600 },
  place: { fontSize: 8.5, color: MUTED, marginTop: 1 },
  tip: { fontSize: 8.5, color: MUTED, marginTop: 2 },
  cost: { width: 64, textAlign: "right" },
  rain: { fontSize: 8.5, color: MUTED, marginTop: 5, backgroundColor: "#f3f4f7", padding: 6, borderRadius: 4 },
  bullet: { flexDirection: "row", marginBottom: 3 },
  dot: { width: 10, color: ACCENT },
  footLeft: { position: "absolute", bottom: 22, left: 40, fontSize: 7, color: FAINT },
});

function TripPdf({ request, result, photo }: { request: TripRequest; result: PlanResult; photo?: Photo }) {
  const it = result.itinerary;
  const split = budgetSplit(it);
  const total = CATS.reduce((sum, c) => sum + split[c.key], 0);
  const firstDay = it.days[0]?.date ?? request.start_date;
  const lastDay = it.days.at(-1)?.date;
  const { open, notes } = summarizeChecks(result.first_issues, result.issues);
  const cur = request.currency;
  const dates = `${niceDate(firstDay)}${lastDay && lastDay !== firstDay ? ` – ${niceDate(lastDay)}` : ""}`;
  const diff = request.budget - total;

  const facts = [
    ["Destination", request.destination],
    ["Dates", `${dates} · ${it.days.length} ${it.days.length === 1 ? "day" : "days"}`],
    ["Travellers", `${request.travelers} · ${request.group_type}`],
    ["Budget", money(request.budget, cur)],
    ["Estimated cost", money(total, cur)],
    ["Quality check", `${result.score}/100 · ${verdict(result.score)}`],
  ];

  return (
    <Document title={it.title} author="TripPilot" subject={`Trip plan for ${request.destination}`}>
      <Page size="A4" style={s.page}>
        <View style={s.brandRow} fixed>
          <Text style={s.brand}>Trip<Text style={{ color: ACCENT }}>Pilot</Text></Text>
          <Text style={s.brandNote}>Checked against live weather, maps & budget</Text>
        </View>

        {photo && <Image src={photo.url} style={s.cover} />}
        <Text style={s.title}>{it.title}</Text>
        {it.summary ? <Text style={s.summary}>{it.summary}</Text> : null}

        <View style={s.facts}>
          {facts.map(([label, value]) => (
            <View key={label} style={s.fact}>
              <Text style={s.factLabel}>{label}</Text>
              <Text style={s.factValue}>{value}</Text>
            </View>
          ))}
        </View>

        {/* Budget */}
        <View style={s.section} wrap={false}>
          <Text style={s.h2}>Budget</Text>
          {total > 0 && (
            <View style={s.bar}>
              {CATS.filter((c) => split[c.key] > 0).map((c, i) => (
                <View key={c.key} style={{ width: `${(split[c.key] / total) * 100}%`, backgroundColor: c.color, marginLeft: i ? 1.5 : 0 }} />
              ))}
            </View>
          )}
          {CATS.map((c) => (
            <View key={c.key} style={s.row}>
              <View style={[s.swatch, { backgroundColor: c.color }]} />
              <Text style={{ flex: 1 }}>{c.label}</Text>
              <Text style={[s.num, { width: 80 }]}>{money(split[c.key], cur)}</Text>
              <Text style={[s.num, { width: 40, color: MUTED }]}>{total ? Math.round((split[c.key] / total) * 100) : 0}%</Text>
            </View>
          ))}
          <View style={[s.row, { borderBottomWidth: 0 }]}>
            <Text style={{ flex: 1, fontWeight: 700 }}>
              Total <Text style={{ fontWeight: 400, color: diff < 0 ? "#c0392b" : MUTED }}>
                ({diff < 0 ? `${money(-diff, cur)} over budget` : `${money(diff, cur)} to spare`})
              </Text>
            </Text>
            <Text style={[s.num, { width: 80, fontWeight: 700 }]}>{money(total, cur)}</Text>
            <Text style={{ width: 40 }} />
          </View>
        </View>

        {/* Days */}
        {it.days.map((d) => {
          const w = d.weather;
          const dayCost = d.activities.reduce((sum, a) => sum + a.est_cost, 0);
          const meta = [
            w && w.temp_max != null ? `${Math.round(w.temp_max)}°/${Math.round(w.temp_min ?? w.temp_max)}°` : "",
            w && w.rain_prob != null ? `${Math.round(w.rain_prob)}% rain${w.source === "last_year" ? " (typical)" : ""}` : "",
            money(dayCost, cur),
          ].filter(Boolean).join("  ·  ");
          return (
            <View key={d.day} style={s.section}>
              <View style={s.dayHead} minPresenceAhead={60}>
                <Text style={s.dayTitle}>
                  <Text style={{ color: ACCENT }}>Day {d.day}</Text>
                  {d.date ? ` · ${niceDate(d.date)}` : ""}{d.theme ? ` — ${d.theme}` : ""}
                </Text>
                <Text style={s.dayMeta}>{meta}</Text>
              </View>
              {d.activities.map((a, i) => (
                <View key={i} style={s.act} wrap={false}>
                  <View style={s.time}>
                    <Text>{a.start}–{a.end}</Text>
                    {i > 0 && a.travel_from_prev_min != null && <Text style={s.travel}>+{a.travel_from_prev_min} min travel</Text>}
                  </View>
                  <View style={s.actBody}>
                    <Text style={s.actTitle}>{a.title}</Text>
                    <Text style={s.place}>
                      {a.place.name}{a.place.status === "not_found" ? " (not found on the map — check before you go)" : ""}
                    </Text>
                    {a.notes ? <Text style={s.tip}>Tip: {a.notes}</Text> : null}
                  </View>
                  <Text style={s.cost}>{a.est_cost > 0 ? money(a.est_cost, cur) : "Free"}</Text>
                </View>
              ))}
              {d.rainy_day_backup ? (
                <Text style={s.rain} wrap={false}><Text style={{ fontWeight: 600 }}>If it rains: </Text>{d.rainy_day_backup}</Text>
              ) : null}
            </View>
          );
        })}

        {open.length + notes.length > 0 && (
          <View style={s.section}>
            <Text style={s.h2} minPresenceAhead={40}>Good to know</Text>
            {[...open, ...notes].map((i, n) => (
              <View key={n} style={s.bullet} wrap={false}>
                <Text style={s.dot}>•</Text>
                <Text style={{ flex: 1 }}>
                  <Text style={{ fontWeight: 600 }}>{KIND_LABEL[i.kind]}{i.day ? ` · Day ${i.day}` : ""}: </Text>{i.message}
                </Text>
              </View>
            ))}
          </View>
        )}

        {it.tips.length > 0 && (
          <View style={s.section}>
            <Text style={s.h2} minPresenceAhead={40}>Local tips</Text>
            {it.tips.map((t) => (
              <View key={t} style={s.bullet} wrap={false}>
                <Text style={s.dot}>•</Text>
                <Text style={{ flex: 1 }}>{t}</Text>
              </View>
            ))}
          </View>
        )}

        <Text style={{ marginTop: 20, fontSize: 7.5, color: FAINT }}>
          Costs are estimates; check opening hours and book ahead. Map data © OpenStreetMap contributors · Weather by Open-Meteo
          {photo ? ` · Cover photo by ${photo.author} on ` : ""}
          {photo ? <Link src="https://unsplash.com" style={{ color: MUTED }}>Unsplash</Link> : null}.
        </Text>

        <Text style={s.footLeft} fixed>{it.title} · made with TripPilot</Text>
      </Page>
    </Document>
  );
}

function fileName(title: string) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${slug || "trip-plan"}.pdf`;
}

/** Builds the PDF and saves it straight to the user's downloads. */
export async function downloadTripPdf(props: { request: TripRequest; result: PlanResult; photo?: Photo }) {
  registerFonts();
  let blob: Blob;
  try {
    blob = await pdf(<TripPdf {...props} />).toBlob();
  } catch {
    // The cover photo is the usual culprit (blocked or slow); try once more without it.
    blob = await pdf(<TripPdf {...props} photo={undefined} />).toBlob();
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName(props.result.itinerary.title);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

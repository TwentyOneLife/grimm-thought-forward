<script setup lang="ts">
// "Then and now" on the world page, as charts:
// 1. Overview (dumbbell): per item the working time in 1812 and today on the lowest wage, joined by a line, with the factor.
// 2. Small multiples: one line chart per item, 1812 to 2026, two lines that never mix wage bases: lowest wage (day labourer
//    then, minimum wage today, with its uncertainty band) and average earner (net per hour, from 1960), Grimm era shaded.
// 3. Emigration per 1,000 inhabitants, then the reasons as surveyed, assumptions, sources and a table view of every value.
// Working time spans minutes to weeks, so the time axes are logarithmic (each gridline ten times the one before).
// Data: data/arbeitszeit.json (npm run arbeitszeit) and data/auswanderung.json, copied by npm run data.
import { computed, ref } from 'vue'
import az from '../data/arbeitszeit.json'
import aw from '../data/auswanderung.json'
import { useI18n } from './lib'
const AW = aw as any, AZ = az as any

const { lang, t } = useI18n()
const A = ['unskilled', 'minimum-wage'], B = ['average-net']
const items = AZ.items as any[]
const emi = (AW.points as any[]).filter((p) => p.series === 'historical' || p.series === 'modern-de').sort((a, b) => a.year - b.year)
const ser = (i: any, bases: string[]) => i.points.filter((p: any) => bases.includes(p.basis)).sort((a: any, b: any) => a.year - b.year)
const TODAY = Math.max(...items.flatMap((i) => i.points.map((p: any) => p.year)))

const num = (v: number, d = 0) => v.toLocaleString(lang.value === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: d })
function dur(h: number, hpd = 8) {
  if (h < 1) return `${num(Math.round(h * 60))} min`
  if (h < hpd * 1.5) return `${num(h, h < 10 ? 1 : 0)} h`
  return `${num(h / hpd, h / hpd < 10 ? 1 : 0)} ${t.value.thenNowDaysShort}`
}
const factorText = (f: number) => t.value.thenNowFactor.replace('{n}', num(f, f < 10 ? 1 : 0))

// ---------- 1. overview: dumbbell on a log axis ----------
const OW = 660, ORow = 50, OL = 250, OR = 120
const LMIN = Math.log10(1 / 60), LMAX = Math.log10(3000)
const ox = (h: number) => OL + ((Math.log10(h) - LMIN) / (LMAX - LMIN)) * (OW - OL - OR)
const TICKS = [[1 / 60, '1 min'], [1 / 6, '10 min'], [1, '1 h'], [10, '10 h'], [100, '100 h'], [1000, '1.000 h']] as [number, string][]
const overview = computed(() => items.map((i) => {
  const a = ser(i, A), then = a.find((p: any) => p.year <= 1863), now = a.find((p: any) => p.year === TODAY)
  return then && now ? { id: i.id, name: i[lang.value], then, now, f: then.hours / now.hours } : null
}).filter(Boolean) as any[])
const OH = computed(() => overview.value.length * ORow + 34)

// ---------- 2. small multiples ----------
const MW = 300, MH = 170, ML = 46, MR = 10, MT = 10, MB = 24, Y0 = 1800, Y1 = 2030
// Piecewise time axis: the decades with data get the room, 1913 to 1960 (almost no data) is compressed
const XB = [[Y0, 0], [1913, 0.40], [1960, 0.47], [1990, 0.60], [Y1, 1]]
function mx(y: number) {
  let k = 0
  while (k < XB.length - 2 && y > XB[k + 1][0]) k++
  const [y0, f0] = XB[k], [y1, f1] = XB[k + 1]
  return ML + (f0 + ((y - y0) / (y1 - y0)) * (f1 - f0)) * (MW - ML - MR)
}
function chart(i: any) {
  const a = ser(i, A), b = ser(i, B)
  const vals = [...a, ...b].flatMap((p: any) => [p.hours, p.low ?? p.hours, p.high ?? p.hours])
  const lo = Math.log10(Math.min(...vals) / 1.6), hi = Math.log10(Math.max(...vals) * 1.6)
  const my = (h: number) => MT + (1 - (Math.log10(h) - lo) / (hi - lo)) * (MH - MT - MB)
  // a line only joins points less than 40 years apart, so no line pretends to know the years without data
  const segs = (pts: any[]) => pts.reduce((out: any[][], p: any, k: number) => { if (k && p.year - pts[k - 1].year <= 40) out[out.length - 1].push(p); else out.push([p]); return out }, [])
  const path = (pts: any[]) => pts.map((p: any, k: number) => `${k ? 'L' : 'M'}${mx(p.year).toFixed(1)} ${my(p.hours).toFixed(1)}`).join(' ')
  const band = (pts: any[]) => pts.length > 1 ? `M${pts.map((p: any) => `${mx(p.year).toFixed(1)} ${my(p.high ?? p.hours).toFixed(1)}`).join(' L')} L${[...pts].reverse().map((p: any) => `${mx(p.year).toFixed(1)} ${my(p.low ?? p.hours).toFixed(1)}`).join(' L')} Z` : ''
  const ticks = TICKS.filter(([h]) => Math.log10(h) >= lo && Math.log10(h) <= hi).map(([h, l]) => ({ y: my(h), l }))
  return { id: i.id, name: i[lang.value], a, b, my, aSegs: segs(a).map((s) => ({ d: path(s), band: band(s) })), bSegs: segs(b).map((s) => ({ d: path(s) })), ticks, years: [...new Set([...a, ...b].map((p: any) => p.year))].sort((x, y) => x - y) }
}
const charts = computed(() => items.map(chart))
const XT = [1812, 1863, 1913, 1990, 2026]

// Hover: the crosshair snaps to the nearest year that has data; the readout lists both lines
const hover = ref<{ id: string; year: number } | null>(null)
function onMove(e: PointerEvent, c: any) {
  const svg = (e.currentTarget as SVGSVGElement), r = svg.getBoundingClientRect()
  const x = ((e.clientX - r.left) / r.width) * MW
  const year = c.years.reduce((best: number, y: number) => (Math.abs(mx(y) - x) < Math.abs(mx(best) - x) ? y : best), c.years[0])
  hover.value = { id: c.id, year }
}
const at = (pts: any[], y: number) => pts.find((p: any) => p.year === y)

// ---------- 3. emigration ----------
const EH = 170, EMAX = 7
const ey = (v: number) => MT + (1 - v / EMAX) * (EH - MT - MB)
const emiModern = emi.filter((p) => p.series === 'modern-de')
const emiPath = emiModern.map((p, k) => `${k ? 'L' : 'M'}${mx(p.year).toFixed(1)} ${ey(p.perThousand).toFixed(1)}`).join(' ')
const emiHover = ref<any>(null)
function onEmi(e: PointerEvent) {
  const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * MW
  emiHover.value = emi.reduce((best, p) => (Math.abs(mx(p.year) - x) < Math.abs(mx(best.year) - x) ? p : best), emi[0])
}

const sources = computed(() => {
  const list = [...AZ.sources.map((s: any) => ({ title: s.title, url: s.url }))]
  const seen = new Set(list.map((s) => s.url))
  for (const u of [...emi.map((p) => p.source), AW.destinations.then.source, AW.destinations.now.source, AW.reasons.source, AW.reasons.source2]) {
    if (u && !seen.has(u)) { seen.add(u); list.push({ title: u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: u }) }
  }
  return list
})
</script>

<template>
  <div class="sg-tn">
    <!-- 1. overview -->
    <p class="sg-tn-h">{{ t.thenNowOverview }}</p>
    <div class="sg-tn-keys"><span class="key then">1812</span><span class="key now">{{ t.thenNowToday }} ({{ TODAY }}, {{ t.thenNowLowest }})</span></div>
    <svg class="sg-tn-ov" :viewBox="`0 0 ${OW} ${OH}`" role="img" :aria-label="t.thenNowOverview">
      <g class="grid"><g v-for="[h, l] in TICKS" :key="l"><line :x1="ox(h)" :x2="ox(h)" y1="0" :y2="OH - 22" /><text :x="ox(h)" :y="OH - 6" text-anchor="middle">{{ l }}</text></g></g>
      <g v-for="(r, k) in overview" :key="r.id" :transform="`translate(0 ${k * ORow + 8})`">
        <text x="0" y="14" class="name">{{ r.name }}</text>
        <text x="0" y="31" class="factor">{{ factorText(r.f) }}</text>
        <line :x1="ox(r.now.hours)" :x2="ox(r.then.hours)" y1="14" y2="14" class="bar" />
        <circle :cx="ox(r.then.hours)" cy="14" r="6" class="then"><title>1812: {{ dur(r.then.hours, r.then.hoursPerDay) }}</title></circle>
        <circle :cx="ox(r.now.hours)" cy="14" r="6" class="now"><title>{{ TODAY }}: {{ dur(r.now.hours, r.now.hoursPerDay) }}</title></circle>
        <text :x="ox(r.then.hours) + 11" y="18" class="val">{{ dur(r.then.hours, r.then.hoursPerDay) }}</text>
        <text :x="ox(r.now.hours) - 11" y="18" text-anchor="end" class="val">{{ dur(r.now.hours, r.now.hoursPerDay) }}</text>
      </g>
    </svg>
    <p class="sg-tn-note">{{ t.thenNowLogNote }}</p>

    <!-- 2. small multiples -->
    <p class="sg-tn-h">{{ t.thenNowCourse }}</p>
    <div class="sg-tn-keys"><span class="key a">{{ t.thenNowLowest }} <small>({{ t.thenNowLowestNote }})</small></span><span class="key b">{{ t.thenNowAverage }} <small>({{ t.thenNowAverageNote }})</small></span><span class="key era">{{ t.thenNowEra }}</span></div>
    <div class="sg-tn-grid">
      <figure v-for="c in charts" :key="c.id" class="sg-tn-mini">
        <figcaption>{{ c.name }}</figcaption>
        <svg :viewBox="`0 0 ${MW} ${MH}`" role="img" :aria-label="c.name" @pointermove="onMove($event, c)" @pointerleave="hover = null">
          <rect :x="mx(1806)" :y="MT" :width="mx(1863) - mx(1806)" :height="MH - MT - MB" class="era" />
          <g class="grid"><g v-for="tk in c.ticks" :key="tk.l"><line :x1="ML" :x2="MW - MR" :y1="tk.y" :y2="tk.y" /><text :x="ML - 4" :y="tk.y + 3" text-anchor="end">{{ tk.l }}</text></g>
            <text v-for="y in XT" :key="y" :x="mx(y)" :y="MH - 6" text-anchor="middle">{{ y }}</text><text :x="(mx(1913) + mx(1960)) / 2" :y="MH - MB + 4" text-anchor="middle" class="brk">//</text></g>
          <path v-for="(s, k) in c.aSegs" :key="'band' + k" :d="s.band" class="band" />
          <path v-for="(s, k) in c.bSegs" :key="'b' + k" :d="s.d" class="line b" />
          <path v-for="(s, k) in c.aSegs" :key="'a' + k" :d="s.d" class="line a" />
          <circle v-for="p in c.b" :key="'pb' + p.year" :cx="mx(p.year)" :cy="c.my(p.hours)" r="3.2" class="dot b" />
          <circle v-for="p in c.a" :key="'pa' + p.year" :cx="mx(p.year)" :cy="c.my(p.hours)" r="3.6" class="dot a" />
          <line v-if="hover && hover.id === c.id" :x1="mx(hover.year)" :x2="mx(hover.year)" :y1="MT" :y2="MH - MB" class="cross" />
        </svg>
        <div v-if="hover && hover.id === c.id" class="sg-tn-tip">
          <b>{{ hover.year }}</b>
          <span v-if="at(c.a, hover.year)" class="a"><i />{{ dur(at(c.a, hover.year).hours, at(c.a, hover.year).hoursPerDay) }} {{ t.thenNowLowest }}</span>
          <span v-if="at(c.b, hover.year)" class="b"><i />{{ dur(at(c.b, hover.year).hours, at(c.b, hover.year).hoursPerDay) }} {{ t.thenNowAverage }}</span>
        </div>
      </figure>
      <!-- 3. emigration -->
      <figure class="sg-tn-mini emi">
        <figcaption>{{ t.thenNowEmigration }}, {{ t.thenNowPerThousand }}</figcaption>
        <svg :viewBox="`0 0 ${MW} ${EH}`" role="img" :aria-label="t.thenNowEmigration" @pointermove="onEmi" @pointerleave="emiHover = null">
          <rect :x="mx(1806)" :y="MT" :width="mx(1863) - mx(1806)" :height="EH - MT - MB" class="era" />
          <g class="grid"><g v-for="v in [0, 2, 4, 6]" :key="v"><line :x1="ML" :x2="MW - MR" :y1="ey(v)" :y2="ey(v)" /><text :x="ML - 4" :y="ey(v) + 3" text-anchor="end">{{ v }}</text></g>
            <text v-for="y in XT" :key="y" :x="mx(y)" :y="EH - 6" text-anchor="middle">{{ y }}</text><text :x="(mx(1913) + mx(1960)) / 2" :y="EH - MB + 4" text-anchor="middle" class="brk">//</text></g>
          <path :d="emiPath" class="line e" />
          <circle v-for="p in emi" :key="p.year" :cx="mx(p.year)" :cy="ey(p.perThousand)" r="3.6" class="dot e" />
          <line v-if="emiHover" :x1="mx(emiHover.year)" :x2="mx(emiHover.year)" :y1="MT" :y2="EH - MB" class="cross" />
        </svg>
        <div v-if="emiHover" class="sg-tn-tip"><b>{{ emiHover.year }}</b><span class="e"><i />{{ num(emiHover.perThousand, 1) }} {{ t.thenNowPerThousand }} ({{ num(emiHover.value) }})</span></div>
        <p class="sg-tn-cap">{{ t.thenNowDestinations }}: {{ AW.destinations.then[lang] }} · {{ AW.destinations.now[lang] }}</p>
      </figure>
    </div>

    <div class="sg-tn-reasons">
      <p class="sg-tn-h">{{ AW.reasons[lang].title }}</p>
      <div v-for="[label, pct] in AW.reasons[lang].items" :key="label" class="bar"><span class="lab">{{ label }}</span><span class="track"><span :style="{ width: pct + '%' }" /></span><span class="pct">{{ pct }} %</span></div>
      <p class="sg-tn-note">{{ AW.reasons[lang].note }} <a :href="AW.reasons.source2" target="_blank" rel="noopener">bpb</a> · <a :href="AW.reasons.source" target="_blank" rel="noopener">BiB</a></p>
    </div>

    <details class="sg-tn-more"><summary>{{ t.thenNowTable }}</summary>
      <div class="sg-tn-table"><table>
        <thead><tr><th>{{ t.thenNowItem }}</th><th>{{ t.thenNowYear }}</th><th>{{ t.thenNowLowest }}</th><th>{{ t.thenNowAverage }}</th></tr></thead>
        <tbody><template v-for="c in charts" :key="c.id"><tr v-for="y in c.years" :key="c.id + y"><td>{{ c.name }}</td><td>{{ y }}</td><td>{{ at(c.a, y) ? dur(at(c.a, y).hours, at(c.a, y).hoursPerDay) : '' }}</td><td>{{ at(c.b, y) ? dur(at(c.b, y).hours, at(c.b, y).hoursPerDay) : '' }}</td></tr></template></tbody>
      </table></div>
    </details>
    <details class="sg-tn-more"><summary>{{ t.thenNowAssumptions }}</summary>
      <ul><li v-for="(a, i) in [...AZ.assumptions[lang], ...AW.caveats[lang]]" :key="i">{{ a }}</li></ul>
    </details>
    <details class="sg-tn-more"><summary>{{ t.thenNowSources }}</summary>
      <ul class="src"><li v-for="s in sources" :key="s.url"><a :href="s.url" target="_blank" rel="noopener"><i>{{ s.title }}</i></a></li></ul>
    </details>
  </div>
</template>

<style scoped>
.sg-tn { border: 1px solid var(--vp-c-divider); border-radius: 14px; padding: 14px 16px; margin: 16px 0 28px; --a: var(--vp-c-brand-1); --b: var(--vp-c-text-3); --e: var(--sg-fam-E); }
.sg-tn-h { font-weight: 700; margin: 6px 0 4px !important; }
.sg-tn-note { font-size: 12px !important; color: var(--vp-c-text-3); margin: 2px 0 14px !important; }
.sg-tn-keys { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 13px; color: var(--vp-c-text-2); margin-bottom: 6px; }
.sg-tn-keys small { color: var(--vp-c-text-3); }
.key::before { content: ''; display: inline-block; width: 16px; height: 3px; border-radius: 2px; vertical-align: middle; margin-right: 6px; background: var(--k); }
.key.then { --k: var(--vp-c-text-1); } .key.then::before, .key.now::before { width: 10px; height: 10px; border-radius: 50%; }
.key.now { --k: var(--a); } .key.a { --k: var(--a); } .key.b { --k: var(--b); }
.key.era::before { height: 10px; width: 14px; border-radius: 2px; background: var(--vp-c-default-soft); }
svg text { fill: var(--vp-c-text-2); font-size: 11px; }
.grid line { stroke: var(--vp-c-divider); stroke-width: 1; }
svg text.brk { font-size: 10px; fill: var(--vp-c-text-3); }
.sg-tn-ov { width: 100%; height: auto; display: block; }
.sg-tn-ov .name { fill: var(--vp-c-text-1); font-size: 13px; }
.sg-tn-ov .val { font-size: 12px; fill: var(--vp-c-text-1); }
.sg-tn-ov .factor { fill: var(--vp-c-text-2); font-size: 11.5px; font-weight: 600; }
.sg-tn-ov .bar { stroke: var(--vp-c-text-3); stroke-width: 2; }
.sg-tn-ov .then { fill: var(--vp-c-text-1); stroke: var(--vp-c-bg); stroke-width: 2; }
.sg-tn-ov .now { fill: var(--a); stroke: var(--vp-c-bg); stroke-width: 2; }
.sg-tn-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
.sg-tn-mini { position: relative; margin: 0; border: 1px solid var(--vp-c-divider); border-radius: 10px; padding: 8px 8px 4px; }
.sg-tn-mini figcaption { font-size: 13px; font-weight: 600; margin: 0 0 2px 4px; }
.sg-tn-mini svg { width: 100%; height: auto; display: block; touch-action: pan-y; }
.sg-tn-mini .era { fill: var(--vp-c-default-soft); }
.sg-tn-mini .band { fill: var(--a); opacity: .16; }
.sg-tn-mini .line { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.sg-tn-mini .line.a { stroke: var(--a); } .sg-tn-mini .line.b { stroke: var(--b); } .sg-tn-mini .line.e { stroke: var(--e); }
.sg-tn-mini .dot { stroke: var(--vp-c-bg); stroke-width: 1.5; }
.sg-tn-mini .dot.a { fill: var(--a); } .sg-tn-mini .dot.b { fill: var(--b); } .sg-tn-mini .dot.e { fill: var(--e); }
.sg-tn-mini .cross { stroke: var(--vp-c-text-2); stroke-width: 1; }
.sg-tn-tip { position: absolute; top: 28px; right: 10px; display: flex; flex-direction: column; gap: 1px; background: var(--vp-c-bg-elv); border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 4px 8px; font-size: 12px; box-shadow: var(--vp-shadow-2); pointer-events: none; }
.sg-tn-tip i { display: inline-block; width: 12px; height: 2px; vertical-align: middle; margin-right: 5px; background: var(--k); }
.sg-tn-tip .a { --k: var(--a); } .sg-tn-tip .b { --k: var(--b); } .sg-tn-tip .e { --k: var(--e); }
.sg-tn-cap { font-size: 12px !important; color: var(--vp-c-text-2); margin: 2px 4px 4px !important; line-height: 1.4; }
.sg-tn-reasons { margin: 18px 0 6px; }
.sg-tn-reasons .bar { display: grid; grid-template-columns: minmax(140px, 260px) 1fr 3.5em; gap: 8px; align-items: center; font-size: 13px; margin: 3px 0; }
.sg-tn-reasons .track { height: 8px; background: var(--vp-c-bg-soft); border-radius: 4px; overflow: hidden; }
.sg-tn-reasons .track span { display: block; height: 100%; background: var(--e); border-radius: 0 4px 4px 0; }
.sg-tn-reasons .pct { text-align: right; font-variant-numeric: tabular-nums; }
.sg-tn-more { margin: 8px 0; font-size: 14px; }
.sg-tn-more summary { cursor: pointer; color: var(--vp-c-brand-1); }
.sg-tn-more li { margin: 4px 0 !important; }
.sg-tn-more .src a { overflow-wrap: anywhere; }
.sg-tn-table { max-height: 360px; overflow: auto; }
.sg-tn-table table { font-size: 13px; margin: 6px 0 !important; }
</style>

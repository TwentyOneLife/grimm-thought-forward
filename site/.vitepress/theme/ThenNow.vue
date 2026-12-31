<script setup lang="ts">
// "Then and now" on the world page: working time for everyday goods (data/arbeitszeit.json, npm run arbeitszeit) and
// emigration (data/auswanderung.json), for a chosen year compared with today. Two wage lines that are never mixed:
// the lowest wage (unskilled day labourer then, statutory minimum wage today) and the average earner (net per hour).
import { computed, ref } from 'vue'
import az from '../data/arbeitszeit.json'
import aw from '../data/auswanderung.json'
import { useI18n } from './lib'
const AW = aw as any, AZ = az as any

const { lang, t } = useI18n()
const LOW = ['unskilled', 'minimum-wage'], AVG = ['average-net'], FARM = ['farm']
const items = AZ.items as any[]
const emi = (AW.points as any[]).filter((p) => p.series === 'historical' || p.series === 'modern-de')
const YEARS = [...new Set([...items.flatMap((i) => i.points.map((p: any) => p.year)), ...emi.map((p) => p.year)])].sort((a, b) => a - b)
const TODAY = Math.max(...YEARS)
const idx = ref(Math.max(0, YEARS.indexOf(1812)))
const year = computed(() => YEARS[idx.value])

// The point for a year: the latest one at or before it, not older than 30 years, and never a pre-1950 point for a modern year
function pick(points: any[], bases: string[], y: number) {
  const ok = points.filter((p) => (!bases.length || bases.includes(p.basis)) && p.year <= y && p.year >= y - 30 && (y < 1950 || p.year >= 1950))
  return ok.sort((a, b) => b.year - a.year)[0]
}
const num = (v: number, d = 0) => v.toLocaleString(lang.value === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0 })
function dur(p: any) {
  if (!p) return ''
  const h = p.hours, hpd = p.hoursPerDay || 8
  if (h < 1) return `${num(Math.round(h * 60))} min`
  if (h < hpd * 1.5) return `${num(h, h < 10 ? 1 : 0)} h`
  return `${num(h / hpd, h / hpd < 10 ? 1 : 0)} ${t.value.thenNowDaysShort}`
}
// day length, shown in the small line when a value is given in working days
const dayNote = (p: any) => (p && p.hours >= (p.hoursPerDay || 8) * 1.5 ? ` · ${t.value.thenNowDays.replace('{h}', String(p.hoursPerDay || 8))}` : '')
const range = (p: any) => (p && p.low != null && p.high != null && (p.low !== p.hours || p.high !== p.hours) ? `${dur({ ...p, hours: p.low })} … ${dur({ ...p, hours: p.high })}` : '')
const cards = computed(() => items.map((i) => {
  const low = pick(i.points, LOW, year.value), avg = pick(i.points, AVG, year.value), farm = pick(i.points, FARM, year.value)
  const lowNow = pick(i.points, LOW, TODAY), avgNow = pick(i.points, AVG, TODAY)
  const factor = low && lowNow && low.year !== lowNow.year ? low.hours / lowNow.hours : null
  return { id: i.id, name: i[lang.value], low, avg, farm: farm && farm.year === low?.year ? farm : null, lowNow, avgNow, factor }
}))
const emiThen = computed(() => {
  const ok = emi.filter((p) => p.year <= year.value && p.year >= year.value - 30 && (year.value < 1950 || p.year >= 1950))
  return ok.sort((a, b) => b.year - a.year)[0]
})
const emiNow = emi.filter((p) => p.series === 'modern-de').sort((a, b) => b.year - a.year)[0]
const sources = computed(() => {
  const list = [...AZ.sources.map((s: any) => ({ title: s.title, url: s.url }))]
  const seen = new Set(list.map((s) => s.url))
  for (const u of [...emi.map((p) => p.source), AW.destinations.then.source, AW.destinations.now.source, AW.reasons.source, AW.reasons.source2]) {
    if (u && !seen.has(u)) { seen.add(u); list.push({ title: u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: u }) }
  }
  return list
})
const fmtFactor = (f: number) => (f >= 1 ? t.value.thenNowTimes.replace('{n}', num(f, f < 10 ? 1 : 0)) : t.value.thenNowLess.replace('{n}', num(1 / f, 1 / f < 10 ? 1 : 0)))
</script>

<template>
  <div class="sg-tn">
    <div class="sg-tn-ctrl">
      <span class="sg-tn-year">{{ year }}</span>
      <input v-model.number="idx" type="range" min="0" :max="YEARS.length - 1" step="1" :aria-label="t.thenNowYear" :aria-valuetext="String(year)" />
      <span class="sg-tn-today">{{ t.thenNowToday }}: {{ TODAY }}</span>
    </div>
    <div class="sg-tn-ticks"><button v-for="(y, i) in YEARS" :key="y" type="button" :class="{ on: i === idx }" @click="idx = i">{{ y }}</button></div>
    <div class="sg-tn-cards">
      <article v-for="c in cards" :key="c.id" class="sg-tn-card">
        <h3>{{ c.name }}</h3>
        <div class="then">
          <template v-if="c.low">
            <p class="v">{{ dur(c.low) }}</p>
            <p class="l">{{ t.thenNowLowest }}{{ dayNote(c.low) }}<span v-if="c.low.year !== year"> · {{ t.thenNowAsOf }} {{ c.low.year }}</span></p>
            <p v-if="range(c.low)" class="r">{{ range(c.low) }}</p>
            <p v-if="c.factor && c.factor !== 1" class="f">{{ fmtFactor(c.factor) }}</p>
          </template>
          <p v-else class="none">{{ t.thenNowNoData }}</p>
          <p v-if="c.avg" class="v2">{{ dur(c.avg) }} <span class="l">{{ t.thenNowAverage }}</span></p>
          <p v-if="c.farm" class="v2">{{ dur(c.farm) }} <span class="l">{{ t.thenNowFarm }}</span></p>
        </div>
        <div class="now">
          <p class="h">{{ t.thenNowToday }}</p>
          <p v-if="c.lowNow"><b>{{ dur(c.lowNow) }}</b> <span class="l">{{ t.thenNowLowest }}{{ dayNote(c.lowNow) }}</span></p>
          <p v-if="c.avgNow"><b>{{ dur(c.avgNow) }}</b> <span class="l">{{ t.thenNowAverage }}{{ dayNote(c.avgNow) }}</span></p>
        </div>
      </article>
      <article class="sg-tn-card emi">
        <h3>{{ t.thenNowEmigration }}</h3>
        <div class="then">
          <template v-if="emiThen">
            <p class="v">{{ num(emiThen.perThousand, 1) }} {{ t.thenNowPerThousand }}</p>
            <p class="l">{{ num(emiThen.value) }} {{ t.thenNowPeople }}<span v-if="emiThen.year !== year"> · {{ t.thenNowAsOf }} {{ emiThen.year }}</span></p>
            <p class="l">{{ t.thenNowDestinations }}: {{ emiThen.year < 1950 ? AW.destinations.then[lang] : AW.destinations.now[lang] }}</p>
          </template>
          <p v-else class="none">{{ t.thenNowNoData }}</p>
        </div>
        <div class="now">
          <p class="h">{{ t.thenNowToday }} ({{ emiNow.year }})</p>
          <p><b>{{ num(emiNow.perThousand, 1) }}</b> {{ t.thenNowPerThousand }} <span class="l">({{ num(emiNow.value) }})</span></p>
          <p class="l">{{ t.thenNowDestinations }}: {{ AW.destinations.now[lang] }}</p>
        </div>
      </article>
    </div>
    <p class="sg-tn-legend">{{ t.thenNowLowest }}: {{ t.thenNowLowestNote }} · {{ t.thenNowAverage }}: {{ t.thenNowAverageNote }}</p>
    <div class="sg-tn-reasons">
      <p class="h">{{ AW.reasons[lang].title }}</p>
      <div v-for="[label, pct] in AW.reasons[lang].items" :key="label" class="bar"><span class="lab">{{ label }}</span><span class="track"><span :style="{ width: pct + '%' }" /></span><span class="pct">{{ pct }} %</span></div>
      <p class="note">{{ AW.reasons[lang].note }} <a :href="AW.reasons.source2" target="_blank" rel="noopener">bpb</a> · <a :href="AW.reasons.source" target="_blank" rel="noopener">BiB</a></p>
    </div>
    <details class="sg-tn-more"><summary>{{ t.thenNowAssumptions }}</summary>
      <ul><li v-for="(a, i) in [...AZ.assumptions[lang], ...AW.caveats[lang]]" :key="i">{{ a }}</li></ul>
    </details>
    <details class="sg-tn-more"><summary>{{ t.thenNowSources }}</summary>
      <ul class="src"><li v-for="s in sources" :key="s.url"><a :href="s.url" target="_blank" rel="noopener"><i>{{ s.title }}</i></a></li></ul>
    </details>
  </div>
</template>

<style scoped>
.sg-tn { border: 1px solid var(--vp-c-divider); border-radius: 14px; padding: 14px 16px; margin: 16px 0 28px; }
.sg-tn-ctrl { display: flex; align-items: center; gap: 12px; }
.sg-tn-year { font-size: 2.4rem; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1; min-width: 4.2ch; }
.sg-tn-ctrl input { flex: 1; accent-color: var(--vp-c-brand-1); }
.sg-tn-today { font-size: 14px; color: var(--vp-c-text-2); white-space: nowrap; }
.sg-tn-ticks { display: flex; flex-wrap: wrap; gap: 4px; margin: 10px 0 14px; }
.sg-tn-ticks button { font-size: 12px; border: 1px solid var(--vp-c-divider); border-radius: 999px; padding: 1px 8px; color: var(--vp-c-text-2); font-variant-numeric: tabular-nums; }
.sg-tn-ticks button.on { background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: var(--vp-c-bg); }
.sg-tn-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
.sg-tn-card { border: 1px solid var(--vp-c-divider); border-top: 5px solid var(--vp-c-brand-3); border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.sg-tn-card.emi { border-top-color: var(--sg-fam-E); }
.sg-tn-card h3 { font-size: 15px; margin: 0 !important; padding: 0 !important; border: 0 !important; line-height: 1.3; }
.sg-tn-card p { margin: 0 !important; line-height: 1.35; }
.sg-tn-card .v { font-size: 1.45rem; font-weight: 700; }
.sg-tn-card .v2 { font-size: 15px; font-weight: 600; }
.sg-tn-card .l, .sg-tn-card .r { font-size: 12px; color: var(--vp-c-text-2); font-weight: 400; }
.sg-tn-card .f { font-size: 13px; font-weight: 600; color: var(--vp-c-brand-1); }
.sg-tn-card .none { font-size: 13px; color: var(--vp-c-text-3); font-style: italic; }
.sg-tn-card .now { border-top: 1px dashed var(--vp-c-divider); padding-top: 6px; margin-top: auto; font-size: 14px; }
.sg-tn-card .now .h { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--vp-c-text-3); }
.sg-tn-legend { font-size: 12px !important; color: var(--vp-c-text-3); margin: 10px 0 !important; }
.sg-tn-reasons { margin: 14px 0 6px; }
.sg-tn-reasons .h { font-weight: 600; font-size: 14px; margin: 0 0 6px !important; }
.sg-tn-reasons .bar { display: grid; grid-template-columns: minmax(140px, 260px) 1fr 3.5em; gap: 8px; align-items: center; font-size: 13px; margin: 3px 0; }
.sg-tn-reasons .track { height: 8px; background: var(--vp-c-bg-soft); border-radius: 4px; overflow: hidden; }
.sg-tn-reasons .track span { display: block; height: 100%; background: var(--sg-fam-E); }
.sg-tn-reasons .pct { text-align: right; font-variant-numeric: tabular-nums; }
.sg-tn-reasons .note { font-size: 12px !important; color: var(--vp-c-text-2); margin-top: 6px !important; }
.sg-tn-more { margin: 8px 0; font-size: 14px; }
.sg-tn-more summary { cursor: pointer; color: var(--vp-c-brand-1); }
.sg-tn-more li { margin: 4px 0 !important; }
.sg-tn-more .src a { overflow-wrap: anywhere; }
</style>

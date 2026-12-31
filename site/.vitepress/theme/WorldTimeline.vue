<script setup lang="ts">
// Interactive timeline and map for "The World of the Brothers Grimm": a year slider (1785 to 1863) with a play button,
// a schematic map of the places in the brothers' lives (where they live, their route so far, this year's events),
// and the events up to the chosen year with their sources. Data: data/welt/zeitleiste.yaml (via npm run data).
// Drawn in place, no map service: nothing is loaded from other servers.
import { computed, onBeforeUnmount, ref } from 'vue'
import data from '../data/zeitleiste.json'
import { useI18n } from './lib'

const { lang, t } = useI18n()
const MIN = 1785, MAX = 1863
const year = ref(1812)
const playing = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
function stop() { playing.value = false; if (timer) clearInterval(timer) }
function play() {
  if (playing.value) return stop()
  if (year.value >= MAX) year.value = MIN
  playing.value = true
  timer = setInterval(() => { if (year.value >= MAX) stop(); else year.value++ }, 420)
}
onBeforeUnmount(stop)
const step = (d: number) => { stop(); year.value = Math.min(MAX, Math.max(MIN, year.value + d)) }

// Map: equirectangular, longitude scaled for latitude 50.5, from Paris to Vienna and Berlin
const B = { lonMin: 1.4, lonMax: 17.4, latMin: 47.7, latMax: 53.2 }
const W = 640, H = Math.round(W * ((B.latMax - B.latMin) / ((B.lonMax - B.lonMin) * Math.cos((50.5 * Math.PI) / 180))))
const xy = (o: any) => [((o.lon - B.lonMin) / (B.lonMax - B.lonMin)) * W, ((B.latMax - o.lat) / (B.latMax - B.latMin)) * H]
const LEFT = new Set(['frankfurt', 'marburg', 'wien'])
const ABOVE = new Set(['goettingen']) // label above the dot where neighbours are close
const orte = data.orte as Record<string, any>
const KIND = ['leben', 'werk', 'politik', 'not']

// Legend as filter: each kind can be switched on and off (at least one stays on), list and map follow
const active = ref<string[]>([...KIND])
const toggle = (k: string) => {
  const on = active.value.includes(k)
  if (on && active.value.length === 1) return
  active.value = on ? active.value.filter((x) => x !== k) : [...active.value, k]
}
const shown = computed(() => data.ereignisse.filter((e: any) => active.value.includes(e.art)))
const upTo = computed(() => shown.value.filter((e: any) => e.jahr <= year.value))
const thisYear = computed(() => shown.value.filter((e: any) => e.jahr === year.value))
const list = computed(() => [...upTo.value].reverse())
const home = computed(() => [...data.wohnorte].reverse().find((w: any) => w.ab <= year.value))
const route = computed(() => data.wohnorte.filter((w: any) => w.ab <= year.value).map((w: any) => xy(orte[w.ort]).map((v) => v.toFixed(1)).join(',')).join(' '))
const places = computed(() => {
  const seen = new Set<string>(data.wohnorte.filter((w: any) => w.ab <= year.value).map((w: any) => w.ort))
  for (const e of upTo.value) seen.add(e.ort)
  // every place is on the map from the start, faint until it becomes part of the story
  return Object.keys(orte).filter((k) => !orte[k].ohnePunkt).map((k) => ({ k, name: orte[k][lang.value], at: xy(orte[k]), seen: seen.has(k), now: thisYear.value.some((e: any) => e.ort === k) }))
})
const ages = computed(() => {
  const y = year.value
  const one = (name: string, born: number, died: number) => (y >= died ? `${name} †${died}` : `${name} ${Math.max(0, y - born)}`)
  return `${one('Jacob', 1785, 1863)}, ${one('Wilhelm', 1786, 1859)}`
})
const refs = (r: string) => String(r).split(/\s+/)
</script>

<template>
  <div class="sg-tl">
    <div class="sg-tl-head">
      <span class="sg-tl-year">{{ year }}</span>
      <span class="sg-tl-ages">{{ ages }}</span>
      <span v-if="home" class="sg-tl-home">{{ t.timelineHome }}: <b>{{ orte[home.ort][lang] }}</b></span>
    </div>
    <div class="sg-tl-controls">
      <button type="button" class="sg-tl-play" :aria-pressed="playing" @click="play">{{ playing ? '❚❚ ' + t.timelinePause : '▶ ' + t.timelinePlay }}</button>
      <button type="button" class="sg-tl-step" :aria-label="t.timelinePrev" @click="step(-1)">‹</button>
      <input v-model.number="year" type="range" :min="MIN" :max="MAX" step="1" :aria-label="t.timelineTitle" @input="stop" />
      <button type="button" class="sg-tl-step" :aria-label="t.timelineNext" @click="step(1)">›</button>
    </div>
    <svg class="sg-tl-map" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="t.timelineMapLabel">
      <rect :width="W" :height="H" rx="14" class="bg" />
      <g class="grid"><line v-for="lon in [4, 6, 8, 10, 12, 14, 16]" :key="'o' + lon" :x1="xy({ lon, lat: 0 })[0]" :x2="xy({ lon, lat: 0 })[0]" y1="0" :y2="H" /><line v-for="lat in [48, 49, 50, 51, 52, 53]" :key="'a' + lat" x1="0" :x2="W" :y1="xy({ lon: 0, lat })[1]" :y2="xy({ lon: 0, lat })[1]" /></g>
      <polyline v-if="route.includes(' ')" :points="route" class="route" />
      <g v-for="p in places" :key="p.k" :class="['place', { home: home && home.ort === p.k, now: p.now, future: !p.seen }]">
        <circle v-if="p.now" :cx="p.at[0]" :cy="p.at[1]" r="16" class="pulse" />
        <circle :cx="p.at[0]" :cy="p.at[1]" :r="home && home.ort === p.k ? 8 : 5" />
        <text :x="ABOVE.has(p.k) ? p.at[0] : p.at[0] + (LEFT.has(p.k) ? -11 : 11)" :y="ABOVE.has(p.k) ? p.at[1] - 12 : p.at[1] + 4" :text-anchor="ABOVE.has(p.k) ? 'middle' : LEFT.has(p.k) ? 'end' : 'start'">{{ p.name }}</text>
      </g>
    </svg>
    <p class="sg-tl-note">{{ t.timelineMapNote }}</p>
    <div class="sg-tl-legend" role="group" :aria-label="t.timelineFilter">
      <span class="sg-tl-filter-label">{{ t.timelineFilter }}:</span>
      <button v-for="k in KIND" :key="k" type="button" :class="['k', k, { off: !active.includes(k) }]" :aria-pressed="active.includes(k)" @click="toggle(k)">{{ t['timelineKind_' + k] }}</button>
    </div>
    <ol class="sg-tl-list">
      <li v-for="(e, i) in list" :key="i" :class="['k', e.art, { now: e.jahr === year }]">
        <span class="y">{{ e.jahr }}</span>
        <span class="txt">{{ e[lang] }} <span class="refs"><a v-for="r in refs(e.ref)" :key="r" class="sg-ref" :href="`#wref-${r}`">[{{ r.replace(/^W/, '') }}]</a></span></span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.sg-tl { border: 1px solid var(--vp-c-divider); border-radius: 14px; padding: 14px 16px; margin: 16px 0 28px; }
.sg-tl-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 18px; }
.sg-tl-year { font-size: 2.4rem; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1; }
.sg-tl-ages, .sg-tl-home { font-size: 15px; color: var(--vp-c-text-2); }
.sg-tl-controls { display: flex; align-items: center; gap: 8px; margin: 12px 0; }
.sg-tl-controls input { flex: 1; accent-color: var(--vp-c-brand-1); }
.sg-tl-play { border-radius: 999px; padding: 5px 14px; background: var(--vp-c-brand-1); color: var(--vp-c-bg); font-weight: 600; white-space: nowrap; }
.sg-tl-step { width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--vp-c-divider); font-size: 18px; line-height: 1; }
.sg-tl-map { width: 100%; height: auto; display: block; }
.sg-tl-map .bg { fill: var(--vp-c-bg-soft); }
.sg-tl-map .grid line { stroke: var(--vp-c-divider); stroke-width: 1; }
.sg-tl-map .route { fill: none; stroke: var(--vp-c-brand-3); stroke-width: 3; stroke-dasharray: 7 6; stroke-linejoin: round; }
.sg-tl-map .place circle { fill: var(--vp-c-text-3); }
.sg-tl-map .place.home circle { fill: var(--vp-c-brand-1); stroke: var(--vp-c-bg); stroke-width: 2; }
.sg-tl-map .place.now circle.pulse { fill: none; stroke: #e2a03f; stroke-width: 3; animation: sg-pulse 1.2s ease-out infinite; transform-box: fill-box; transform-origin: center; }
.sg-tl-map text { font-size: 15px; fill: var(--vp-c-text-1); paint-order: stroke; stroke: var(--vp-c-bg-soft); stroke-width: 4px; }
.sg-tl-map .place.home text { font-weight: 700; }
.sg-tl-map .place.future { opacity: .35; }
@keyframes sg-pulse { from { opacity: 1; transform: scale(.6); } to { opacity: 0; transform: scale(1.5); } }
@media (prefers-reduced-motion: reduce) { .sg-tl-map .place.now circle.pulse { animation: none; } }
.sg-tl-note { font-size: 12px !important; color: var(--vp-c-text-3); margin: 4px 0 8px !important; }
.sg-tl-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; font-size: 13px; color: var(--vp-c-text-2); }
.sg-tl-filter-label { margin-right: 2px; }
.sg-tl-legend button { display: inline-flex; align-items: center; border: 1.5px solid var(--kc); border-radius: 999px; padding: 3px 12px; color: var(--vp-c-text-1); background: color-mix(in srgb, var(--kc) 16%, transparent); cursor: pointer; }
.sg-tl-legend button.off { opacity: .45; background: transparent; border-style: dashed; text-decoration: line-through; }
.sg-tl-legend .k::before, .sg-tl-list .k .y::before { content: ''; display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 6px; background: var(--kc); }
.k.leben { --kc: var(--sg-fam-S); } .k.werk { --kc: var(--sg-fam-M); } .k.politik { --kc: var(--sg-fam-V); } .k.not { --kc: var(--sg-fam-E); }
.sg-tl-list { list-style: none; padding: 0 !important; margin: 12px 0 0 !important; max-height: 340px; overflow: auto; }
.sg-tl-list li { display: flex; gap: 12px; padding: 6px 8px; border-radius: 8px; margin: 0 !important; font-size: 15px; }
.sg-tl-list li.now { background: var(--vp-c-brand-soft); }
.sg-tl-list .y { font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
.sg-tl-list .refs { white-space: nowrap; }
</style>

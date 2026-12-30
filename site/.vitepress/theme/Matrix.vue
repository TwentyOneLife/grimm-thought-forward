<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Concept from './Concept.vue'
import { conceptById, concepts, families, tales, useI18n } from './lib'

type Audience = 'all' | 'children' | 'adults'
const { lang, t, link } = useI18n()

const audience = ref<Audience>('all')
const minRating = ref(2)
const activeFamilies = ref<string[]>(families.map((f: any) => f.id))
const concept = ref('')
const query = ref('')
const hideEmpty = ref(true)

// Children: strong tales only, never adult-only. Adults: everything with a credible link.
const visibleTales = computed(() => {
  const q = query.value.trim().toLowerCase()
  const L = lang.value
  return tales
    .filter((x: any) => !x.excluded && x.rating >= minRating.value)
    .filter((x: any) => (audience.value === 'children' ? x.strong && !x.adultOnly : true))
    .filter((x: any) => x.concepts.some((id: string) => activeFamilies.value.includes(id[0])))
    .filter((x: any) => (concept.value ? x.concepts.includes(concept.value) : true))
    .filter((x: any) => {
      if (!q) return true
      const hay = [x[L].title, x[L].link, x[L].lesson, ...x.concepts.flatMap((id: string) => [id, conceptById[id][L].name, conceptById[id][L].child])]
      return hay.join(' ').toLowerCase().includes(q)
    })
    .sort((a: any, b: any) => b.rating - a.rating || a.id.localeCompare(b.id, 'en', { numeric: true }))
})
const visibleConcepts = computed(() => concepts
  .filter((c: any) => activeFamilies.value.includes(c.family))
  .filter((c: any) => !hideEmpty.value || visibleTales.value.some((x: any) => x.concepts.includes(c.id))))

function toggleFamily(id: string) {
  const a = activeFamilies.value
  activeFamilies.value = a.includes(id) ? a.filter((x) => x !== id) : [...a, id]
}
function reset() {
  audience.value = 'all'; minRating.value = 2; activeFamilies.value = families.map((f: any) => f.id)
  concept.value = ''; query.value = ''; hideEmpty.value = true
}

// Filters live in the URL so a view can be shared. No storage, no tracking.
onMounted(() => {
  const p = new URLSearchParams(location.search)
  if (p.get('a')) audience.value = p.get('a') as Audience
  if (p.get('r')) minRating.value = Number(p.get('r'))
  if (p.get('f')) activeFamilies.value = p.get('f')!.split('')
  if (p.get('c')) concept.value = p.get('c')!
  if (p.get('q')) query.value = p.get('q')!
})
watch([audience, minRating, activeFamilies, concept, query], () => {
  const p = new URLSearchParams()
  if (audience.value !== 'all') p.set('a', audience.value)
  if (minRating.value !== 2) p.set('r', String(minRating.value))
  if (activeFamilies.value.length !== families.length) p.set('f', activeFamilies.value.join(''))
  if (concept.value) p.set('c', concept.value)
  if (query.value) p.set('q', query.value)
  const s = p.toString()
  history.replaceState(null, '', s ? `?${s}` : location.pathname)
})
</script>

<template>
  <div class="sg-matrix">
    <div class="sg-controls">
      <fieldset class="sg-seg">
        <button v-for="a in (['all', 'children', 'adults'] as Audience[])" :key="a" type="button" :class="{ on: audience === a }" @click="audience = a">
          {{ a === 'all' ? t.matrixAudienceAll : a === 'children' ? t.matrixAudienceChildren : t.matrixAudienceAdults }}
        </button>
      </fieldset>
      <label class="sg-field">{{ t.matrixMinRating }}
        <select v-model.number="minRating">
          <option :value="1">{{ t.matrixRating1 }}</option>
          <option :value="2">{{ t.matrixRating2 }}</option>
          <option :value="3">{{ t.matrixRating3 }}</option>
        </select>
      </label>
      <label class="sg-field">{{ t.matrixFind }}
        <select v-model="concept">
          <option value="">{{ t.matrixAnyConcept }}</option>
          <optgroup v-for="f in families" :key="f.id" :label="`${f.id}: ${f[lang].name}`">
            <option v-for="c in concepts.filter((x) => x.family === f.id)" :key="c.id" :value="c.id">{{ c.id }} {{ c[lang].name }}</option>
          </optgroup>
        </select>
      </label>
      <label class="sg-field sg-grow">{{ t.filterSearch }}
        <input v-model="query" type="search" :placeholder="t.matrixSearchPlaceholder" />
      </label>
    </div>

    <div class="sg-chips">
      <button v-for="f in families" :key="f.id" type="button" :class="['sg-chip', `fam-${f.id}`, { off: !activeFamilies.includes(f.id) }]"
        :aria-pressed="activeFamilies.includes(f.id)" @click="toggleFamily(f.id)">{{ f.id }} {{ f[lang].name }}</button>
      <label class="sg-check"><input v-model="hideEmpty" type="checkbox" /> {{ t.matrixHideEmpty }}</label>
      <button type="button" class="sg-reset" @click="reset">{{ t.reset }}</button>
    </div>

    <p class="sg-count">
      {{ visibleTales.length }} × {{ visibleConcepts.length }} {{ t.matrixCount }}
      <template v-if="concept"> · {{ conceptById[concept][lang].child }}</template>
      <template v-if="audience === 'children'"> · {{ t.matrixChildrenNote }}</template>
    </p>

    <div class="sg-scroll" tabindex="0">
      <table>
        <thead>
          <tr>
            <th class="sg-sticky">{{ t.tale }}</th>
            <th class="sg-rate">{{ t.rating }}</th>
            <th v-for="c in visibleConcepts" :key="c.id" :class="['sg-col', `fam-${c.family}`]"><Concept :id="c.id" label="id" /></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="x in visibleTales" :key="x.id">
            <th class="sg-sticky" scope="row">
              <span class="sg-num">{{ x.num }}</span>
              <a v-if="x.strong" :href="link(`/tales/${x[lang].slug}`)">{{ x[lang].title }}</a>
              <span v-else>{{ x[lang].title }}</span>
              <span v-if="x.adultOnly" class="sg-tag">{{ t.adultsOnly }}</span>
              <span v-if="x.ageNote" class="sg-tag">{{ t.ageNote }}</span>
              <span class="sg-link">{{ x[lang].link }}</span>
            </th>
            <td class="sg-rate"><span :class="`r r${x.rating}`" :title="t.ratingLabels[x.rating]">{{ x.rating }}</span></td>
            <td v-for="c in visibleConcepts" :key="c.id" :class="['sg-cell', { focus: c.id === concept }]">
              <span v-if="x.concepts.includes(c.id)" :class="`dot r${x.rating}`" :title="`${x[lang].title} ${t.matrixCarries} ${c.id} ${c[lang].name}`">●</span>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!visibleTales.length" class="sg-empty">{{ t.matrixEmpty }}</p>
    </div>
  </div>
</template>

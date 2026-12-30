<script setup lang="ts">
// All questions: filter by tale, concept, age and text, sort by tale, concept or age. Filters live in the URL.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import questions from '../data/questions.json'
import QuestionCard from './QuestionCard.vue'
import { AGES } from './age'
import { concepts, families, taleById, useI18n } from './lib'

const { lang, t } = useI18n()
const tale = ref('')
const concept = ref('')
const ageF = ref('')
const query = ref('')
const sort = ref<'tale' | 'concept' | 'age'>('tale')
const target = ref('')

const taleOptions = computed(() => [...new Set(questions.map((q: any) => q.tale))].map((id) => taleById[id])
  .sort((a: any, b: any) => a[lang.value].title.localeCompare(b[lang.value].title, lang.value)))
const usedConcepts = new Set(questions.flatMap((q: any) => q.concepts))
const num = (id: string) => parseFloat(id.replace(/\D+/g, '')) || 0

const list = computed(() => {
  const q = query.value.trim().toLowerCase()
  const out = questions
    .filter((x: any) => !tale.value || x.tale === tale.value)
    .filter((x: any) => !concept.value || x.concepts.includes(concept.value))
    .filter((x: any) => !ageF.value || x.age === ageF.value)
    .filter((x: any) => !q || `${x[lang.value].question} ${x[lang.value].answer} ${taleById[x.tale][lang.value].title}`.toLowerCase().includes(q))
  const byTale = (a: any, b: any) => num(a.tale) - num(b.tale) || AGES.indexOf(a.age) - AGES.indexOf(b.age)
  if (sort.value === 'age') return out.sort((a: any, b: any) => AGES.indexOf(a.age) - AGES.indexOf(b.age) || num(a.tale) - num(b.tale))
  if (sort.value === 'concept') return out.sort((a: any, b: any) => a.concepts[0].localeCompare(b.concepts[0], 'en', { numeric: true }) || byTale(a, b))
  return out.sort(byTale)
})

function reset() { tale.value = ''; concept.value = ''; ageF.value = ''; query.value = ''; sort.value = 'tale' }
const ageLabel = (a: string) => t.value[`age${a[0].toUpperCase()}${a.slice(1)}`]

onMounted(async () => {
  const p = new URLSearchParams(location.search)
  if (p.get('tale')) tale.value = taleById[p.get('tale')!] ? p.get('tale')! : `KHM${p.get('tale')}`
  if (p.get('c')) concept.value = p.get('c')!
  if (p.get('age')) ageF.value = p.get('age')!
  if (p.get('q')) query.value = p.get('q')!
  if (p.get('sort')) sort.value = p.get('sort') as any
  // A link to #question-id opens that interpretation and scrolls to it.
  await focusHash()
  // Related questions link within this page: clear filters so the target is visible, then jump to it.
  window.addEventListener('hashchange', () => { reset(); focusHash() })
})
async function focusHash() {
  target.value = decodeURIComponent(location.hash.slice(1))
  await nextTick()
  if (target.value) document.getElementById(target.value)?.scrollIntoView({ block: 'center' })
}
watch([tale, concept, ageF, query, sort], () => {
  const p = new URLSearchParams()
  if (tale.value) p.set('tale', tale.value)
  if (concept.value) p.set('c', concept.value)
  if (ageF.value) p.set('age', ageF.value)
  if (query.value) p.set('q', query.value)
  if (sort.value !== 'tale') p.set('sort', sort.value)
  const s = p.toString()
  history.replaceState(null, '', (s ? `?${s}` : location.pathname) + location.hash)
})
</script>

<template>
  <div class="sg-hub">
    <div class="sg-controls">
      <label class="sg-field">{{ t.filterTale }}
        <select v-model="tale">
          <option value="">{{ t.filterAny }}</option>
          <option v-for="x in taleOptions" :key="x.id" :value="x.id">{{ x[lang].title }}</option>
        </select>
      </label>
      <label class="sg-field">{{ t.filterConcept }}
        <select v-model="concept">
          <option value="">{{ t.filterAny }}</option>
          <optgroup v-for="f in families" :key="f.id" :label="`${f.id}: ${f[lang].name}`">
            <option v-for="c in concepts.filter((x) => x.family === f.id && usedConcepts.has(x.id))" :key="c.id" :value="c.id">{{ c.id }} {{ c[lang].name }}</option>
          </optgroup>
        </select>
      </label>
      <fieldset class="sg-seg" :aria-label="t.filterAge">
        <button type="button" :class="{ on: !ageF }" @click="ageF = ''">{{ t.filterAny }}</button>
        <button v-for="a in AGES" :key="a" type="button" :class="{ on: ageF === a }" @click="ageF = a">{{ ageLabel(a) }}</button>
      </fieldset>
      <label class="sg-field sg-grow">{{ t.filterSearch }}
        <input v-model="query" type="search" />
      </label>
      <label class="sg-field">{{ t.sortBy }}
        <select v-model="sort">
          <option value="tale">{{ t.sortTale }}</option>
          <option value="concept">{{ t.sortConcept }}</option>
          <option value="age">{{ t.sortAge }}</option>
        </select>
      </label>
      <button type="button" class="sg-reset" @click="reset">{{ t.reset }}</button>
    </div>
    <p class="sg-count">{{ list.length }} {{ t.results }}</p>
    <QuestionCard v-for="q in list" :key="q.id" :q="q" show-tale :open="q.id === target" :class="{ target: q.id === target }" />
  </div>
</template>

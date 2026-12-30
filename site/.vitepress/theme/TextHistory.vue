<script setup lang="ts">
// Timeline of a tale's editions: when features appear or disappear, and how long the text is.
// Every number comes from tools/research/fetch-editions.mjs, counted in the Wikisource transcriptions.
import { computed } from 'vue'
import books from '../data/books.json'
import { taleById, useI18n } from './lib'

const props = defineProps<{ tale: string }>()
const { lang, t } = useI18n()
const h = computed(() => (books as any)[taleById[props.tale].key]?.history)
const feature = (id: string) => h.value.features.find((f: any) => f.id === id)
const maxWords = computed(() => Math.max(...h.value.editions.map((e: any) => e.words)))
const eventsOf = (year: number) => h.value.events.filter((e: any) => e.year === year)
const delta = (i: number) => {
  if (i === 0) return ''
  const a = h.value.editions[i - 1].words, b = h.value.editions[i].words
  const pct = Math.round(((b - a) / a) * 100)
  return Math.abs(pct) >= 3 ? `${pct > 0 ? '+' : ''}${pct} %` : ''
}
</script>

<template>
  <div v-if="h" class="sg-hist-tl">
    <ol>
      <li v-for="(e, i) in h.editions" :key="e.year" :class="{ change: eventsOf(e.year).length || delta(i) }">
        <div class="sg-tl-year"><a :href="e.url" target="_blank" rel="noopener">{{ e.year }}</a><small>{{ e.edition }}. {{ t.historyEdition }}</small></div>
        <div class="sg-tl-bar"><span :style="{ width: `${(e.words / maxWords) * 100}%` }" /></div>
        <div class="sg-tl-words">{{ e.words.toLocaleString(lang) }} {{ t.historyWords }} <strong v-if="delta(i)">{{ delta(i) }}</strong></div>
        <ul class="sg-tl-events">
          <li v-for="ev in eventsOf(e.year)" :key="ev.feature" :class="ev.kind">
            <span class="sg-tl-kind">{{ ev.kind === 'added' ? t.historyAdded : ev.kind === 'removed' ? t.historyRemoved : t.historyPresent }}</span>
            {{ feature(ev.feature)[lang] }}
          </li>
        </ul>
      </li>
    </ol>
    <details class="sg-tl-table">
      <summary>{{ t.historyCounts }}</summary>
      <table>
        <thead><tr><th>{{ t.historyFeature }}</th><th v-for="e in h.editions" :key="e.year">{{ e.year }}</th></tr></thead>
        <tbody>
          <tr v-for="f in h.features" :key="f.id">
            <td>{{ f[lang] }}</td>
            <td v-for="e in h.editions" :key="e.year" :class="{ zero: !e.counts[f.id] }">{{ e.counts[f.id] }}</td>
          </tr>
        </tbody>
      </table>
    </details>
    <p class="sg-tl-note">{{ t.historySource }}</p>
  </div>
</template>

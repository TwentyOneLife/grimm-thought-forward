<script setup lang="ts">
import { computed } from 'vue'
import questions from '../data/questions.json'
import Concept from './Concept.vue'
import { taleById, useI18n } from './lib'

const props = defineProps<{ q: any; showTale?: boolean; open?: boolean }>()
const { lang, t, link } = useI18n()

// Tiny, safe formatter: escape HTML, then *italic*.
const fmt = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c])
  .replace(/\*([^*]+)\*/g, '<em>$1</em>')

const ageLabel = (a: string) => t.value[`age${a[0].toUpperCase()}${a.slice(1)}`]

// Related: hand-picked first, then other tales sharing a concept, closest age first.
const ORDER = ['klein', 'kind', 'gross']
const related = computed(() => {
  const own = new Set(props.q.related)
  const manual = questions.filter((x: any) => own.has(x.id))
  const auto = questions
    .filter((x: any) => x.tale !== props.q.tale && !own.has(x.id) && x.concepts.some((c: string) => props.q.concepts.includes(c)))
    .sort((a: any, b: any) => Math.abs(ORDER.indexOf(a.age) - ORDER.indexOf(props.q.age)) - Math.abs(ORDER.indexOf(b.age) - ORDER.indexOf(props.q.age)))
  return [...manual, ...auto].slice(0, 4)
})
</script>

<template>
  <article :id="q.id" :class="['sg-q', `age-${q.age}`]">
    <header class="sg-q-head">
      <span class="sg-q-age">{{ ageLabel(q.age) }}</span>
      <a v-if="showTale" class="sg-q-tale" :href="link(`/tales/${taleById[q.tale][lang].slug}`)">{{ taleById[q.tale][lang].title }}</a>
      <span class="sg-q-concepts"><Concept v-for="c in q.concepts" :key="c" :id="c" label="id" /></span>
    </header>
    <p class="sg-q-text" v-html="fmt(q[lang].question)" />
    <details class="sg-q-answer" :open="open">
      <summary>{{ t.ourInterpretation }}</summary>
      <p v-html="fmt(q[lang].answer)" />
      <template v-if="q[lang].learn">
        <p class="sg-q-sub">{{ t.qLearn }}</p>
        <p v-html="fmt(q[lang].learn)" />
      </template>
      <template v-if="q[lang].talk">
        <p class="sg-q-sub">{{ t.qTalk }}</p>
        <dl class="sg-q-talk">
          <template v-for="(line, i) in q[lang].talk" :key="i">
            <dt :class="i % 2 ? 'child' : 'adult'">{{ i % 2 ? t.qTalkChild : t.qTalkAdult }}</dt>
            <dd v-html="fmt(line)" />
          </template>
        </dl>
      </template>
      <p v-if="q[lang].next" class="sg-q-next"><strong>{{ t.qNext }}:</strong> <span v-html="fmt(q[lang].next)" /></p>
      <div v-if="related.length" class="sg-q-related">
        <span>{{ t.relatedQuestions }}:</span>
        <ul>
          <li v-for="r in related" :key="r.id">
            <a :href="link(`/questions#${r.id}`)">{{ r[lang].question }}</a>
            <small> ({{ taleById[r.tale][lang].title }}, {{ ageLabel(r.age) }})</small>
          </li>
        </ul>
      </div>
    </details>
  </article>
</template>

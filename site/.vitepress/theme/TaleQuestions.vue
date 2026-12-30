<script setup lang="ts">
// Questions for one tale. Questions for the chosen age come first, all other ages are collapsed below.
import { computed } from 'vue'
import questions from '../data/questions.json'
import QuestionCard from './QuestionCard.vue'
import { age } from './age'
import { useI18n } from './lib'

const props = defineProps<{ tale: string }>()
const { t, link } = useI18n()
const mine = computed(() => questions.filter((q: any) => q.tale === props.tale))
const now = computed(() => mine.value.filter((q: any) => q.age === age.value))
const other = computed(() => mine.value.filter((q: any) => q.age !== age.value))
</script>

<template>
  <div class="sg-tale-questions">
    <QuestionCard v-for="q in now" :key="q.id" :q="q" />
    <details v-if="other.length" class="sg-later">
      <summary>{{ t.questionsOtherAges }} ({{ other.length }})</summary>
      <QuestionCard v-for="q in other" :key="q.id" :q="q" />
    </details>
    <p><a :href="link(`/questions?tale=${tale}`)">{{ t.allQuestions }} →</a></p>
  </div>
</template>

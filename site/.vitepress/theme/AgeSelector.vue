<script setup lang="ts">
import { age, AGES, setAge } from './age'
import { useI18n } from './lib'

defineProps<{ compact?: boolean }>()
const { t } = useI18n()
const label = (a: string, long = false) => t.value[`age${a[0].toUpperCase()}${a.slice(1)}${long ? 'Long' : ''}`]
</script>

<template>
  <div :class="['sg-age', { compact }]" role="group" :aria-label="t.ageTitle">
    <span class="sg-age-title">{{ t.ageTitle }}</span>
    <button v-for="a in AGES" :key="a" type="button" :class="{ on: age === a }" :aria-pressed="age === a"
      :title="label(a, true)" @click="setAge(a)">{{ label(a) }}</button>
    <p v-if="!compact" class="sg-age-hint">{{ t.ageHint }}</p>
  </div>
</template>

<script setup lang="ts">
// A concept chip with a tooltip: opens on hover, on keyboard focus and on tap.
import { computed, ref, useId } from 'vue'
import { conceptById, useI18n } from './lib'

const props = defineProps<{ id: string; label?: 'id' | 'name' | 'both' }>()
const { lang, t, link } = useI18n()
const c = computed(() => conceptById[props.id])
const open = ref(false)
const tipId = `tip-${useId()}`
const text = computed(() => {
  const n = c.value?.[lang.value]?.name ?? props.id
  return props.label === 'id' ? props.id : props.label === 'name' ? n : `${props.id} ${n}`
})
</script>

<template>
  <span v-if="c" :class="['sg-concept', `fam-${c.family}`]" @mouseenter="open = true" @mouseleave="open = false">
    <a :href="link(`/concepts/${c.slug}`)" :aria-describedby="tipId" @focus="open = true" @blur="open = false"
      @click="(e) => { if (!open && 'ontouchstart' in window) { e.preventDefault(); open = true } }">{{ text }}</a>
    <span v-show="open" :id="tipId" role="tooltip" class="sg-tip">
      <strong>{{ c.id }} {{ c[lang].name }}</strong>
      <span class="sg-tip-child">{{ c[lang].child }}</span>
      <span>{{ c[lang].tooltip }}</span>
      <a :href="link(`/concepts/${c.slug}`)" class="sg-tip-more">{{ t.deeper }} →</a>
    </span>
  </span>
  <span v-else>{{ id }}</span>
</template>

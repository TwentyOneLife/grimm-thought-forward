<script setup lang="ts">
// Lists every German and English voice this browser offers, reads the same sample sentence in each,
// and lets the visitor choose a default voice per language (stored in this browser, used by "Read me").
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from './lib'
import { voiceKey } from './voices'

const { t } = useI18n()
// Sample sentences are data in their own language, quoted on the page (not part of the page language).
const SAMPLE: Record<string, string> = {
  de: 'Hänsel und Gretel gingen Hand in Hand durch den Wald, und die weißen Kieselsteine glänzten im Mondlicht wie neue Münzen.',
  en: 'Hansel and Gretel walked hand in hand through the forest, and the white pebbles shone in the moonlight like new coins.',
}
const LANGS = ['de', 'en'] as const
const supported = ref(true)
const list = ref<Record<string, SpeechSynthesisVoice[]>>({ de: [], en: [] })
const chosen = ref<Record<string, string>>({ de: '', en: '' })
const speaking = ref('')

function load() {
  const all = window.speechSynthesis.getVoices()
  for (const l of LANGS) list.value[l] = all.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(l))
    .sort((a, b) => Number(a.localService) - Number(b.localService) || a.name.localeCompare(b.name))
  for (const l of LANGS) { try { chosen.value[l] = localStorage.getItem(voiceKey(l)) || '' } catch {} }
}
onMounted(() => {
  supported.value = 'speechSynthesis' in window
  if (!supported.value) return
  load()
  window.speechSynthesis.addEventListener('voiceschanged', load)
})
onBeforeUnmount(() => { if (supported.value) { window.speechSynthesis.cancel(); window.speechSynthesis.removeEventListener('voiceschanged', load) } })

function play(v: SpeechSynthesisVoice, l: string) {
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(SAMPLE[l])
  u.voice = v; u.lang = v.lang; u.rate = 0.95
  u.onend = u.onerror = () => { if (speaking.value === v.name) speaking.value = '' }
  speaking.value = v.name
  window.speechSynthesis.speak(u)
}
function choose(v: SpeechSynthesisVoice, l: string) {
  chosen.value[l] = chosen.value[l] === v.name ? '' : v.name
  try { chosen.value[l] ? localStorage.setItem(voiceKey(l), v.name) : localStorage.removeItem(voiceKey(l)) } catch {}
}
</script>

<template>
  <div class="sg-voices">
    <p v-if="!supported">{{ t.voicesNone }}</p>
    <section v-for="l in LANGS" v-else :key="l">
      <h2 :id="`voices-${l}`">{{ t[`voicesLang_${l}`] }} <small>({{ list[l].length }})</small></h2>
      <blockquote>{{ SAMPLE[l] }}</blockquote>
      <p v-if="!list[l].length" class="sg-voices-none">{{ t.voicesNoneLang }}</p>
      <ul>
        <li v-for="v in list[l]" :key="v.name" :class="{ on: chosen[l] === v.name }">
          <button type="button" class="play" @click="play(v, l)">{{ speaking === v.name ? '🔊' : '▶' }}</button>
          <span class="name">{{ v.name }}</span>
          <span :class="['where', v.localService ? 'local' : 'online']">{{ v.localService ? t.voicesLocal : t.voicesOnline }}</span>
          <span class="code">{{ v.lang }}</span>
          <button type="button" class="use" @click="choose(v, l)">{{ chosen[l] === v.name ? t.voicesUsed : t.voicesUse }}</button>
        </li>
      </ul>
    </section>
  </div>
</template>

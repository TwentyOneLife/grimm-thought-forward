<script setup lang="ts">
// "Read me" for the children's version, using the browser's own speech voices (no server, nothing is uploaded
// by this page; note that some browsers' online voices are provided by Microsoft or Google).
// One utterance per sentence: works around browsers that stop long utterances, and lets us highlight the sentence.
// Word highlighting uses the CSS Custom Highlight API when the voice reports word boundaries.
// The full-screen picture book shows one spread at a time, picture filling the screen, text overlaid.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { age } from './age'
import { useI18n } from './lib'
import { preferredVoice } from './voices'
import { LOCALE } from '../../../tools/config.mjs'

const { lang, t, link } = useI18n()
const supported = ref(false)
const voices = ref<SpeechSynthesisVoice[]>([])
const voiceName = ref('')
const playing = ref(false)
const started = ref(false)
const book = ref(false) // full-screen picture book open
const spreadIdx = ref(0)
const spreads = ref<{ n: string; img: string; alt: string; html: string; focus: string }[]>([])
const root = ref<HTMLElement | null>(null)
const overlay = ref<HTMLElement | null>(null)
const textBox = ref<HTMLElement | null>(null)

let sentences: HTMLElement[] = []
let idx = 0
let token = 0 // increases on every stop, so late "end" events of cancelled utterances are ignored

// Diagnostics: open a tale page with ?debug=voice to see which voice is used and every speech event (for phone tests).
const debug = ref(false)
const log = ref<string[]>([])
let t0 = 0
const note = (m: string) => { if (debug.value) log.value = [...log.value.slice(-40), `${((performance.now() - t0) / 1000).toFixed(1)}s ${m}`] }
// iPhone and iPad (every browser there uses WebKit): speech follows the silent switch, words light up but stay silent.
const ios = ref(false)
let fallback = false // set when the chosen voice failed once, then the browser default voice is used

const fmt = (s: string, n: number, m?: number) => s.replace('{n}', String(n)).replace('{m}', String(m ?? ''))

function loadVoices() {
  const all = window.speechSynthesis.getVoices()
  const mine = all.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang.value))
  // Prefer natural sounding voices, then the exact locale.
  const score = (v: SpeechSynthesisVoice) => (/natural|neural|online|premium|enhanced/i.test(v.name) ? 4 : 0)
    + (/google/i.test(v.name) ? 2 : 0) + (v.lang.replace('_', '-') === LOCALE[lang.value] ? 1 : 0)
  voices.value = mine.sort((a, b) => score(b) - score(a))
  note(`voices: ${all.length} total, ${mine.length} for ${lang.value}`)
  // The voice chosen on the voices page wins, then the best scored one.
  const pref = preferredVoice(lang.value)
  if (pref && voices.value.find((v) => v.name === pref) && !voiceName.value) voiceName.value = pref
  if (!voices.value.find((v) => v.name === voiceName.value)) voiceName.value = voices.value[0]?.name ?? ''
}

onMounted(() => {
  supported.value = 'speechSynthesis' in window
  debug.value = new URLSearchParams(location.search).get('debug') === 'voice'
  ios.value = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  t0 = performance.now()
  note(`${navigator.userAgent}`)
  if (!supported.value) { note('no speechSynthesis'); return }
  loadVoices()
  window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
  spreads.value = [...document.querySelectorAll<HTMLElement>('.sg-kids .sg-spread')].map((el) => {
    const img = el.querySelector('img')
    const text = [...el.querySelectorAll('p')].filter((p) => p.querySelector('.sg-s')).map((p) => p.outerHTML).join('')
    return { n: el.dataset.n || '', img: img?.getAttribute('src') || '', alt: img?.getAttribute('alt') || '', html: text, focus: el.dataset.focus || '50% 65%' }
  })
  // ?book=1 (or ?book=5 for spread 5) opens the picture book directly, for QR codes in the printed book.
  const b = Number(new URLSearchParams(location.search).get('book'))
  if (b > 0 && spreads.value.length) openBook(Math.min(b, spreads.value.length) - 1)
})
onBeforeUnmount(() => { stop(); if (supported.value) window.speechSynthesis.removeEventListener('voiceschanged', loadVoices) })
watch(lang, () => { stop(); loadVoices() })

const clearMarks = () => {
  document.querySelectorAll('.sg-s.reading').forEach((e) => e.classList.remove('reading'))
  if ('highlights' in CSS) (CSS as any).highlights.delete('sg-word')
}

// Highlight one word inside a sentence element, by character offset into its text.
function markWord(el: HTMLElement, start: number, len?: number) {
  if (!('highlights' in CSS)) return
  const text = el.textContent || ''
  const end = len ? start + len : start + (text.slice(start).match(/^[\p{L}\p{N}’'-]+/u)?.[0].length || 1)
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let pos = 0, n: Node | null, setStart = false
  while ((n = walker.nextNode())) {
    const l = n.textContent!.length
    if (!setStart && start < pos + l) { range.setStart(n, start - pos); setStart = true }
    if (setStart && end <= pos + l) { range.setEnd(n, end - pos); break }
    pos += l
  }
  if (setStart) (CSS as any).highlights.set('sg-word', new (window as any).Highlight(range))
}

function speakAt(i: number) {
  const my = token
  if (i >= sentences.length) { onSpreadDone(); return }
  idx = i
  const el = sentences[i]
  clearMarks()
  el.classList.add('reading')
  el.scrollIntoView({ block: book.value ? 'nearest' : 'center', behavior: 'smooth' })
  const u = new SpeechSynthesisUtterance((el.textContent || '').replace(/\s+/g, ' ').trim())
  u.lang = LOCALE[lang.value]
  const v = fallback ? undefined : voices.value.find((x) => x.name === voiceName.value)
  if (v) u.voice = v
  let words = 0
  u.onstart = () => note(`start #${i} voice=${v ? `${v.name} (${v.lang}, ${v.localService ? 'local' : 'online'})` : 'browser default'}`)
  u.rate = age.value === 'klein' ? 0.85 : 0.95
  u.onboundary = (e: SpeechSynthesisEvent) => { if (!words++) note(`first ${e.name} boundary`); if (my === token && e.name === 'word') markWord(el, e.charIndex, (e as any).charLength) }
  u.onend = () => { note(`end #${i}, ${words} boundaries`); if (my === token) setTimeout(() => my === token && speakAt(i + 1), 250) }
  u.onerror = (e: SpeechSynthesisErrorEvent) => {
    note(`error #${i}: ${e.error}`)
    if (my !== token || e.error === 'interrupted' || e.error === 'canceled') return
    // The chosen voice failed (some phones list voices they cannot play): try once more with the browser default.
    if (v && !fallback) { fallback = true; window.speechSynthesis.cancel(); setTimeout(() => my === token && speakAt(i), 100); return }
    playing.value = false
  }
  window.speechSynthesis.speak(u)
  note(`speak #${i}: speaking=${window.speechSynthesis.speaking} pending=${window.speechSynthesis.pending} paused=${window.speechSynthesis.paused}`)
}

// In the picture book, reading stops at the end of a spread and turns the page; on the page it reads to the end.
function onSpreadDone() {
  const my = token
  if (book.value && spreadIdx.value < spreads.value.length - 1) {
    setTimeout(() => { if (my === token) { spreadIdx.value++; nextTick(() => startHere(0)) } }, 900)
  } else { playing.value = false; started.value = false; clearMarks() }
}

function collect() {
  sentences = book.value && textBox.value
    ? [...textBox.value.querySelectorAll<HTMLElement>('.sg-s')]
    : [...document.querySelectorAll<HTMLElement>('.sg-kids .sg-spread .sg-s')]
}
function startHere(i: number) {
  // On the page, open the children's version first so the highlighted sentence is visible.
  if (!book.value) { const d = document.querySelector<HTMLDetailsElement>('details.sg-kids'); if (d) d.open = true }
  collect(); playing.value = true; started.value = true; window.speechSynthesis.cancel(); speakAt(i) }
function stop() {
  token++
  if (supported.value) window.speechSynthesis.cancel()
  playing.value = false
  clearMarks()
}
function toggle() {
  if (playing.value) { stop(); started.value = true; return } // pause = stop, resume restarts the sentence
  startHere(started.value ? idx : 0)
}
function restart() { stop(); started.value = false; fallback = false }

// ---------- full-screen picture book ----------
async function openBook(start = 0) {
  stop(); started.value = false
  book.value = true
  spreadIdx.value = start
  await nextTick()
  try { await overlay.value?.requestFullscreen?.() } catch {}
  overlay.value?.focus()
}
function closeBook() {
  stop(); started.value = false
  book.value = false
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
}
function go(d: number) {
  const n = spreadIdx.value + d
  if (n < 0 || n >= spreads.value.length) return
  const wasPlaying = playing.value
  stop(); started.value = false
  spreadIdx.value = n
  if (wasPlaying) nextTick(() => startHere(0))
}
function key(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') go(1)
  else if (e.key === 'ArrowLeft') go(-1)
  else if (e.key === ' ') { e.preventDefault(); toggle() }
  else if (e.key === 'Escape') closeBook()
}
const onFs = () => { if (!document.fullscreenElement && book.value) closeBook() }
onMounted(() => document.addEventListener('fullscreenchange', onFs))
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', onFs))
const current = computed(() => spreads.value[spreadIdx.value])
</script>

<template>
  <div ref="root" class="sg-reader">
    <template v-if="supported">
      <button type="button" class="sg-read-btn" :class="{ on: playing }" @click="toggle">
        <span aria-hidden="true">{{ playing ? '⏸' : '▶' }}</span>
        {{ playing ? t.readPause : started ? t.readContinue : t.readMe }}
      </button>
      <button v-if="started && !playing" type="button" class="sg-read-small" @click="restart">{{ t.readStop }}</button>
    </template>
    <button v-if="spreads.length || !supported" type="button" class="sg-read-btn alt" @click="openBook()">
      <span aria-hidden="true">⛶</span> {{ t.readingMode }}
    </button>
    <label v-if="supported && voices.length > 1" class="sg-voice">{{ t.readerVoice }}
      <select v-model="voiceName" @change="restart"><option v-for="v in voices" :key="v.name" :value="v.name">{{ v.name }}{{ v.localService ? '' : ' (online)' }}</option></select>
    </label>
    <a v-if="supported" class="sg-read-small" :href="link('/voices')">{{ t.voicesLink }}</a>
    <p v-if="supported && !voices.length" class="sg-reader-note">{{ t.readerNoVoice }}</p>
    <p v-if="supported && ios && started" class="sg-reader-note">{{ t.readerNoSoundIos }}</p>
    <pre v-if="debug" class="sg-reader-log">{{ log.join('\n') }}</pre>

    <Teleport to="body">
      <div v-if="book && current" ref="overlay" class="sg-book" tabindex="-1" role="dialog" aria-modal="true" :aria-label="t.readingMode" @keydown="key">
        <div class="sg-book-stage">
          <img :key="current.n" :src="current.img" :alt="current.alt" :style="{ transformOrigin: current.focus }" class="sg-book-img" />
        </div>
        <!-- The text goes to the side away from the focus point, so it never covers the characters. -->
        <div ref="textBox" :key="'t' + current.n" :class="['sg-book-text', parseFloat(current.focus) < 50 ? 'right' : 'left']" v-html="current.html" />
        <div class="sg-book-bar">
          <button type="button" :disabled="spreadIdx === 0" :aria-label="t.readerPrev" @click="go(-1)">◀</button>
          <button v-if="supported && voices.length" type="button" class="play" @click="toggle">{{ playing ? '⏸ ' + t.readPause : '▶ ' + t.readMe }}</button>
          <span v-if="ios && playing" class="count">{{ t.readerNoSoundIos }}</span>
          <span class="count">{{ fmt(t.readerSpread, spreadIdx + 1, spreads.length) }}</span>
          <button type="button" :disabled="spreadIdx === spreads.length - 1" :aria-label="t.readerNext" @click="go(1)">▶</button>
          <button type="button" class="close" :aria-label="t.readerClose" @click="closeBook">✕</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

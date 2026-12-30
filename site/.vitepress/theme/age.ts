// "Who is reading?" One age band for the whole site, stored in this browser only.
// Sections marked <details data-age-open="klein kind"> open for those bands and collapse for the others.
// The server renders a neutral state; the stored age is applied after hydration, so there is no mismatch.
import { ref } from 'vue'

export type Age = 'klein' | 'kind' | 'gross'
export const AGES: Age[] = ['klein', 'kind', 'gross']
export const DEFAULT_AGE: Age = 'kind'
const KEY = 'sg-age'

export const age = ref<Age>(DEFAULT_AGE)

export function initAge() {
  if (typeof window === 'undefined') return
  let chosen: string | null = null
  try { chosen = new URLSearchParams(location.search).get('age') } catch {}
  if (!chosen) { try { chosen = localStorage.getItem(KEY) } catch {} }
  if (chosen && (AGES as string[]).includes(chosen)) age.value = chosen as Age
  applyAge()
}

export function setAge(a: Age) {
  age.value = a
  try { localStorage.setItem(KEY, a) } catch {}
  applyAge()
}

export function applyAge() {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.age = age.value
  document.querySelectorAll<HTMLDetailsElement>('details[data-age-open]').forEach((d) => {
    d.open = (d.dataset.ageOpen || '').split(/\s+/).includes(age.value)
  })
}

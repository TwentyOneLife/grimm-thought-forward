// Shared helpers for components: current language, interface texts, links within the locale.
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import ui from '../data/ui.json'
import concepts from '../data/concepts.json'
import tales from '../data/tales.json'
import families from '../data/families.json'
import { LANGS, ROOT } from '../../../tools/config.mjs'

export type Lang = 'de' | 'en'
export const conceptById: Record<string, any> = Object.fromEntries(concepts.map((c: any) => [c.id, c]))
export const taleById: Record<string, any> = Object.fromEntries(tales.map((t: any) => [t.id, t]))
export { concepts, tales, families }

export function useI18n() {
  const { lang } = useData()
  const code = computed<Lang>(() => {
    const short = (lang.value || ROOT).slice(0, 2)
    return (LANGS.includes(short) ? short : ROOT) as Lang
  })
  const t = computed(() => (ui as any)[code.value])
  // Link inside the current locale, with the site base.
  const link = (path: string) => withBase((code.value === ROOT ? '' : `/${code.value}`) + path)
  return { lang: code, t, link }
}

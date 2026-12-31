import DefaultTheme from 'vitepress/theme'
import { withBase } from 'vitepress'
import type { Theme } from 'vitepress'
import { defineComponent, h, nextTick, onMounted } from 'vue'
import AgeSelector from './AgeSelector.vue'
import Concept from './Concept.vue'
import ConceptIndex from './ConceptIndex.vue'
import TaleIndex from './TaleIndex.vue'
import Matrix from './Matrix.vue'
import QuestionHub from './QuestionHub.vue'
import TaleQuestions from './TaleQuestions.vue'
import TextHistory from './TextHistory.vue'
import StoryReader from './StoryReader.vue'
import VoiceSampler from './VoiceSampler.vue'
import ThenNow from './ThenNow.vue'
import WorldTimeline from './WorldTimeline.vue'
import { applyAge, initAge, setAge } from './age'
import { LANGS, ROOT } from '../../../tools/config.mjs'
import './custom.css'
import './reader.css'

export default {
  extends: DefaultTheme,
  // Apply the stored age right after hydration (onMounted), never during server rendering.
  Layout: defineComponent({
    setup() {
      onMounted(() => initAge())
      return () => h(DefaultTheme.Layout, null, {
        'nav-bar-content-before': () => h(AgeSelector, { compact: true }),
      })
    },
  }),
  enhanceApp({ app, router, siteData }) {
    // Language switch: tale pages have translated slugs, so they bring their own map (route params "alt").
    // Every other page has the same path in every language. Kept in sync with pageIn() in config.mts.
    const routing = (_data: any, route: any, target: string) => {
      const lang = target === 'root' ? ROOT : target
      const alt = route.data.params?.alt
      if (alt?.[lang]) return alt[lang]
      let rest: string = route.data.relativePath
      for (const l of LANGS) if (l !== ROOT && rest.startsWith(`${l}/`)) rest = rest.slice(l.length + 1)
      rest = rest.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
      return `${lang === ROOT ? '' : `/${lang}`}/${rest}`
    }
    // Functions cannot travel in the serialised config, so attach it here, at the root and in every locale.
    const sd = siteData.value as any
    sd.themeConfig.i18nRouting = routing
    for (const loc of Object.values(sd.locales ?? {}) as any[]) if (loc.themeConfig) loc.themeConfig.i18nRouting = routing
    app.component('AgeSelector', AgeSelector)
    app.component('Concept', Concept)
    app.component('ConceptIndex', ConceptIndex)
    app.component('TaleIndex', TaleIndex)
    app.component('Matrix', Matrix)
    app.component('QuestionHub', QuestionHub)
    app.component('TaleQuestions', TaleQuestions)
    app.component('TextHistory', TextHistory)
    app.component('StoryReader', StoryReader)
    app.component('VoiceSampler', VoiceSampler)
    app.component('ThenNow', ThenNow)
    app.component('WorldTimeline', WorldTimeline)
    if (typeof window !== 'undefined') {
      // Apply the stored age after hydration and after every page change.
      // Language links (the switcher's <a hreflang>): point them at the translated page of a tale.
      // Jumping to an anchor inside closed sections (for example a reference entry): open them first.
      // A target hidden for the chosen age (search result, reference link, outline) switches the page to 12+ first.
      const openTarget = (hash = location.hash) => {
        const id = decodeURIComponent(hash.replace(/^#/, ''))
        const el = id ? document.getElementById(id) : null
        if (!el) return
        const fit = el.closest('[data-fit]')?.getAttribute('data-fit')
        if (fit && !fit.split(/\s+/).includes(document.documentElement.dataset.age || '')) setAge('gross')
        for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true
        requestAnimationFrame(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      }
      window.addEventListener('hashchange', () => openTarget())
      document.addEventListener('click', (e) => {
        const a = (e.target as Element)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null
        if (!a) return
        // "Show everything (12+)": switch the age, then go to the part for older readers
        const set = a.getAttribute('data-set-age')
        if (set === 'klein' || set === 'kind' || set === 'gross') setAge(set)
        setTimeout(() => openTarget(a.getAttribute('href') || ''), 0)
      })
      // Printing: open every section that is visible for the chosen age, close them again afterwards
      let opened: HTMLDetailsElement[] = []
      window.addEventListener('beforeprint', () => {
        opened = [...document.querySelectorAll<HTMLDetailsElement>('.sg-tale details:not([open]), .sg-world details:not([open])')]
        opened.forEach((d) => { d.open = true })
      })
      window.addEventListener('afterprint', () => { opened.forEach((d) => { d.open = false }); opened = [] })
      const fixLangLinks = () => {
        const route = router.route as any
        document.querySelectorAll<HTMLAnchorElement>('a[hreflang]').forEach((a) => {
          const lang = (a.getAttribute('hreflang') || '').slice(0, 2)
          if (!LANGS.includes(lang)) return
          a.href = withBase(routing(null, route, lang === ROOT ? 'root' : lang))
        })
      }
      const later = () => nextTick(() => requestAnimationFrame(() => { applyAge(); fixLangLinks(); openTarget() }))
      router.onAfterRouteChange = later
      // The first page load does not fire onAfterRouteChange.
      if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true })
      // Menus render their links lazily (mobile screen), so fix links again when the menu opens.
      document.addEventListener('pointerover', (e) => { if ((e.target as Element)?.closest?.('.VPNavBarTranslations, .VPNavScreenTranslations, .VPNavBarExtra')) fixLangLinks() }, { passive: true })
      document.addEventListener('click', (e) => { if ((e.target as Element)?.closest?.('.VPNavScreenTranslations, .VPNavBarExtra, .VPNavBarHamburger')) nextTick(fixLangLinks) }, true)
    }
  },
} satisfies Theme

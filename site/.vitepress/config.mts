import { defineConfig, type DefaultTheme } from 'vitepress'
import { LANGS, LOCALE, LABEL, ROOT, BASE, SITE, REPO_URL } from '../../tools/config.mjs'
import families from './data/families.json' with { type: 'json' }
import concepts from './data/concepts.json' with { type: 'json' }
import tales from './data/tales.json' with { type: 'json' }
import ui from './data/ui.json' with { type: 'json' }
import { conceptPaths, pagePaths, talePaths } from './lib/render.mjs'

// Local search reads each page's source file. Tale, concept and shared pages are generated ([slug].md + paths), so
// their file is empty for the search; hand it the generated Markdown instead (search option _render below).
const generated = new Map<string, string>()
for (const lang of LANGS) {
  const p = lang === ROOT ? '' : `${lang}/`
  for (const r of talePaths(lang)) generated.set(`${p}tales/${r.params.slug}.md`.normalize('NFC'), r.content)
  for (const r of conceptPaths(lang)) generated.set(`${p}concepts/${r.params.slug}.md`.normalize('NFC'), r.content)
  for (const r of pagePaths(lang)) generated.set(`${p}${r.params.page}.md`.normalize('NFC'), r.content)
}

export { BASE, SITE } // public address from tools/config.mjs, for canonical, hreflang, Open Graph and sitemap

// Path of the same page in another language. Tale pages bring their own map (params.alt), because the slugs are translated.
export function pageIn(relativePath: string, lang: string): string {
  let rest = relativePath
  for (const l of LANGS) if (l !== ROOT && rest.startsWith(`${l}/`)) rest = rest.slice(l.length + 1)
  rest = rest.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
  return `${lang === ROOT ? '' : `/${lang}`}/${rest}`
}
const absolute = (path: string) => SITE + encodeURI(path.replace(/^\//, ''))
const jsonLd = (o: object) => JSON.stringify(o).replace(/</g, '\\u003c')

const prefix = (lang: string) => (lang === ROOT ? '' : `/${lang}`)
// Strong tales in book order (data/farben.yaml), so sidebar and previous/next links follow the series
const strong = tales.filter((t) => t.strong).sort((a: any, b: any) => (a.order ?? 99) - (b.order ?? 99))

function themeFor(lang: string): DefaultTheme.Config {
  const t = (ui as any)[lang]
  const p = prefix(lang)
  return {
    nav: [
      { text: t.navTales, link: `${p}/tales/` },
      { text: t.navConcepts, link: `${p}/concepts/` },
      { text: t.navQuestions, link: `${p}/questions` },
      { text: t.navMatrix, link: `${p}/matrix` },
      { text: t.navMethod, link: `${p}/method` },
    ],
    sidebar: {
      [`${p}/concepts/`]: families.map((f: any) => ({
        text: `${f.id}: ${f[lang].name}`,
        collapsed: true,
        items: concepts.filter((c: any) => c.family === f.id).map((c: any) => ({ text: `${c.id} ${c[lang].name}`, link: `${p}/concepts/${c.slug}` })),
      })),
      [`${p}/tales/`]: [
        { text: t.strongTales, items: strong.map((s: any) => ({ text: s[lang].title, link: `${p}/tales/${s[lang].slug}` })) },
      ],
    },
    outline: { level: [2, 3], label: t.outline },
    docFooter: { prev: t.prev, next: t.next },
    returnToTopLabel: t.backToTop,
    sidebarMenuLabel: t.menu,
    darkModeSwitchLabel: t.appearance,
    lightModeSwitchTitle: t.lightMode,
    darkModeSwitchTitle: t.darkMode,
    langMenuLabel: t.langMenu,
    notFound: { title: t.notFoundTitle, quote: t.notFoundQuote, linkText: t.notFoundHome, linkLabel: t.notFoundHome },
    footer: { message: t.footer },
  }
}

const searchLocales = Object.fromEntries(LANGS.map((lang) => {
  const t = (ui as any)[lang]
  return [lang === ROOT ? 'root' : lang, {
    translations: {
      button: { buttonText: t.searchButton, buttonAriaLabel: t.searchButton },
      modal: {
        noResultsText: t.searchNoResults,
        resetButtonTitle: t.searchReset,
        backButtonTitle: t.searchClose,
        footer: { selectText: t.searchSelect, navigateText: t.searchNavigate, closeText: t.searchClose },
      },
    },
  }]
}))

export default defineConfig({
  base: BASE,
  cleanUrls: true,
  lastUpdated: false, // no git metadata in pages
  srcExclude: ['**/README.md'],
  head: [
    ['meta', { name: 'robots', content: 'index,follow' }],
    // Favicon: the author's monogram in Bitcoin orange (tools/art/build-favicon.mjs)
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${BASE}favicon.svg` }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: `${BASE}favicon-32.png` }],
    ['link', { rel: 'apple-touch-icon', href: `${BASE}apple-touch-icon.png` }],
    // Apply the chosen reader age before the first paint, so adult sections never flash for children (see theme/age.ts).
    ['script', {}, "try{var a=new URLSearchParams(location.search).get('age')||localStorage.getItem('sg-age');document.documentElement.dataset.age=/^(klein|kind|gross)$/.test(a)?a:'kind'}catch(e){document.documentElement.dataset.age='kind'}"],
  ],
  locales: Object.fromEntries(LANGS.map((lang) => [
    lang === ROOT ? 'root' : lang,
    {
      label: LABEL[lang],
      lang: LOCALE[lang],
      link: lang === ROOT ? '/' : `/${lang}/`,
      title: (ui as any)[lang].siteTitle,
      description: (ui as any)[lang].siteDescription,
      themeConfig: themeFor(lang),
    },
  ])),
  sitemap: {
    hostname: SITE,
    // Tale pages have translated slugs, so VitePress cannot pair them; add their language alternates here.
    transformItems(items) {
      const byPath = new Map<string, Record<string, string>>()
      for (const s of strong as any[]) {
        const alt = Object.fromEntries(LANGS.map((l) => [l, `${prefix(l)}/tales/${s[l].slug}`.replace(/^\//, '')]))
        for (const l of LANGS) byPath.set(alt[l], alt)
      }
      return items.map((it) => {
        const a = byPath.get(decodeURI(it.url))
        return a ? { ...it, links: LANGS.map((l) => ({ lang: LOCALE[l], url: SITE + encodeURI(a[l]) })) } : it
      })
    },
  },
  // Generated pages (tales, concepts) carry their title and description as route params.
  transformPageData(pageData) {
    const p = (pageData.params ?? {}) as any
    if (p.title) pageData.title = p.title
    if (p.description) pageData.description = p.description
  },
  // Search engine and social metadata for every page.
  transformHead({ pageData }) {
    const rel = pageData.relativePath
    if (!rel || rel === '404.md') return []
    const p = (pageData.params ?? {}) as any
    const lang = LANGS.find((l) => l !== ROOT && rel.startsWith(`${l}/`)) ?? ROOT
    const t = (ui as any)[lang]
    const alt: Record<string, string> = p.alt ?? Object.fromEntries(LANGS.map((l) => [l, pageIn(rel, l)]))
    const url = absolute(alt[lang])
    const title = pageData.title || t.siteTitle
    const description = pageData.description || t.siteDescription
    const image = absolute(p.image ?? '/bilder/vorschau-start.png')
    const head: any[] = [
      ['link', { rel: 'canonical', href: url }],
      ...LANGS.map((l) => ['link', { rel: 'alternate', hreflang: l, href: absolute(alt[l]) }]),
      ['link', { rel: 'alternate', hreflang: 'x-default', href: absolute(alt[ROOT]) }],
      ['meta', { property: 'og:type', content: p.kind === 'tale' ? 'article' : 'website' }],
      ['meta', { property: 'og:site_name', content: t.siteTitle }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:image', content: image }],
      ['meta', { property: 'og:image:type', content: 'image/png' }],
      ['meta', { property: 'og:image:width', content: '1200' }],
      ['meta', { property: 'og:image:height', content: '630' }],
      ['meta', { property: 'og:image:alt', content: title }],
      ['meta', { name: 'twitter:image', content: image }],
      ['meta', { property: 'og:locale', content: LOCALE[lang].replace('-', '_') }],
      ...LANGS.filter((l) => l !== lang).map((l) => ['meta', { property: 'og:locale:alternate', content: LOCALE[l].replace('-', '_') }]),
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ]
    if (p.kind === 'tale') {
      head.push(['script', { type: 'application/ld+json' }, jsonLd({
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name: title,
        headline: title,
        description,
        url,
        image,
        inLanguage: LOCALE[lang],
        genre: t.schemaGenre,
        audience: { '@type': 'PeopleAudience', suggestedMinAge: 3 },
        publisher: { '@type': 'Organization', name: 'TwentyOneLife' },
        ...(p.band ? { isPartOf: { '@type': 'CreativeWorkSeries', name: t.siteTitle }, position: p.band } : {}),
        isBasedOn: {
          '@type': 'Book',
          name: 'Kinder- und Hausmärchen',
          author: [{ '@type': 'Person', name: 'Jacob Grimm' }, { '@type': 'Person', name: 'Wilhelm Grimm' }],
          bookEdition: '7',
          datePublished: '1857',
          identifier: `KHM ${p.khm}`,
        },
      })])
    }
    return head
  },
  themeConfig: {
    search: {
      provider: 'local',
      options: {
        locales: searchLocales,
        async _render(src: string, env: any, md: any) {
          const content = src.trim() || generated.get(String(env.relativePath).normalize('NFC')) || ''
          if (!content) return ''
          const html = await md.renderAsync(content, env)
          return env.frontmatter?.search === false ? '' : html
        },
      },
    },
    socialLinks: [{ icon: 'github', link: REPO_URL }],
  },
})

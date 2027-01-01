// Generates the Markdown for tale, concept and shared pages, per language, from the built data.
// Used by the [slug].paths.mjs / [page].paths.mjs files of every locale, so all languages share one layout.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'

import { LANGS, ROOT } from '../../../tools/config.mjs'
const pre = (lang) => (lang === ROOT ? '' : `/${lang}`)
const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..', '..')
const data = (f) => JSON.parse(readFileSync(join(here, '..', 'data', f), 'utf8'))
const tales = data('tales.json')
const concepts = data('concepts.json')
const families = data('families.json')
const questions = data('questions.json')
const books = data('books.json')
const ui = data('ui.json')
const continuum = data('continuum.json')
const taleById = Object.fromEntries(tales.map((t) => [t.id, t]))
const read = (...p) => readFileSync(join(root, ...p), 'utf8').replace(/\r\n/g, '\n').trim()

// Text file names per language inside tales/<id>/text/<lang>/
const FILES = {
  de: { children: 'kinderfassung.md', guide: 'vorlesehilfe.md', original: 'original-1857.md', interpretation: 'deutung-erwachsene.md', parents: 'fuer-eltern.md', world: 'zeitgeschichte.md' },
  en: { children: 'children.md', guide: 'reading-guide.md', original: 'original-1884.md', interpretation: 'interpretation.md', parents: 'for-parents.md', world: 'history.md' },
}
const ESC = (s) => String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;')
const ATTR = (s) => ESC(s).replace(/"/g, '&quot;')
const fmt = (s) => ESC(s).replace(/\*([^*]+)\*/g, '<em>$1</em>')
const chips = (ids) => `<p class="sg-chiprow">${ids.map((id) => `<Concept id="${id}" />`).join(' ')}</p>`
const dedupe = (s) => { const h = s.length / 2; return s.length % 2 === 0 && s.slice(0, h) === s.slice(h) ? s.slice(0, h) : s }
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const host = (u) => new URL(u).hostname.replace(/^www\./, '')

// Ages: klein 3 to 6, kind 7 to 11, gross 12 and adults. An element with data-fit="..." is only shown for those ages
// (reader.css hides the rest); 12+ sees everything. data-age-open: ages for which a <details> starts open.
const AGE_FIT = { all: 'klein kind gross', older: 'kind gross', adults: 'gross' }

function credit(tale, file, lang) {
  const list = JSON.parse(readFileSync(join(root, 'site', 'public', 'bilder', tale.slug, 'original', 'credits.json'), 'utf8'))
  const c = list.find((x) => x.file === file)
  if (!c) return ''
  const t = ui[lang]
  const artist = /liebig/i.test(file) ? (lang === 'de' ? 'Liebig-Sammelbild, Künstler unbekannt' : 'Liebig trade card, artist unknown')
    : /rackham/i.test(file) ? 'Arthur Rackham' : dedupe(c.artist)
  const year = (c.date.match(/\d{4}/) || [''])[0] || (/rackham/i.test(file) ? '1920' : '')
  return `${artist}${year ? `, ${year}` : ''}, ${t.publicDomain}, [Wikimedia Commons](${c.commons})`
}

// ---------- References: [3] or [3, 7] (tale) and [W3] (shared world page) become links with a tooltip ----------
function citations(refs, lang, { anchor = 'ref', label = (nr) => nr } = {}) {
  const t = ui[lang]
  const byNr = Object.fromEntries(refs.map((r) => [String(r.nr), r]))
  const list = refs.length ? `<p>${ESC(t.referencesNote.replace('{date}', refs[0].abgerufen))}</p>\n<ol class="sg-refs">${refs.map((r) => `<li id="${anchor}-${r.nr}"><span class="sg-ref-nr">[${ESC(label(String(r.nr)))}]</span> <em>${ESC(r.autor)}</em>: <a href="${ATTR(r.url)}" target="_blank" rel="noopener"><em>${ESC(r.titel)}</em></a> <span class="sg-ref-host">${ESC(host(r.url))}</span><br><span class="sg-ref-note">${ESC(lang === 'de' ? r.belegt : r.supports || r.belegt)}</span></li>`).join('')}</ol>` : ''
  const cite = (text) => text.replace(/\[(W?\d+(?:\s*,\s*W?\d+)*)\](?!\()/g, (m, nums) => nums.split(/\s*,\s*/).map((n) => {
    const r = byNr[n]
    return r ? `<a class="sg-ref" href="#${anchor}-${n}" data-tip="${ATTR(`${r.autor}: ${r.titel} (${host(r.url)})`)}" aria-label="${ATTR(`${t.taleReferences} ${label(n)}: ${r.autor}, ${r.titel}`)}">[${ESC(label(n))}]</a>` : `[${n}]`
  }).join(''))
  return { list, cite }
}
const WORLD_REFS = existsSync(join(root, 'data', 'welt', 'references.yaml')) ? YAML.parse(read('data', 'welt', 'references.yaml')) || [] : []
const worldText = (lang) => (existsSync(join(root, 'data', 'welt', `${lang}.md`)) ? read('data', 'welt', `${lang}.md`) : '')
// The shared text starts with one summary paragraph (shown on every tale page), then ### sections.
const worldSummary = (lang) => worldText(lang).split(/\n\n+/)[0] || ''

// ---------- Search metadata (read by transformPageData and transformHead in config.mts) ----------
// A description of at most about 160 characters, cut at a sentence or word end.
export function short(text, n = 160) {
  const s = String(text).replace(/\*/g, '').replace(/\s+/g, ' ').trim()
  if (s.length <= n) return s
  const cut = s.slice(0, n)
  const dot = cut.lastIndexOf('. ')
  return dot > 80 ? cut.slice(0, dot + 1) : cut.slice(0, cut.lastIndexOf(' ')) + ' …'
}
// Preview image for social links: PNG per tale and language (tools/art/build-previews.mjs), else the site default.
const previewFile = (tale, lang) => `/bilder/${tale.slug}/vorschau-${lang}.png`
const hasPreview = (tale, lang) => existsSync(join(root, 'site', 'public', previewFile(tale, lang)))
// The WebP version of a picture where tools/art/build-web-bilder.mjs made one (much smaller and faster than PNG or SVG)
const webFile = (file) => { const w = file.replace(/\.(png|svg)$/, '.webp'); return existsSync(join(root, 'site', 'public', w)) ? w : file }
const preview = (tale, lang) => (hasPreview(tale, lang) ? previewFile(tale, lang) : '/bilder/vorschau-start.png')
function seo(tale, lang) {
  return {
    kind: 'tale',
    title: tale[lang].title,
    description: short(tale[lang].intro || tale[lang].lesson),
    image: preview(tale, lang),
    band: tale.band ?? null,
    khm: tale.num,
    color: tale.color ?? null,
    // Same tale in every language, for the language switch and hreflang links.
    alt: Object.fromEntries(LANGS.map((l) => [l, `${pre(l)}/tales/${tale[l].slug}`])),
  }
}

// ---------- Questions, rendered as HTML so the site search indexes them (the hub page filters them in Vue) ----------
function questionsHtml(tale, lang) {
  const t = ui[lang]
  const qs = ['klein', 'kind', 'gross'].flatMap((a) => questions.filter((q) => q.tale === tale.id && q.age === a))
  return qs.map((q) => {
    const Q = q[lang]
    const talk = Q.talk ? `<p class="sg-q-sub">${ESC(t.qTalk)}</p><dl class="sg-q-talk">${Q.talk.map((l, i) => `<dt class="${i % 2 ? 'child' : 'adult'}">${ESC(i % 2 ? t.qTalkChild : t.qTalkAdult)}</dt><dd>${fmt(l)}</dd>`).join('')}</dl>` : ''
    return `<article id="${q.id}" class="sg-q age-${q.age}" data-fit="${q.age}"><header class="sg-q-head"><span class="sg-q-age">${ESC(t[`age${cap(q.age)}`])}</span><span class="sg-q-concepts">${q.concepts.map((c) => `<Concept id="${c}" label="id" />`).join(' ')}</span></header><p class="sg-q-text">${fmt(Q.question)}</p><details class="sg-q-answer"><summary>${ESC(t.ourInterpretation)}</summary><p>${fmt(Q.answer)}</p>${Q.learn ? `<p class="sg-q-sub">${ESC(t.qLearn)}</p><p>${fmt(Q.learn)}</p>` : ''}${talk}${Q.next ? `<p class="sg-q-next"><strong>${ESC(t.qNext)}:</strong> ${fmt(Q.next)}</p>` : ''}</details></article>`
  }).join('\n')
}

// ---------- Tale pages ----------
export function talePaths(lang) {
  return tales.filter((t) => t.strong).map((t) => ({ params: { slug: t[lang].slug, ...seo(t, lang) }, content: renderTale(t, lang) }))
}

function renderTale(tale, lang) {
  const P = pre(lang)
  const t = ui[lang]
  const L = tale[lang]
  const book = books[tale.key]
  const khm = `<abbr title="${ATTR(t.khmNote)}">KHM ${tale.num}</abbr>`
  const series = tale.band ? `${t.seriesNo.replace('{n}', tale.band)} · ` : ''
  // The whole page sits in one wrapper that carries the tale colour (data/farben.yaml) for accents.
  const open = `<div class="sg-tale-body" style="--tale: ${tale.color || 'var(--vp-c-brand-3)'}">`
  const head = [
    open,
    `# ${L.title}`,
    book ? `<p class="sg-sub">${ESC(book[lang].subtitle)}</p>` : '',
    `<p class="sg-meta">${series}${khm} · ${t.rating}: ${t.ratingLabels[tale.rating]}${tale.ageNote ? ` · ${t.ageNote}` : ''}</p>`,
    // Main picture (the same spread as on the tale tile), as the 1200 x 630 preview so it loads fast on phones
    hasPreview(tale, lang) ? `<div class="sg-hero">\n\n![${ATTR(L.title)}](${webFile(previewFile(tale, lang))}){width=1200 height=630 fetchpriority=high}\n\n</div>` : '',
    chips(tale.concepts),
    // On phones the header has no room for "Who is reading?", so the page shows it here (reader.css)
    '<div class="sg-age-mobile"><AgeSelector compact /></div>',
  ]
  const qBlock = (body) => `<div class="sg-tale-questions">\n${body}\n</div>\n\n[${t.allQuestions} →](${P}/questions?tale=${tale.id})`
  if (!book) {
    return [...head,
      `## ${t.taleIntro}`, L.intro,
      `## ${t.taleLesson}`, `<p class="sg-lesson">${ESC(L.lesson)}</p>`,
      `## ${t.questionsFor}`, qBlock(questionsHtml(tale, lang)),
      `## ${t.taleChapter}`, L.chapter.replace(/\b([MVCSPE]\d{1,2})\b/g, (m) => `<Concept id="${m}" />`),
      `::: info ${t.taleInProgress}`, `${t.taleInProgressText}: [${taleById.KHM15[lang].title}](${P}/tales/${taleById.KHM15[lang].slug}).`, ':::',
      '</div>',
    ].filter(Boolean).join('\n\n') + '\n'
  }

  const dir = ['tales', book.folder, 'text']
  const f = FILES[lang]
  const has = (file) => existsSync(join(root, ...dir, lang, file))
  const kids = storyHtml(read(...dir, lang, f.children), tale, t, book.fokus ?? {}, lang)
  // Original version: historical pictures after the paragraph that contains the anchor text.
  const out = []
  for (const p of read(...dir, lang, f.original).split(/\n\n+/)) {
    out.push(p)
    for (const b of book.originalbilder ?? []) {
      if (p.includes(b.after[lang])) out.push(`![${credit(tale, b.file, lang).replace(/\[|\]\([^)]*\)/g, '')}](/bilder/${tale.slug}/original/${b.file}){.sg-hist}\n<p class="sg-caption">${credit(tale, b.file, lang).replace(/\[([^\]]+)\]\(([^)]+)\)/, '<a href="$2">$1</a>')}</p>`)
    }
  }
  // One collapsible section, the heading inside the summary so a closed section still shows its title. The anchor link
  // in the heading is what the site search splits pages at, so every section is its own search result.
  // level 2: on top of the page (about); level 3: inside one of the two groups below, so the outline shows it indented
  // under its group, and the text's own ### headings move one level deeper (their ids stay the same).
  const section = ({ title, id, fit = 'all', open = '', note = '', body, cls = '', level = 3 }) => [
    `<details class="sg-sec ${cls}" data-fit="${AGE_FIT[fit]}" data-age-open="${open}">`,
    `<summary><h${level} id="${id}" tabindex="-1">${ESC(title)} <a class="header-anchor" href="#${id}" aria-label="${ATTR(title)}">&#8203;</a></h${level}>${note ? `<span class="sg-sec-note">${ESC(note)}</span>` : ''}</summary>`,
    '', level > 2 ? body.replace(/^(#{3,5}) /gm, '#$1 ') : body, '', '</details>',
  ].join('\n')
  // Group heading ("For the children", "For adults"): a real h2 (outline, search, anchor link) with a note line under it
  const groupHead = (id, title, note) => `<h2 id="${id}" class="sg-group-title" tabindex="-1">${ESC(title)} <a class="header-anchor" href="#${id}" aria-label="${ATTR(title)}">&#8203;</a></h2>\n<p class="sg-sec-note">${ESC(note)}</p>`
  const ids = lang === 'de'
    ? { about: 'über-diese-seite', kids: 'kinderfassung', guide: 'erklärt', q: 'fragen', kidsGroup: 'für-die-kinder', grown: 'für-erwachsene', concepts: 'begriffe', parents: 'für-eltern', world: 'zeitgeschichte', refs: 'referenzen', orig: 'original', hist: 'textgeschichte', interp: 'deutung', src: 'quellen' }
    : { about: 'about-this-page', kids: 'children', guide: 'explained', q: 'questions', kidsGroup: 'for-the-children', grown: 'for-adults', concepts: 'concepts', parents: 'for-parents', world: 'world', refs: 'references', orig: 'original', hist: 'history', interp: 'interpretation', src: 'sources' }
  // Legend for the coloured left edge of the question cards (custom.css .sg-q.age-*), all three ages
  const qLegend = `<p class="sg-q-legend">${ESC(t.qLegend)} ${['klein', 'kind', 'gross'].map((a) => `<span class="sg-q-key age-${a}"><span class="sw"></span>${ESC(t[`age${cap(a)}`])}</span>`).join(' ')}</p>`
  const howTo = ['klein', 'kind', 'gross'].map((a) => `<div class="sg-howto-age" data-for="${a}">\n\n${t[`howTo${cap(a)}`]}\n\n</div>`).join('\n')
  // References of the tale-specific history (tales/<id>/references.yaml)
  const refsFile = join(root, 'tales', book.folder, 'references.yaml')
  const refs = existsSync(refsFile) ? YAML.parse(readFileSync(refsFile, 'utf8')) || [] : []
  const { list: refList, cite } = citations(refs, lang)
  // Colouring page as a printable PDF (tools/art/build-malbild-download.mjs)
  const malbild = `/bilder/${tale.slug}/colouring-page-${lang}.pdf`
  const download = existsSync(join(root, 'site', 'public', malbild)) ? `<div class="sg-download" data-fit="${AGE_FIT.all}">\n\n[${t.colouringDownload}](${malbild}){target="_blank" download=""}\n\n<span>${ESC(t.colouringNote)}</span>\n\n</div>` : ''
  // The tale in its time: the shared summary and a link to the full page, then what belongs to this tale only
  const worldBody = [worldSummary(lang), `[${t.worldMore} →](${P}/world) · [${t.thenNowTitle}: ${t.thenNowLinkText} →](${P}/world#${lang === 'de' ? 'damals-und-heute' : 'then-and-now'})`, has(f.world) ? cite(read(...dir, lang, f.world)) : ''].filter(Boolean).join('\n\n')
  // The concepts of this tale: one line each (name and the children's sentence), linking to the concept pages
  const conceptList = tale.concepts.map((id) => concepts.find((c) => c.id === id)).filter(Boolean)
  const conceptsBody = [
    `<p>${ESC(t.taleConceptsIntro.replace('{title}', L.title))}</p>`,
    `<ul class="sg-tale-concepts">${conceptList.map((c) => `<li><Concept id="${c.id}" label="id" /> <a href="${P}/concepts/${c.slug}"><strong>${ESC(c[lang].name)}</strong></a>. <em>${ESC(c[lang].child)}</em></li>`).join('')}</ul>`,
    `[${t.taleConceptsAll} →](${P}/concepts/)`,
  ].join('\n\n')
  // Part for adults (same grouping as the print book's part for grown-ups): for parents, the original, the concepts,
  // the interpretation, the tale in its time (short: the shared teaser links to the world page, plus this tale's own part),
  // sources, how the tale changed, references
  const grownups = [
    has(f.parents) ? section({ title: t.taleParents, id: ids.parents, fit: 'adults', body: read(...dir, lang, f.parents) }) : '',
    section({ title: t.taleOriginal, id: ids.orig, fit: 'adults', note: t.taleOriginalNote, body: out.join('\n\n'), cls: 'sg-orig' }),
    conceptList.length ? section({ title: t.taleConcepts, id: ids.concepts, fit: 'adults', body: conceptsBody }) : '',
    section({ title: t.taleInterpretation, id: ids.interp, fit: 'adults', body: read(...dir, lang, f.interpretation) }),
    section({ title: t.taleWorld, id: ids.world, fit: 'adults', body: worldBody }),
    section({ title: t.taleSources, id: ids.src, fit: 'adults', body: `${book.quellen[lang].trim()}\n\n**${t.taleChanges}.** ${book[lang].changes.trim()}` }),
    book.history ? section({ title: t.taleHistory, id: ids.hist, fit: 'adults', body: `${book.textgeschichte[lang].trim()}\n\n<TextHistory tale="${tale.id}" />` }) : '',
    refList ? section({ title: t.taleReferences, id: ids.refs, fit: 'adults', body: refList }) : '',
  ].filter(Boolean).join('\n\n')
  return [...head,
    // About: what the tale is about, how to use the page for the chosen age, the book. Starts closed for every age.
    section({ title: t.aboutTitle, id: ids.about, cls: 'sg-about', level: 2, body: [
      `<p class="sg-about-sub">${ESC(t.taleIntro)}</p>`, L.intro,
      `<div class="sg-howto">\n<p class="sg-howto-title">${ESC(t.howToTitle)}</p>\n${howTo}\n</div>`,
      `<p class="sg-about-sub">${ESC(t.taleBook)}</p>`, t.taleBookText,
    ].join('\n\n') }),
    // Part for the children, every age sees it: Read me and the full-screen picture book, the colouring page, the
    // children's version, then reading tips and the questions (the print book has the same two chapters)
    `<div class="sg-group sg-group-kids">\n${groupHead(ids.kidsGroup, t.groupKids, t.groupKidsNote)}\n\n${[
      '<StoryReader />',
      download,
      section({ title: t.taleChildren, id: ids.kids, open: 'klein kind', note: t.taleChildrenNote, body: kids, cls: 'sg-kids' }),
      section({ title: t.taleGuideTips, id: ids.guide, fit: 'all', body: read(...dir, lang, f.guide) }),
      section({ title: t.taleQuestions, id: ids.q, body: `${qLegend}\n\n${qBlock(questionsHtml(tale, lang))}` }),
    ].filter(Boolean).join('\n\n')}\n\n</div>`,
    // Hint for children's ages: there is more, one tap shows everything
    `<div class="sg-more" data-fit="klein kind"><p>${ESC(t.moreForGrownups)}</p><p><a href="#${ids.grown}" data-set-age="gross" class="sg-more-btn">${ESC(t.showAll)}</a></p></div>`,
    // Everything for older readers and adults; hidden for children's ages
    `<div class="sg-group sg-grownups" data-fit="${AGE_FIT.adults}">\n${groupHead(ids.grown, t.forGrownups, t.forGrownupsNote)}\n\n${grownups}\n\n</div>`,
    '</div>',
  ].filter(Boolean).join('\n\n') + '\n'
}

// Children's version as HTML: one block per spread with its picture, every sentence (or verse line) in its own
// <span class="sg-s">, so the read-aloud player can highlight it. Verse lines (*...*) keep their line breaks.
function storyHtml(md, tale, t, focus, lang) {
  const inline = (s) => ESC(s).replace(/\*([^*]+)\*/g, '<em>$1</em>')
  const unit = (s) => `<span class="sg-s">${inline(s)}</span>`
  const para = (p) => {
    const lines = p.split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.every((l) => l.startsWith('*'))) return `<p class="sg-verse">${lines.map(unit).join('<br>')}</p>`
    const text = lines.join(' ')
    return `<p>${text.split(/(?<=[.!?…][“”"’»«]?)\s+(?=\S)/).map(unit).join(' ')}</p>`
  }
  const parts = md.split(/<!-- Doppelseite (\d+) -->/)
  const blocks = []
  for (let i = 1; i < parts.length; i += 2) {
    const d = parts[i]
    // English pages use the pictures with the English caption band (kinder/en/), if present
    const sub = lang !== 'de' && existsSync(join(root, 'site', 'public', 'bilder', tale.slug, 'kinder', lang)) ? `${lang}/` : ''
    const file = `/bilder/${tale.slug}/kinder/${sub}ds${String(d).padStart(2, '0')}.svg`
    // lazy: the browser loads a picture only once its section is open and it scrolls near, never while the section is closed
    const pic = existsSync(join(root, 'site', 'public', file)) ? `![${t.sketch} ${d}](${webFile(file)}){.sg-pic loading=lazy width=1600 height=800}` : ''
    const text = parts[i + 1].trim().split(/\n\n+/).map(para).join('\n')
    blocks.push(`<div class="sg-spread" data-n="${d}"${focus[d] ? ` data-focus="${focus[d]}"` : ''}>\n\n${pic}\n\n${text}\n\n</div>`)
  }
  return blocks.join('\n\n')
}

// ---------- Shared pages (one per language, same path in every language) ----------
export function pagePaths(lang) {
  const t = ui[lang]
  const text = worldText(lang)
  if (!text) return []
  return [{ params: { page: 'world', title: t.worldTitle, description: short(t.worldDescription) }, content: renderWorld(lang) }]
}

function renderWorld(lang) {
  const P = pre(lang)
  const t = ui[lang]
  const [summary, ...rest] = worldText(lang).split(/\n\n+/)
  const { list, cite } = citations(WORLD_REFS, lang, { anchor: 'wref', label: (nr) => nr.replace(/^W/, '') })
  const withTales = tales.filter((x) => x.strong && books[x.key])
  return [
    `# ${t.worldTitle}`,
    `<p class="sg-lead">${fmt(summary)}</p>`,
    // Interactive timeline and map (data/welt/zeitleiste.yaml); its events are also told in the text below
    `## ${t.timelineTitle}`, t.timelineIntro, '<WorldTimeline />',
    // Then and now: working time and emigration (data/arbeitszeit.json, data/auswanderung.json)
    `## ${t.thenNowTitle} {#${lang === 'de' ? 'damals-und-heute' : 'then-and-now'}}`, t.thenNowIntro, '<ThenNow />',
    // ### sections of the shared text become the page's own ## sections
    cite(rest.join('\n\n')).replace(/^### /gm, '## '),
    `## ${t.worldTales}`,
    withTales.map((x) => `- [${x[lang].title}](${P}/tales/${x[lang].slug}#${lang === 'de' ? 'zeitgeschichte' : 'world'})`).join('\n'),
    list ? `## ${t.taleReferences}\n\n${list}` : '',
  ].filter(Boolean).join('\n\n') + '\n'
}

// ---------- Concept pages ----------
export function conceptPaths(lang) {
  return concepts.map((c) => ({ params: { slug: c.slug, title: `${c.id} ${c[lang].name}`, description: short(c[lang].tooltip) }, content: renderConcept(c, lang) }))
}

function renderConcept(c, lang) {
  const P = pre(lang)
  const t = ui[lang]
  const C = c[lang]
  const fam = families.find((f) => f.id === c.family)
  const row = (id) => {
    const x = taleById[id]
    const name = x.strong ? `[${x[lang].title}](${P}/tales/${x[lang].slug})` : x[lang].title
    const flags = [x.adultOnly && t.adultsOnly, x.ageNote && t.ageNote].filter(Boolean).join(', ')
    return `| ${x.num} | ${name}${flags ? ` *(${flags})*` : ''} | ${x[lang].link || ''} |`
  }
  const table = (ids) => ids.length ? [`| KHM | ${t.tale} | ${t.howItCarries} |`, '| --- | --- | --- |', ...ids.map(row)].join('\n') : `*${t.noTaleYet}*`
  const cont = c.continuum.map((l) => {
    const url = `${continuum.source}?lang=${lang}#${l.card}`
    const where = l.scale
      ? `${continuum.scales[l.scale][lang]} · ${continuum.pillars[l.pillar][lang]} · ${t.continuumStage} ${l.stage}: ${continuum.stages[l.stage][lang]}`
      : `${t.continuumStage} ${l.stage}: ${continuum.stages[l.stage][lang]}`
    return `<div class="sg-cont"><a href="${url}" target="_blank" rel="noopener"><strong>${ESC(where)}</strong></a>${l[lang].text ? `<blockquote>${ESC(l[lang].text)}</blockquote>` : ''}<p>${ESC(l[lang].note)}</p></div>`
  }).join('\n')
  const qs = questions.filter((q) => q.concepts.includes(c.id))
  return [
    `# ${c.id} ${C.name}`,
    `<p class="fam-${c.family} sg-fam">${t.family} ${fam.id}: ${fam[lang].name}</p>`,
    [`| | |`, `| --- | --- |`, `| **${t.forAdults}** | ${C.adult} |`, `| **${t.forChildren}** | *${C.child}* |`].join('\n'),
    `## ${t.deeper}`, C.tooltip,
    c.continuum.length ? `## ${t.continuumTitle}\n\n${t.continuumIntro}\n\n${cont}` : '',
    `## ${t.leadTales}`, table(c.lead),
    `## ${t.supportingTales}`, table(c.supporting),
    c.weak.length ? `## ${t.weakLinks}\n\n${c.weak.map((id) => taleById[id][lang].title).join(', ')}` : '',
    qs.length ? `## ${t.questions}\n\n${qs.map((q) => `- [${ESC(q[lang].question)}](${P}/questions#${q.id}) *(${taleById[q.tale][lang].title})*`).join('\n')}` : '',
    `[${t.showInMatrix}](${P}/matrix?c=${c.id}&r=1)`,
  ].filter(Boolean).join('\n\n') + '\n'
}

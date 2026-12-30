// Generates the Markdown for tale and concept pages, per language, from the built data.
// Used by the [slug].paths.mjs files of every locale, so all languages share one layout.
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
const chips = (ids) => `<p class="sg-chiprow">${ids.map((id) => `<Concept id="${id}" />`).join(' ')}</p>`
const dedupe = (s) => { const h = s.length / 2; return s.length % 2 === 0 && s.slice(0, h) === s.slice(h) ? s.slice(0, h) : s }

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
const preview = (tale, lang) => existsSync(join(root, 'site', 'public', 'bilder', tale.slug, `vorschau-${lang}.png`)) ? `/bilder/${tale.slug}/vorschau-${lang}.png` : '/bilder/vorschau-start.png'
function seo(tale, lang) {
  return {
    kind: 'tale',
    title: tale[lang].title,
    description: short(tale[lang].intro || tale[lang].lesson),
    image: preview(tale, lang),
    band: tale.band ?? null,
    khm: tale.num,
    // Same tale in every language, for the language switch and hreflang links.
    alt: Object.fromEntries(LANGS.map((l) => [l, `${pre(l)}/tales/${tale[l].slug}`])),
  }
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
  const khm = `<abbr title="${ESC(t.khmNote)}">KHM ${tale.num}</abbr>`
  const series = tale.band ? `${t.seriesNo.replace('{n}', tale.band)} · ` : ''
  const head = [
    `# ${L.title}`,
    book ? `<p class="sg-sub">${ESC(book[lang].subtitle)}</p>` : '',
    `<p class="sg-meta">${series}${khm} · ${t.rating}: ${t.ratingLabels[tale.rating]}${tale.ageNote ? ` · ${t.ageNote}` : ''}</p>`,
    chips(tale.concepts),
  ]
  if (!book) {
    return [...head,
      `## ${t.taleIntro}`, L.intro,
      `## ${t.taleLesson}`, `<p class="sg-lesson">${ESC(L.lesson)}</p>`,
      `## ${t.questionsFor}`, `<TaleQuestions tale="${tale.id}" />`,
      `## ${t.taleChapter}`, L.chapter.replace(/\b([MVCSPE]\d{1,2})\b/g, (m) => `<Concept id="${m}" />`),
      `::: info ${t.taleInProgress}`, `${t.taleInProgressText}: [${taleById.KHM15[lang].title}](${P}/tales/${taleById.KHM15[lang].slug}).`, ':::',
    ].filter(Boolean).join('\n\n') + '\n'
  }

  const dir = ['tales', book.folder, 'text']
  const f = FILES[lang]
  const kids = storyHtml(read(...dir, lang, f.children), tale, t, book.fokus ?? {}, lang)
  // Original version: historical pictures after the paragraph that contains the anchor text.
  const paras = read(...dir, lang, f.original).split(/\n\n+/)
  const out = []
  for (const p of paras) {
    out.push(p)
    for (const b of book.originalbilder ?? []) {
      if (p.includes(b.after[lang])) out.push(`![${credit(tale, b.file, lang).replace(/\[|\]\([^)]*\)/g, '')}](/bilder/${tale.slug}/original/${b.file}){.sg-hist}\n<p class="sg-caption">${credit(tale, b.file, lang).replace(/\[([^\]]+)\]\(([^)]+)\)/, '<a href="$2">$1</a>')}</p>`)
    }
  }
  // One collapsible section. The heading sits inside the summary, so a closed section still shows its title.
  // data-fit: ages the section is meant for (others see it greyed out). data-age-open: ages for which it starts open.
  const FIT = { kids: ['klein kind', t.fitKids], all: ['klein kind gross', t.fitAll], adults: ['gross', t.fitAdults] }
  const section = ({ title, id, fit, open = '', note = '', body, cls = '' }) => [
    `<details class="sg-sec ${cls}" data-fit="${FIT[fit][0]}" data-age-open="${open}">`,
    `<summary><h2 id="${id}" tabindex="-1">${ESC(title)}</h2><span class="sg-fit">${ESC(FIT[fit][1])}</span>${note ? `<span class="sg-sec-note">${ESC(note)}</span>` : ''}</summary>`,
    '', body, '', '</details>',
  ].join('\n')
  const ids = lang === 'de'
    ? { kids: 'kinderfassung', guide: 'erklärt', q: 'fragen', grown: 'für-erwachsene', parents: 'für-eltern', world: 'zeitgeschichte', refs: 'referenzen', orig: 'original', hist: 'textgeschichte', interp: 'deutung', src: 'quellen', book: 'bilderbuch' }
    : { kids: 'children', guide: 'explained', q: 'questions', grown: 'for-adults', parents: 'for-parents', world: 'world', refs: 'references', orig: 'original', hist: 'history', interp: 'interpretation', src: 'sources', book: 'picture-book' }
  const howTo = ['klein', 'kind', 'gross'].map((a) => `<div class="sg-howto-age" data-for="${a}">\n\n${t[`howTo${a[0].toUpperCase()}${a.slice(1)}`]}\n\n</div>`).join('\n')
  // Optional files: history chapter and its checked references (tales/<id>/references.yaml).
  const has = (file) => existsSync(join(root, ...dir, lang, file))
  const refsFile = join(root, 'tales', book.folder, 'references.yaml')
  const refs = existsSync(refsFile) ? YAML.parse(readFileSync(refsFile, 'utf8')) || [] : []
  const host = (u) => new URL(u).hostname.replace(/^www\./, '')
  const refById = Object.fromEntries(refs.map((r) => [String(r.nr), r]))
  const ATTR = (s) => ESC(s).replace(/"/g, '&quot;')
  // Reference list as HTML with an anchor per entry, so every [n] in the text can jump to it.
  const refList = refs.length ? `<p>${ESC(t.referencesNote.replace('{date}', refs[0].abgerufen))}</p>\n<ol class="sg-refs">${refs.map((r) => `<li id="ref-${r.nr}" value="${r.nr}"><em>${ESC(r.autor)}</em>: <a href="${ATTR(r.url)}" target="_blank" rel="noopener"><em>${ESC(r.titel)}</em></a> <span class="sg-ref-host">${ESC(host(r.url))}</span><br><span class="sg-ref-note">${ESC(lang === 'de' ? r.belegt : r.supports || r.belegt)}</span></li>`).join('')}</ol>` : ''
  // [3] or [3, 7] in a text: each number becomes a link to its entry with a tooltip (author, title, website).
  const cite = (text) => text.replace(/\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g, (m, nums) => nums.split(/\s*,\s*/).map((n) => {
    const r = refById[n]
    return r ? `<a class="sg-ref" href="#ref-${n}" data-tip="${ATTR(`${r.autor}: ${r.titel} (${host(r.url)})`)}" aria-label="${ATTR(`${t.taleReferences} ${n}: ${r.autor}, ${r.titel}`)}">[${n}]</a>` : `[${n}]`
  }).join(''))
  const grownups = [
    section({ title: t.taleOriginal, id: ids.orig, fit: 'adults', note: t.taleOriginalNote, body: out.join('\n\n'), cls: 'sg-orig' }),
    has(f.world) ? section({ title: t.taleWorld, id: ids.world, fit: 'adults', body: cite(read(...dir, lang, f.world)) }) : '',
    book.history ? section({ title: t.taleHistory, id: ids.hist, fit: 'adults', body: `${book.textgeschichte[lang].trim()}\n\n<TextHistory tale="${tale.id}" />` }) : '',
    section({ title: t.taleInterpretation, id: ids.interp, fit: 'adults', body: read(...dir, lang, f.interpretation) }),
    section({ title: t.taleSources, id: ids.src, fit: 'adults', body: `${book.quellen[lang].trim()}\n\n**${t.taleChanges}.** ${book[lang].changes.trim()}` }),
    refList ? section({ title: t.taleReferences, id: ids.refs, fit: 'adults', body: refList }) : '',
  ].filter(Boolean).join('\n\n')
  return [...head,
    '<AgeSelector />',
    `## ${t.taleIntro}`, L.intro,
    `<div class="sg-howto">\n<p class="sg-howto-title">${ESC(t.howToTitle)}</p>\n${howTo}\n</div>`,
    // Read me and the full-screen picture book, one tap away. Every section below starts closed, for every age.
    '<StoryReader />',
    section({ title: t.taleChildren, id: ids.kids, fit: 'kids', note: t.taleChildrenNote, body: kids, cls: 'sg-kids' }),
    section({ title: t.taleGuide, id: ids.guide, fit: 'kids', body: read(...dir, lang, f.guide) }),
    has(f.parents) ? section({ title: t.taleParents, id: ids.parents, fit: 'all', body: read(...dir, lang, f.parents) }) : '',
    section({ title: t.questionsFor, id: ids.q, fit: 'all', body: `<TaleQuestions tale="${tale.id}" />` }),
    // Everything for older readers in one group: greyed out and closed for children, open for 12+.
    `<details class="sg-grownups" data-age-open="gross">\n<summary><span class="sg-grownups-title" id="${ids.grown}">${ESC(t.forGrownups)}</span><span class="sg-fit">${ESC(t.fitAdults)}</span><span class="sg-sec-note">${ESC(t.forGrownupsNote)}</span></summary>\n\n${grownups}\n\n</details>`,
    section({ title: t.taleBook, id: ids.book, fit: 'all', body: t.taleBookText }),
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
    const pic = existsSync(join(root, 'site', 'public', file)) ? `![${t.sketch} ${d}](${file}){.sg-pic}` : ''
    const text = parts[i + 1].trim().split(/\n\n+/).map(para).join('\n')
    blocks.push(`<div class="sg-spread" data-n="${d}"${focus[d] ? ` data-focus="${focus[d]}"` : ''}>\n\n${pic}\n\n${text}\n\n</div>`)
  }
  return blocks.join('\n\n')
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

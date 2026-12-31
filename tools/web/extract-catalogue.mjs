// Builds the website data from the sources and checks that every visible string exists in every language.
//   Catalogue (single source of truth for ratings and English base texts)
//   data/begriffe.yaml   concept translations, tooltips, Sovereign Continuum links
//   data/märchen.yaml    tale titles and translations, intros
//   data/fragen-*.yaml   talk questions with interpretations
//   data/farben.yaml     colour per strong tale (website accent, book spine)
//   data/continuum.json  snapshot of card texts from twentyone.life/the-sovereign-continuum
//   tales/*/meta.yaml      tales that have a full retelling
// Usage: node tools/web/extract-catalogue.mjs [--check]
// Never edit the generated JSON by hand.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'
import { LANGS } from '../config.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SOURCE = join(root, 'catalogue', 'catalogue.md')
const OUT = join(root, 'site', '.vitepress', 'data')
const yaml = (p) => YAML.parse(readFileSync(join(root, p), 'utf8'))
const problems = []
const need = (cond, msg) => { if (!cond) problems.push(msg) }

const md = readFileSync(SOURCE, 'utf8').replace(/\r\n/g, '\n')
const lines = md.split('\n')
const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
const isSep = (line) => /^\|\s*-{3}/.test(line.trim())
const isRow = (line) => line.trim().startsWith('|') && !isSep(line)

function section(re) {
  const start = lines.findIndex((l) => re.test(l))
  if (start < 0) throw new Error(`Section not found: ${re}`)
  const level = lines[start].match(/^#+/)[0].length
  const out = []
  for (let i = start + 1; i < lines.length; i++) {
    const h = lines[i].match(/^(#+)\s/)
    if (h && h[1].length <= level) break
    out.push(lines[i])
  }
  return out
}
function tableRows(block) {
  const rows = []
  let header = null
  for (const l of block) {
    if (isSep(l)) continue
    if (!isRow(l)) { header = null; continue }
    if (!header) { header = cells(l); continue }
    rows.push(cells(l))
  }
  return rows
}

// ---------- Catalogue ----------
const families = []
const concepts = []
let fam = null
for (const l of section(/^## Concept framework/)) {
  const h = l.match(/^### ([A-Z]): (.+)$/)
  if (h) { fam = { id: h[1], en: { name: h[2].trim() } }; families.push(fam); continue }
  if (fam && isRow(l)) {
    const [id, name, adult, child] = cells(l)
    if (id === 'ID') continue
    concepts.push({ id, family: fam.id, slug: id.toLowerCase(), en: { name, adult, child } })
  }
}

const tales = []
let inLegends = false
for (const l of section(/^## Catalogue/)) {
  if (/^### /.test(l)) { inLegends = /Kinderlegenden/.test(l); continue }
  if (!isRow(l)) continue
  const [rawNum, title, link, conceptCell, rating] = cells(l)
  if (rawNum === 'KHM' || rawNum === 'KL') continue
  const key = inLegends ? `KL${rawNum}` : rawNum
  tales.push({
    key,
    id: inLegends ? `KL${rawNum}` : `KHM${rawNum}`,
    num: inLegends ? `KL ${rawNum}` : rawNum,
    slug: inLegends ? `kl-${rawNum}` : `khm-${rawNum}`,
    titleDe: title,
    rating: Number(rating),
    concepts: conceptCell ? conceptCell.split(',').map((s) => s.trim()).filter(Boolean) : [],
    excluded: /^Excluded/i.test(link),
    adultOnly: /adult side only/i.test(link),
    isLegend: inLegends,
    en: { link: link || '' },
  })
}
for (const [num, , lesson, question, chapter] of tableRows(section(/^## Strong tales/))) {
  const t = tales.find((x) => x.key === num)
  if (!t) throw new Error(`Strong tale not in catalogue: ${num}`)
  t.strong = true
  Object.assign(t.en, { lesson, question, chapter })
}
const t28 = tales.find((t) => t.key === '28')
if (t28) t28.ageNote = '8+'
// Series plan (data/farben.yaml): planned book number and colour per strong tale (website order and accent, book spine)
const plan = yaml('data/farben.yaml')
for (const t of tales.filter((x) => x.strong)) {
  const p = plan.find((x) => String(x.tale) === t.key)
  need(p, `tale ${t.key}: missing in data/farben.yaml`)
  t.order = p?.band
  t.color = p?.farbe
  need(/^#[0-9a-f]{6}$/i.test(t.color || ''), `tale ${t.key}: missing colour in data/farben.yaml (run node tools/art/build-farben.mjs)`)
}
need(new Set(plan.map((p) => p.farbe)).size === plan.length, 'data/farben.yaml: a colour is used twice')
need(plan.map((p) => p.band).sort((a, b) => a - b).every((b, i) => b === i + 1), 'data/farben.yaml: book numbers must run 1, 2, 3 ... without gaps')

// ---------- Translations ----------
const begriffe = yaml('data/begriffe.yaml')
for (const f of families) {
  const tr = begriffe._families?.[f.id]
  for (const lang of LANGS) {
    if (lang === 'en') continue
    need(tr?.[lang], `family ${f.id}: missing ${lang} name`)
    f[lang] = { name: tr?.[lang] ?? '' }
  }
}
const continuum = JSON.parse(readFileSync(join(root, 'data', 'continuum.json'), 'utf8'))
for (const c of concepts) {
  const tr = begriffe[c.id] ?? {}
  for (const lang of LANGS) {
    c[lang] = { ...(c[lang] ?? {}), ...(tr[lang] ?? {}) }
    for (const field of ['name', 'adult', 'child', 'tooltip']) need(c[lang][field], `concept ${c.id}: missing ${lang}.${field}`)
  }
  c.continuum = (tr.continuum ?? []).map((l) => {
    const card = l.card
    const m = card.match(/^c-(\w+)-(\w+)-(\d)$/) || card.match(/^stage-(\d)$/)
    need(m, `concept ${c.id}: bad continuum card ${card}`)
    const isCard = card.startsWith('c-')
    need(!isCard || continuum.cards[card], `concept ${c.id}: unknown continuum card ${card}`)
    const out = { card, scale: isCard ? m[1] : null, pillar: isCard ? m[2] : null, stage: Number(isCard ? m[3] : m[1]) }
    for (const lang of LANGS) {
      need(l[lang], `concept ${c.id}: continuum ${card} missing ${lang} note`)
      out[lang] = { note: l[lang], text: isCard ? continuum.cards[card][lang] : null }
    }
    return out
  })
}

const maerchen = yaml('data/märchen.yaml')
for (const t of tales) {
  const tr = maerchen[t.key] ?? {}
  t.en = { ...t.en, ...(tr.en ?? {}) }
  if (t.rating >= 1 || t.strong) need(t.en.title, `tale ${t.key}: missing en.title`)
  for (const lang of LANGS) {
    if (lang !== 'en') t[lang] = { ...(t[lang] ?? {}), ...(tr[lang] ?? {}) }
    if (lang === 'de') t.de.title = t.titleDe
    if (t.rating >= 1 && t.en.link) need(t[lang].link, `tale ${t.key}: missing ${lang}.link`)
    if (t.strong) for (const f of ['lesson', 'question', 'chapter']) need(t[lang][f], `tale ${t.key}: missing ${lang}.${f}`)
    if (tr.intro?.[lang]) t[lang].intro = tr.intro[lang].trim()
  }
  delete t.titleDe
}

// Tales with a full retelling (tales/<id>/meta.yaml)
const books = {}
for (const dir of readdirSync(join(root, 'tales'))) {
  const metaPath = join(root, 'tales', dir, 'meta.yaml')
  if (!existsSync(metaPath)) continue
  const meta = YAML.parse(readFileSync(metaPath, 'utf8'))
  const t = tales.find((x) => x.key === String(meta.tale))
  need(t, `tales/${dir}: unknown tale ${meta.tale}`)
  if (!t) continue
  t.book = dir
  need(Number.isInteger(meta.band), `tales/${dir}: missing series number (band)`)
  t.band = meta.band
  need(t.order === undefined || t.order === meta.band, `tales/${dir}: band ${meta.band} differs from data/farben.yaml (${t.order})`)
  books[t.key] = { folder: dir, ...meta }
  for (const lang of LANGS) {
    need(meta[lang]?.title && meta[lang]?.intro, `tales/${dir}: missing ${lang} title or intro`)
    t[lang].title = meta[lang].title
    t[lang].intro = meta[lang].intro.trim()
    need(meta.quellen?.[lang], `tales/${dir}: missing ${lang} sources text`)
  }
  const histFile = join(root, 'data', 'textgeschichte', `${t.slug}.json`)
  if (existsSync(histFile)) {
    books[t.key].history = JSON.parse(readFileSync(histFile, 'utf8'))
    for (const lang of LANGS) need(meta.textgeschichte?.[lang], `tales/${dir}: missing ${lang} text history introduction`)
    for (const f of books[t.key].history.features) for (const lang of LANGS) need(f[lang], `tales/${dir}: feature ${f.id} missing ${lang}`)
  }
  for (const b of meta.originalbilder ?? []) {
    need(existsSync(join(root, 'site', 'public', 'bilder', t.slug, 'original', b.file)), `tales/${dir}: missing image ${b.file}`)
  }
}
for (const t of tales.filter((x) => x.strong)) for (const lang of LANGS) need(t[lang].intro, `tale ${t.key}: missing ${lang}.intro`)

// URL slug per language from the title, umlauts kept (house style): /tales/hansel-and-gretel, /de/tales/hänsel-und-gretel.
// t.slug (khm-15) stays the language-neutral id for image folders and data files.
const slugify = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-+|-+$/g, '')
for (const lang of LANGS) {
  const seen = new Map()
  for (const t of tales.filter((x) => x.strong)) {
    t[lang].slug = slugify(t[lang].title)
    need(t[lang].slug && !seen.has(t[lang].slug), `tale ${t.key}: ${lang} slug "${t[lang].slug}" empty or also used by ${seen.get(t[lang].slug)}`)
    seen.set(t[lang].slug, t.key)
  }
}

// ---------- Questions ----------
const AGES = ['klein', 'kind', 'gross']
const questions = readdirSync(join(root, 'data')).filter((f) => /^fragen-.*\.yaml$/.test(f)).flatMap((f) => yaml(`data/${f}`))
const qIds = new Set(questions.map((q) => q.id))
const conceptIds = new Set(concepts.map((c) => c.id))
need(qIds.size === questions.length, 'duplicate question ids')
for (const q of questions) {
  const t = tales.find((x) => x.key === String(q.tale))
  need(t, `question ${q.id}: unknown tale ${q.tale}`)
  q.tale = t?.id
  need(AGES.includes(q.age), `question ${q.id}: bad age ${q.age}`)
  for (const id of q.concepts ?? []) need(conceptIds.has(id), `question ${q.id}: unknown concept ${id}`)
  for (const r of q.related ?? []) need(qIds.has(r), `question ${q.id}: unknown related ${r}`)
  for (const lang of LANGS) need(q[lang]?.question && q[lang]?.answer, `question ${q.id}: missing ${lang} text`)
  // Tales with a book carry the full talk guide: why ask (learn), a sample talk (klein, kind) and a follow-up (next).
  if (t?.book) for (const lang of LANGS) {
    need(q[lang]?.learn && q[lang]?.next, `question ${q.id}: missing ${lang}.learn or ${lang}.next`)
    if (q.age !== 'gross') need(Array.isArray(q[lang]?.talk) && q[lang].talk.length >= 4, `question ${q.id}: missing ${lang}.talk (at least 4 lines)`)
  }
  if (q[LANGS[0]]?.talk) for (const lang of LANGS) need(q[lang]?.talk?.length === q[LANGS[0]].talk.length, `question ${q.id}: ${lang}.talk has a different number of lines`)
  if (q.age !== 'gross') for (const lang of LANGS) need(!/bitcoin|krypto|crypto|zentralbank|central bank/i.test(JSON.stringify(q[lang] ?? {})), `question ${q.id}: money words in a children's question`)
  q.related = q.related ?? []
}

for (const t of tales) for (const id of t.concepts) need(conceptIds.has(id), `tale ${t.id}: unknown concept ${id}`)

// Reverse index, derived from the tales.
for (const c of concepts) {
  const by = (r) => tales.filter((t) => t.concepts.includes(c.id) && t.rating === r).map((t) => t.id)
  c.lead = by(3); c.supporting = by(2); c.weak = by(1)
}

// Interface texts: every key in every language.
const ui = yaml('data/ui.yaml')
const uiKeys = new Set(LANGS.flatMap((l) => Object.keys(ui[l] ?? {})))
for (const lang of LANGS) for (const k of uiKeys) need(ui[lang]?.[k] !== undefined, `ui: missing ${lang}.${k}`)

// House style: no em or en dashes in generated text.
// ---------- Timeline of the page "The World of the Brothers Grimm" (data/welt/zeitleiste.yaml) ----------
const zeitleiste = existsSync(join(root, 'data', 'welt', 'zeitleiste.yaml')) ? yaml('data/welt/zeitleiste.yaml') : null
if (zeitleiste) {
  const worldRefs = new Set((yaml('data/welt/references.yaml') || []).map((r) => String(r.nr)))
  for (const e of zeitleiste.ereignisse) {
    need(zeitleiste.orte[e.ort], `timeline ${e.jahr}: unknown place ${e.ort}`)
    for (const r of String(e.ref).split(/\s+/)) need(worldRefs.has(r), `timeline ${e.jahr}: unknown reference ${r}`)
    for (const lang of LANGS) need(e[lang], `timeline ${e.jahr}: missing ${lang} text`)
  }
  for (const w of zeitleiste.wohnorte) need(zeitleiste.orte[w.ort], `timeline home ${w.ab}: unknown place ${w.ort}`)
}

const allText = JSON.stringify({ families, concepts, tales, questions, ui, zeitleiste })
for (const f of ['arbeitszeit.json', 'auswanderung.json']) if (existsSync(join(root, 'data', f))) need(!/[–—]/.test(readFileSync(join(root, 'data', f), 'utf8')), `data/${f}: em or en dash`)

need(!/[–—]/.test(allText), 'em or en dash found in data')

// ---------- Self-check against the catalogue's own claims ----------
const count = (r) => tales.filter((t) => t.rating === r).length
const covered = concepts.filter((c) => c.lead.length + c.supporting.length > 0).length
const checks = [
  ['tales rated 3', count(3), 20],
  ['tales rated 2', count(2), 45],
  ['concepts with a rated 2 or 3 tale', covered, 40],
  ['concepts', concepts.length, 42],
  ['strong tales', tales.filter((t) => t.strong).length, 20],
  ['tales (KHM 1 to 200, 151a, KL 1 to 10)', tales.length, 211],
]
for (const [name, got, want] of checks) {
  const pass = got === want
  if (!pass) problems.push(`${name}: ${got}, catalogue says ${want}`)
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${got}`)
}
console.log(`ok   ${questions.length} questions, ${Object.keys(books).length} full retelling(s), languages: ${LANGS.join(', ')}`)

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`)
  for (const p of problems.slice(0, 60)) console.log('  - ' + p)
  if (problems.length > 60) console.log(`  ... and ${problems.length - 60} more`)
  process.exitCode = 1
}
if (!process.argv.includes('--check') && !problems.length) {
  mkdirSync(OUT, { recursive: true })
  const write = (f, d) => writeFileSync(join(OUT, f), JSON.stringify(d, null, 1) + '\n')
  write('families.json', families)
  write('concepts.json', concepts)
  write('tales.json', tales)
  write('questions.json', questions)
  write('books.json', books)
  write('ui.json', ui)
  if (zeitleiste) write('zeitleiste.json', zeitleiste)
  // Then and now on the world page: working time (npm run arbeitszeit) and emigration, copied as they are
  for (const f of ['arbeitszeit.json', 'auswanderung.json']) if (existsSync(join(root, 'data', f))) writeFileSync(join(OUT, f), readFileSync(join(root, 'data', f), 'utf8'))
  write('continuum.json', { source: continuum.source, scales: continuum.scales, pillars: continuum.pillars, stages: continuum.stages })
  console.log('wrote site/.vitepress/data')
}

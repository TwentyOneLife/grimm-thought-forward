// Checks the built site for mixed languages and for pages missing in a locale.
//   1. Every page exists in every language under the same path (the language switch never hits a 404).
//   2. Visible text of an English page contains no German function words, and vice versa.
// Quoted source material is allowed: text inside <em>, <i>, <code>, <blockquote> is ignored, and so are
// proper names listed below. Usage: node tools/web/check-languages.mjs  (after npm run build)
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LANGS, ROOT } from '../config.mjs'

const dist = fileURLToPath(new URL('../../site/.vitepress/dist', import.meta.url))
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
const pages = walk(dist).filter((f) => f.endsWith('.html') && !f.endsWith('404.html'))
const rel = (f) => relative(dist, f).replace(/\\/g, '/')
const langOf = (r) => LANGS.find((l) => l !== ROOT && r.startsWith(`${l}/`)) ?? ROOT
// Tale pages have translated slugs: map them to the tale id so both languages compare as the same page.
const taleData = JSON.parse(readFileSync(fileURLToPath(new URL('../../site/.vitepress/data/tales.json', import.meta.url)), 'utf8'))
const taleId = new Map(taleData.filter((t) => t.strong).flatMap((t) => LANGS.map((l) => [`${l}:tales/${t[l].slug}.html`, `tales/@${t.id}.html`])))
const strip = (r) => {
  const rest = langOf(r) === ROOT ? r : r.slice(langOf(r).length + 1)
  return taleId.get(`${langOf(r)}:${rest}`) ?? rest
}

let problems = 0
// A failed build can leave a partial dist folder behind; never report ok on that.
const MIN_PAGES = 120
if (pages.length < MIN_PAGES) { console.log(`only ${pages.length} pages built, expected at least ${MIN_PAGES}`); problems++ }
// 1. same paths in every locale
const byLang = Object.fromEntries(LANGS.map((l) => [l, new Set(pages.map(rel).filter((r) => langOf(r) === l).map(strip))]))
for (const l of LANGS) for (const p of byLang[ROOT]) if (!byLang[l].has(p)) { console.log(`MISSING ${l}: ${p}`); problems++ }
for (const l of LANGS) for (const p of byLang[l]) if (!byLang[ROOT].has(p)) { console.log(`MISSING ${ROOT}: ${p}`); problems++ }

// 2. foreign function words in visible text
const WORDS = {
  de: ['der', 'die', 'das', 'und', 'nicht', 'ist', 'mit', 'ein', 'eine', 'für', 'auf', 'sich', 'auch', 'wird', 'oder', 'wenn', 'aber', 'dem', 'den', 'von'],
  en: ['the', 'and', 'with', 'is', 'are', 'you', 'your', 'for', 'this', 'that', 'what', 'which', 'from', 'not', 'when', 'have'],
}
// Names and quoted titles that legitimately appear in the other language
const ALLOW = /Sovereign Continuum|Kinder- und Hausmärchen|Ausgabe letzter Hand|Household Tales|German Popular Stories|Hansel & Grethel and Other Tales|Der süße Brei|Hänsel und Grethel|Die drei Spinnerinnen|Die Brücke zu Bitcoin|The bridge to Bitcoin|Mülheim an der Ruhr|Frankfurter Nationalversammlung|Deutsches Historisches Museum|Deutscher Bund|Deutsche Bundesbank|Statistisches Bundesamt/g
for (const f of pages) {
  const r = rel(f)
  const lang = langOf(r)
  let html = readFileSync(f, 'utf8')
  html = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<(em|i|code|blockquote)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<(nav|header)\b[\s\S]*?<\/\1>/g, ' ') // the language menu names both languages
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(ALLOW, ' ')
  const tokens = text.toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean)
  for (const other of LANGS.filter((l) => l !== lang)) {
    const set = new Set(WORDS[other])
    const hits = tokens.filter((w) => set.has(w))
    // A single short word can be a homograph (die, the), so flag only when several distinct words appear
    const distinct = new Set(hits)
    if (hits.length >= 4 && distinct.size >= 3) {
      problems++
      const i = tokens.findIndex((w) => set.has(w))
      console.log(`MIXED ${r}: ${hits.length} ${other} words (${[...distinct].slice(0, 6).join(', ')}) near "${tokens.slice(Math.max(0, i - 4), i + 6).join(' ')}"`)
    }
  }
}
console.log(problems ? `${problems} problem(s)` : `ok   ${pages.length} pages, every page in ${LANGS.join(' and ')}, no mixed language found`)
if (problems) process.exitCode = 1

// The languages of the website and the data. The first one is the root locale.
// To add a language (for example 'es' or 'zh'): add it here, translate data/ui.yaml,
// data/begriffe.yaml, data/märchen.yaml, data/fragen-*.yaml and tales/*/text/<lang>/,
// then run `npm run check`. The build lists every missing string.
export const LANGS = ['en', 'de']
export const LOCALE = { de: 'de-DE', en: 'en-US' }
export const LABEL = { de: 'Deutsch', en: 'English' }
export const ROOT = LANGS[0]

// Public address of the website (GitHub Pages of the public repo TwentyOneLife/grimm-thought-forward).
// One place only: the site config, the preview server and the QR codes in the print books read it.
export const REPO = 'grimm-thought-forward'
export const BASE = `/${REPO}/`
export const SITE = `https://twentyonelife.github.io${BASE}`
export const REPO_URL = `https://github.com/TwentyOneLife/${REPO}`

// Build folder of one book: <band>-khm-<tale>-<title in the root language>, for example
// 01-khm-15-hansel-and-gretel, so build/ sorts by series number with 20+ books.
// meta = tales/khm-<N>/meta.yaml. The tale source folder stays tales/khm-<N>/.
export const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const bookDir = (meta) => {
  if (meta.band == null) throw new Error(`tale ${meta.tale}: no band (series number) in meta.yaml`)
  return `${String(meta.band).padStart(2, '0')}-khm-${meta.tale}-${slugify(meta[ROOT].title)}`
}

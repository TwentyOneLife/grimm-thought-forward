# Grimm's Tales, Thought Forward

Grimm fairy tales read with today's questions about money, trust, verification and self-reliance. Every tale comes as a children's version for reading aloud, the unchanged original, questions for every age and an essay for adults. English and German.

Website: https://twentyonelife.github.io/grimm-thought-forward/

## Build it yourself

```
npm ci
npm run build     # data, website, language check
npm run dev       # local development server
```

## Where the content lives

| Folder | Content |
| --- | --- |
| `catalogue/catalogue.md` | All tales with ratings and concepts |
| `data/` | Concepts, tale titles, questions, interface texts |
| `tales/khm-<N>/` | One tale: `meta.yaml`, `references.yaml`, `text/de/`, `text/en/` |
| `site/` | The website (VitePress) |

## Sources

The Grimm texts follow the 7th edition of 1857 and the English translation by Margaret Hunt (1884), both public domain, from the Wikisource transcriptions. Historical pictures come from Wikimedia Commons, with credits on every tale page.

## Licence

Code under AGPL-3.0-or-later, texts and own pictures under CC BY-SA 4.0, public domain sources stay public domain. Details in `LICENSES.md`.

Corrections and questions: https://github.com/TwentyOneLife/grimm-thought-forward/issues

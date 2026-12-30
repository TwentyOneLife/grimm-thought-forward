# Grimm's Tales, Thought Forward

**Grimms Märchen - Weitergedacht.** The fairy tales of the Brothers Grimm, read with today's questions about money, trust and self-reliance. For children to listen to, for adults to think about, in English and German.

**Website: https://twentyonelife.github.io/grimm-thought-forward/**

## Why we built this

The Grimm tales are 200 years old, and they are full of ideas we still argue about. In Hänsel und Gretel a great rise in prices drives a family into the forest, and the children find their way home by pebbles that shine "like newly-coined silver pieces" in the moonlight, while the bread crumbs are eaten by the birds. The wolf in "The Wolf and the Seven Little Kids" studies the mother's signs until he can fake every one of them. Rumpelstiltskin spins gold from straw, and the price grows every night until it is the firstborn child.

Sound money, checking instead of believing, keeping what is yours, privacy and helping yourself: these are virtues, not ideologies, and stories teach virtues better than lectures. Children take the lesson from the plot. Adults want the argument and the sources.

We wanted one place that serves both, and that anyone can check. The tales are in the public domain, so every quote can be compared with the original edition. Every rating of a tale lives in one open catalogue in this repository. "Don't trust, verify" applies to our own work first.

## What you get

**For children (with a grown-up reading along)**
- Retold tales for reading aloud: gentle where the original is cruel, true to its plot and its images
- A read-aloud mode that highlights every word, and a full-screen picture book
- Questions to talk about, for three age groups

**For parents and teachers**
- A reading guide for each tale: what to point out, how to answer difficult questions
- Every question with a suggested answer, why it is worth asking and how to carry it into the child's own life
- Choose who is reading at the top of the page, and the page adapts

**For adults**
- The unchanged originals: the German edition of 1857 and Margaret Hunt's English translation of 1884
- An essay on what the tale says about money, trust and freedom
- The world in which the tale was written, compared with today, with checked references
- How the text changed over seven editions from 1812 to 1857, measured in the transcriptions

**The map behind it:** all 211 tales rated against 42 ideas, from sound money to privacy, so you can start with a tale or with an idea.

No cookies, no tracking, no analytics. All pictures are hosted on the site itself.

The same texts are also coming out as printed flip books: the picture book from the front, the adult part from the back. Book 1 is Hänsel und Gretel; more tales follow.

## What this repository contains

Everything needed to build the website:

| Folder | Content |
| --- | --- |
| `catalogue/catalogue.md` | All tales with ratings and ideas, the single source of truth |
| `data/` | Ideas, tale titles, questions, interface texts |
| `tales/khm-<N>/` | One tale: `meta.yaml`, `references.yaml`, `text/de/`, `text/en/` |
| `site/` | The website (VitePress) |
| `tools/` | Data extraction and the language check |

Build it yourself:

```
npm ci
npm run build     # data, website, check that every page exists in every language
npm run dev       # local development server
```

## Contributing

Think a rating is wrong, found a mistake in a translation or a broken reference? Open an issue: https://github.com/TwentyOneLife/grimm-thought-forward/issues. Pull requests against the catalogue and the text files are welcome. New languages can be added: all texts live in translation files, and `npm run check` lists exactly what is still missing.

## Sources

The German texts follow the 7th edition of 1857, the last one the Brothers Grimm edited themselves. The English originals are Margaret Hunt's translation of 1884. Both are public domain and taken from the Wikisource transcriptions. Historical pictures come from Wikimedia Commons, with credits on every tale page.

## Licence

Code under AGPL-3.0-or-later, texts and own pictures under CC BY-SA 4.0, public domain sources stay public domain. Details in `LICENSES.md`.

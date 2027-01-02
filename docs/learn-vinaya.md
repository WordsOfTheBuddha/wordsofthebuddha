# Learn Vinaya

`/learn/vinaya` teaches the Vinaya by its stories: what went wrong, what was decided, and what that led to. It is hidden: nothing links to it, and its pages say `noindex`. Its draft translations are at `/learn/vinaya/text`.

## Where things are

- `src/content/vinaya/*.md`: the passages. Each English paragraph is followed by its Pāli as a quote. `status: draft` marks a translation that hasn't been checked. `site: kd1.9` marks words quoted from that page, and a test compares them.
- `src/data/learnVinaya/lessons.ts`: the sections, their lessons and review cases, the questions across the sections, and the plan (`PLAN`).
- `src/data/learnVinaya/words.json`: what each Pāli word means in the passages, for the dictionary drawer (see below).
- `src/utils/learnVinaya/progress.ts`: what is saved, and when a ruling comes back (after 1, 3 and 7 days; the next day when it is missed).
- `src/utils/learnVinaya/app.ts`: the page itself.
- `public/images/learn-vinaya/`: `story-n.webp` opens lesson n. `place-n.webp`, `yard-n.webp` and `hall-n.webp` are the places, as each section’s `picture` says.

The passages stand outside `src/content/en` on purpose. Search, suggestions, the sitemap, counts and the AI catalogue are all built from that folder, so none of them can show a draft.

## The Pāli

Passages are drawn with Learn by Heart's `readerParagraph` and `src/styles/learn-reader.css`, so both courses read the same. Every Pāli word is a `.pali-word`, which opens the site's dictionary drawer.

`words.json` gives the sense a word has in the draft's own English. A row is `[sense, parts, word]`. `parts` shows what a compound is made of, and `word` names the dictionary word where the same letters can be two (`kathaṁ` is "how", and a form of `kathā`). Under `places`, `kd1-12.1` is the second paragraph of `kd1-12.md`, and `kd1-54.3#2` the form's second use in that paragraph.

- A word with an entry in Padadīpa opens that entry, led by the sense here. View more has the rest.
- A word without one opens the sense by itself, and a button leads on to DPD and PED.
- A form without a row has an entry that fits every use. A test checks that no word is left without either.

`/learn/vinaya/text/words` lists the senses by passage, to check them. Nothing here changes Padadīpa's own entries. Any page can do the same with the `data-here` attribute (`src/utils/padadipa/pageWord.ts`).

## Testing

- `/learn/vinaya?test` adds a testing menu to every page of the course. It goes straight to any lesson, look-back, longer answer or later-day case, and to all the questions across the sections.
- `/learn/vinaya?section=4` starts at section 4, with the same menu. Any built section works.

Each of these links keeps its own progress in the browser, apart from the learner's. Without one of them, the menu isn't on the page.

## Checking a draft

Correct the file in `src/content/vinaya`. The lessons and the draft's own page both read it. When its Pāli changes, `words.json` may need a row, and the test says which. When the chapter gets a page on the site, put `site: <its id>` in place of `status: draft`.

## Writing a lesson

- A question asks only about what an earlier step has shown. `see` names the paragraph that the answer rests on, and a test checks that it was shown.
- Every wrong choice is a mistake that someone could really make.
- The Blessed One isn't drawn. An empty seat stands for him.

Run `yarn test:learn-vinaya` after a change.

# Learn Vinaya

`/learn/vinaya` teaches the Vinaya by its stories: what went wrong, what was decided, and what that led to. It is hidden: nothing links to it, and its pages say `noindex`. Its draft translations are at `/learn/vinaya/text`.

## Where things are

- `src/content/vinaya/*.md`: the passages. Each English paragraph is followed by its Pāli as a quote. `status: draft` marks a translation that hasn't been checked. `site: kd1.9` marks words quoted from that page, and a test compares them.
- `src/data/learnVinaya/lessons.ts`: the sections, their lessons and review cases, the questions across the sections, and the plan (`PLAN`).
- `src/utils/learnVinaya/progress.ts`: what is saved, and when a ruling comes back (after 1, 3 and 7 days; the next day when it is missed).
- `src/utils/learnVinaya/app.ts`: the page itself.
- `public/images/learn-vinaya/`: `story-n.webp` opens lesson n. `place-n.webp` and `yard-n.webp` are the places, as each section’s `picture` says.

The passages stand outside `src/content/en` on purpose. Search, suggestions, the sitemap, counts and the AI catalogue are all built from that folder, so none of them can show a draft.

## Testing

- `/learn/vinaya?test` adds a testing menu to every page of the course. It goes straight to any lesson, look-back, longer answer or later-day case, and to all the questions across the sections.
- `/learn/vinaya?section=4` starts at section 4, with the same menu. Any built section works.

Each of these links keeps its own progress in the browser, apart from the learner's. Without one of them, the menu isn't on the page.

## Checking a draft

Correct the file in `src/content/vinaya`. The lessons and the draft's own page both read it. When the chapter gets a page on the site, put `site: <its id>` in place of `status: draft`.

## Writing a lesson

- A question asks only about what an earlier step has shown. `see` names the paragraph that the answer rests on, and a test checks that it was shown.
- Every wrong choice is a mistake that someone could really make.
- The Blessed One isn't drawn. An empty seat stands for him.

Run `yarn test:learn-vinaya` after a change.

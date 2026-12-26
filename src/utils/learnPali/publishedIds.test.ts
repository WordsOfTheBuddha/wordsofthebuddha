import assert from "node:assert/strict";
import { test } from "node:test";
import file from "../../data/learnPali/publishedIds.json";
import { PLACES, WRITTEN_PLACES } from "../../data/learnPali/places";
import { idProblems, idsToday, type PublishedIds } from "./publishedIds";
import { RENAMED, withPresentIds, type IdKind, type RenamedIds } from "./renamedIds";

const list = file as PublishedIds;
const none: RenamedIds = { passages: {}, parts: {}, answers: {}, groves: {}, guides: {}, rules: {}, readings: {}, items: {} };

test("every id that learners may have saved is still there, renamed or retired", () => {
	assert.deepEqual(idProblems(list, RENAMED), []);
	for (const [kind, ids] of Object.entries(idsToday())) assert.ok(ids.length, kind);
});

test("a draft’s ids can still change, and are asked for once it is released", () => {
	const drafts = WRITTEN_PLACES.filter(({ draft }) => draft);
	const today = idsToday();
	for (const draft of drafts) {
		const released = idsToday([...PLACES, draft]);
		const joining = Object.entries(released).flatMap(([kind, ids]) =>
			ids.filter((id) => !today[kind as IdKind].includes(id)).map((id) => ({ kind: kind as IdKind, id })),
		);
		const kinds = new Set(joining.map(({ kind }) => kind));
		for (const kind of ["passages", "answers", "groves", "guides", "rules", "readings"] as const) assert.ok(kinds.has(kind), `${draft.id}: ${kind}`);
		for (const { kind, id } of joining) assert.ok(!list.published[kind].includes(id), `${kind}: ${id}`);
		const problems = idProblems(list, RENAMED, released);
		for (const { id } of joining) assert.ok(problems.some((problem) => problem.includes(`“${id}” is new`)), id);
	}
});

test("an id that disappears is noticed", () => {
	const today = idsToday();
	const without = { ...today, passages: today.passages.filter((id) => id !== "dukkha-in-brief") };
	const about = (renamed: RenamedIds, retired = {}) => idProblems({ ...list, retired }, renamed, without).filter((one) => one.startsWith("passages"));
	assert.match(about(none).join(), /“dukkha-in-brief” was published and is gone/);
	assert.match(about({ ...none, passages: { "dukkha-in-brief": "nowhere" } }).join(), /which doesn’t exist/);
	assert.deepEqual(about({ ...none, passages: { "dukkha-in-brief": "older", older: "craving-arising" } }), []);
	assert.deepEqual(about(none, { passages: { "dukkha-in-brief": "Joined with another." } }), []);
	assert.match(idProblems({ ...list, published: { ...list.published, groves: [] } }, none).join(), /is new. Run yarn course:ids/);
});

test("progress moves from an old id to the new one, everywhere it is saved", () => {
	const ids: RenamedIds = {
		passages: { "p-old": "p-mid", "p-mid": "p" },
		parts: { "p/a-old": "a" },
		answers: { "p-old-own": "p-own" },
		groves: { "park-old": "park" },
		guides: { "g-old": "g" },
		rules: { "r-old": "r" },
		readings: { "read-old": "read" },
		items: { "seat-old": "seat", "tree-old": "tree-sal", "gate-old": "gate" },
	};
	const at = (names: string) => {
		const [p, part, own, park, g, r, read, seat, kind, gate] = names.split(" ");
		return {
			seeds: { [p]: { recalls: 2, parts: { [part]: 1, b: 2 } }, other: { recalls: 1 } },
			grammarGuides: { [g]: { viewed: true } },
			grammarRules: { [r]: { misses: 1 } },
			readings: { [read]: 3 },
			words: { [own]: { text: "hi", at: 4 } },
			grove: {
				trees: { [p]: { kind, at: 5 } },
				things: { [park]: { [seat]: { at: 6 }, [`${seat}#2`]: { at: 7 } } },
				quests: { [park]: 8 },
				kept: { [seat]: 9, [`${park}/${gate}`]: 10 },
			},
		};
	};
	const present = at("p a p-own park g r read seat sal gate");
	assert.deepEqual(withPresentIds(at("p-old a-old p-old-own park-old g-old r-old read-old seat-old old gate-old"), ids), present);
	assert.deepEqual(withPresentIds(present, ids), present, "and only once");
	const both = { seeds: { "p-old": { recalls: 1, steps: { own: 1 } }, p: { recalls: 4 } } };
	assert.deepEqual(withPresentIds(both, ids).seeds, { p: { recalls: 4, steps: { own: 1 } } }, "the new id's own record counts");
});

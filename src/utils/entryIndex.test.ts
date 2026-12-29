import assert from "node:assert/strict";
import { test } from "node:test";
import type { EncyclopediaEntry } from "../types/encyclopedia";
import { personPageOfGloss } from "./encyclopedia";
import {
	entryIndexHref,
	entryIndexQueryFromParams,
	queryEntryIndex,
	renderIndexControls,
	renderIndexList,
	type EntryIndexData,
} from "./entryIndexList";

const DATA: EntryIndexData = {
	pages: [
		{ slug: "craving", title: "Craving", kind: "quality", side: "dark", names: ["taṇha"], discourses: 114, about: "Thirst <b>" },
		{ slug: "jhana", title: "Jhāna", kind: "topic", names: [], discourses: 40, about: "" },
		{ slug: "ananda", title: "Venerable Ānanda", kind: "person", names: [], discourses: 165, about: "" },
		{ slug: "abyss", title: "Abyss", kind: "simile", names: [], discourses: 1, about: "" },
	],
	glossTexts: { tanha: "wanting, thirst" },
	glosses: [
		["samaya", "samaya", "occasion", 5, ""],
		["tanha", "taṇha", "craving", 223, "craving"],
	],
};
const view = (search: string) =>
	queryEntryIndex(entryIndexQueryFromParams(new URLSearchParams(search)), DATA);
const titles = (search: string) => view(search).rows.map((row) => row.title);

test("opens on qualities and topics, from A to Z", () => {
	assert.deepEqual(titles(""), ["Craving", "Jhāna"]);
	assert.deepEqual(view("").counts, { theme: 2, person: 1, simile: 1, word: 2 });
});

test("words open on the most used, and link to their page", () => {
	const { rows } = view("kind=word");
	assert.deepEqual(rows.map((row) => row.title), ["taṇha", "samaya"]);
	assert.deepEqual(rows[0]!.see, { title: "Craving", href: "/on/craving" });
	assert.equal(rows[0]!.about, "craving: wanting, thirst");
});

test("addresses from before still open the view they asked for", () => {
	assert.equal(view("q=samaya").kind, "word");
	assert.deepEqual(titles("q=samaya"), ["samaya"]);
	assert.equal(view("letter=s").kind, "word");
	assert.equal(view("kind=term").kind, "word");
	assert.equal(view("kind=gloss").kind, "word");
	assert.equal(view("kind=quality&q=tanha").rows[0]!.title, "Craving");
	assert.equal(view("kind=person").rows[0]!.title, "Venerable Ānanda");
	assert.equal(view("kind=nonsense&page=99&letter=%3C").rows.length > 0, true);
});

test("persons file under their name, not their title", () => {
	assert.deepEqual(view("kind=person").letters, ["a"]);
});

test("a view's address leads back to the same view", () => {
	for (const search of ["", "side=dark", "kind=word", "kind=word&letter=s", "kind=theme&q=crav"]) {
		const first = view(search);
		const again = view(entryIndexHref(first).split("#")[0]!.split("?")[1] ?? "");
		assert.deepEqual(again, first);
	}
});

test("bright and dark can be listed apart, and each row says which it is", () => {
	assert.deepEqual(view("").sides, { bright: 0, dark: 1 });
	assert.deepEqual(titles("side=dark"), ["Craving"]);
	assert.deepEqual(view("side=dark").letters, ["c"]);
	assert.deepEqual(titles("side=bright"), []);
	assert.equal(view("kind=person&side=dark").side, undefined);
	const list = renderIndexList(view(""));
	assert.equal(list.match(/side-mark--dark/g)?.length, 1);
	assert.ok(!renderIndexControls(view("kind=person")).includes("index-sides"));
});

test("markup escapes what the reader typed and what the data holds", () => {
	const none = view("kind=theme&q=%22%3E%3Cscript%3E");
	const html = renderIndexControls(none) + renderIndexList(none) + renderIndexList(view(""));
	assert.ok(!html.includes("<script>") && !html.includes("<b>"));
	assert.ok(renderIndexList(view("kind=person&q=samaya")).includes("1 in Words"));
});

test("only a person gloss with no text and one person leads to the person", () => {
	const entry = (related: string[], gloss?: string) =>
		({
			norm: "x",
			kind: "person",
			related: related.map((slug) => ({ slug, kind: "person", title: slug })),
			items: [{ id: "a", ...(gloss ? { gloss } : {}) }],
		}) as unknown as EncyclopediaEntry;
	assert.equal(personPageOfGloss(entry(["abhijika"])), "abhijika");
	assert.equal(personPageOfGloss(entry(["ajita", "wanderer-ajita"])), null);
	assert.equal(personPageOfGloss(entry(["ananda"], "the attendant")), null);
});

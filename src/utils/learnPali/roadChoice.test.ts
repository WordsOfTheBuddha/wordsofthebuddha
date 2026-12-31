import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { QUIET_LINES, ROAD_MEETINGS } from "../../data/learnPali/roadMeetings";
import { WRITTEN_PLACES } from "../../data/learnPali/places";
import { emptyGrove, mergeGroves, sanitizeGrove } from "./groveState";
import { FOLK } from "./groveFolk";
import type { SeedProgress } from "./progress";
import { mainMeeting, meetingOn } from "./roadChoice";

const PASSAGES = new Set(WRITTEN_PLACES.flatMap(({ seedIds }) => seedIds));
/** As it is saved: a passage that was never begun is not there. */
const learned = (...ids: string[]) =>
	Object.fromEntries(ids.map((id) => [id, { plantedAt: 1, learnedAt: 2 } as SeedProgress]));
const all = learned(...PASSAGES);
const none = learned();

test("the first walk on a road brings its main meeting, and it never comes back", () => {
	for (const [to, id] of [["gaya", "thirty-friends"], ["kesamutta", "ox-and-dog"]]) {
		assert.equal(meetingOn("deer-park", to, {}, none)?.id, id);
		assert.equal(meetingOn(to, "deer-park", {}, none)?.id, id, "also when that road is first walked the other way");
		for (let i = 0; i < 40; i++) assert.notEqual(meetingOn("deer-park", to, { [id]: 1 }, all, () => 0.4 + i / 70)?.id, id);
	}
	assert.equal(mainMeeting("kesamutta", "gaya", {}), undefined);
});

test("what the learner knows decides who can come", () => {
	const met = { "thirty-friends": 1 };
	assert.equal(meetingOn("deer-park", "gaya", met, none, () => 0.99), null);
	const begun = { "safe-refuge": { ...all["safe-refuge"], learnedAt: undefined } };
	assert.equal(meetingOn("deer-park", "gaya", met, begun, () => 0.99), null, "begun is not learned");
	const only = (known: string) => meetingOn("deer-park", "gaya", met, learned(known), () => 0.5)?.id;
	assert.equal(only("safe-refuge"), "tapussa-bhallika");
	assert.equal(only("the-deathless"), "upaka");
	assert.equal(meetingOn("deer-park", "kesamutta", { "ox-and-dog": 1 }, learned("safe-refuge"), () => 0.5), null, "the merchants belong to the other road");
});

test("some walks are quiet, and all are once everyone has been met", () => {
	assert.equal(meetingOn("deer-park", "gaya", { "thirty-friends": 1 }, all, () => 0.1), null);
	const met: Record<string, number> = {};
	for (let i = 0; i < 40; i++) {
		const next = meetingOn("deer-park", "gaya", met, all, () => 0.5);
		if (!next) break;
		assert.ok(!met[next.id], `${next.id} came twice`);
		met[next.id] = 1;
	}
	assert.equal(meetingOn("deer-park", "gaya", met, all, () => 0.9), null);
	assert.equal(Object.keys(met).length, ROAD_MEETINGS.filter(({ road }) => !road || road.includes("gaya")).length);
});

test("the meetings are complete", () => {
	const ids = ROAD_MEETINGS.map(({ id }) => id);
	assert.equal(new Set(ids).size, ids.length);
	for (const { id, road, knows = [], folk, answers, words, more } of ROAD_MEETINGS) {
		for (const end of road ?? []) assert.ok(WRITTEN_PLACES.some((place) => place.id === end), `${id}: ${end}`);
		for (const seed of knows) assert.ok(PASSAGES.has(seed), `${id}: ${seed}`);
		assert.ok(FOLK[folk].length, id);
		assert.ok(words.title && (answers ? !more.title : more.title), id);
		if (answers) assert.equal(answers.filter(({ right }) => right).length, 1, id);
	}
});

test("every quote is in the discourse it names", () => {
	const plain = (id: string) => {
		const folder = id.match(/^[a-z]+/)?.[0];
		const file = new URL(`../../content/en/${folder}/${id}.mdx`, import.meta.url);
		assert.ok(existsSync(file), id);
		return readFileSync(file, "utf8").replace(/\|([^|]*?)::[^|]*\|/g, "$1").replace(/\s+/g, " ");
	};
	const quotes = ROAD_MEETINGS.flatMap(({ words, more }) => [words, more]).concat(QUIET_LINES.map((line) => ({ title: "", ...line })));
	for (const { quote, source } of quotes) {
		const text = plain(source.suttaId);
		if (quote) assert.ok(text.includes(quote), `${source.label}: ${quote}`);
	}
});

test("who was met is saved, and joined from two devices", () => {
	const known = { seed: () => true, place: () => true, learnedIn: () => 0, saidAt: undefined };
	const saved = sanitizeGrove({ ...emptyGrove(), met: { upaka: 5, "someone-new": 7, "Bad Name": 1, late: "x" } }, known);
	assert.deepEqual(saved.met, { upaka: 5, "someone-new": 7 });
	assert.deepEqual(sanitizeGrove({ trees: {} }, known).met, {});
	assert.deepEqual(mergeGroves(saved, { ...emptyGrove(), met: { upaka: 3 } }).met, { upaka: 3, "someone-new": 7 });
});

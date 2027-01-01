import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { QUIET_LINES, ROAD_MEETINGS } from "../../data/learnPali/roadMeetings";
import { getSeed } from "../../data/learnPali";
import { WRITTEN_PLACES } from "../../data/learnPali/places";
import { emptyGrove, mergeGroves, sanitizeGrove } from "./groveState";
import { FOLK } from "./groveFolk";
import { PICTURE_IDS } from "./roadPictures";
import type { SeedProgress } from "./progress";
import { mainMeeting, meetingOn } from "./roadChoice";

const PASSAGES = new Set(WRITTEN_PLACES.flatMap(({ seedIds }) => seedIds));
/** As it is saved: a passage that was never begun is not there. */
const learned = (...ids: string[]) =>
	Object.fromEntries(ids.map((id) => [id, { plantedAt: 1, learnedAt: 2 } as SeedProgress]));
const was = (met: Record<string, number> = {}, missed: Record<string, number> = {}) => ({ met, missed });
const all = learned(...PASSAGES);
const none = learned();

test("the first walk on a road brings its main meeting, and it never comes back", () => {
	for (const [to, id] of [["gaya", "thirty-friends"], ["kesamutta", "ox-and-dog"]]) {
		assert.equal(meetingOn("deer-park", to, was(), none)?.id, id);
		assert.equal(meetingOn(to, "deer-park", was(), none)?.id, id, "also when that road is first walked the other way");
		for (let i = 0; i < 40; i++) assert.notEqual(meetingOn("deer-park", to, was({ [id]: 1 }), all, () => 0.4 + i / 70)?.id, id);
	}
	assert.equal(mainMeeting("kesamutta", "gaya", {}), undefined);
});

test("what the learner knows decides who can come", () => {
	const met = was({ "thirty-friends": 1 });
	assert.equal(meetingOn("deer-park", "gaya", met, none, () => 0.99), null);
	const begun = { "safe-refuge": { ...all["safe-refuge"], learnedAt: undefined } };
	assert.equal(meetingOn("deer-park", "gaya", met, begun, () => 0.99), null, "begun is not learned");
	const only = (known: string) => meetingOn("deer-park", "gaya", met, learned(known), () => 0.5)?.id;
	assert.equal(only("safe-refuge"), "tapussa-bhallika");
	assert.equal(only("the-deathless"), "upaka");
	assert.equal(meetingOn("deer-park", "kesamutta", was({ "ox-and-dog": 1 }), learned("safe-refuge"), () => 0.5), null, "the merchants belong to the other road");
});

test("some walks are quiet, and all are once everyone has been met", () => {
	assert.equal(meetingOn("deer-park", "gaya", was({ "thirty-friends": 1 }), all, () => 0.1), null);
	const met: Record<string, number> = {};
	for (let i = 0; i < 80; i++) {
		const next = meetingOn("deer-park", "gaya", was(met), all, () => 0.5);
		if (!next) break;
		assert.ok(!met[next.id], `${next.id} came twice`);
		met[next.id] = 1;
	}
	assert.equal(meetingOn("deer-park", "gaya", was(met), all, () => 0.9), null);
	assert.equal(Object.keys(met).length, ROAD_MEETINGS.filter(({ road }) => !road || road.includes("gaya")).length);
});

test("a question answered wrongly comes back on the next walk, until it is answered right", () => {
	const met = { "ox-and-dog": 1, "thirty-friends": 1 };
	for (const { id, near, answers, gap } of ROAD_MEETINGS) {
		if (!answers && !gap) continue;
		const to = near ?? "kesamutta";
		for (const luck of [0, 0.5, 0.99]) assert.equal(meetingOn("deer-park", to, was(met, { [id]: 5 }), all, () => luck)?.id, id, "never a quiet road, nor someone new");
		assert.notEqual(meetingOn("deer-park", to, was({ ...met, [id]: 9 }, { [id]: 5 }), all, () => 0.5)?.id, id);
	}
	const two = { "ending-aversion": 9, "wanderers-purpose": 4 };
	assert.equal(meetingOn("deer-park", "gaya", was(met, two), all, () => 0)?.id, "wanderers-purpose", "the one that waited longest");
	assert.equal(meetingOn("deer-park", "gaya", was({}, two), all)?.id, "thirty-friends", "the main meeting still comes first");
	assert.notEqual(meetingOn("deer-park", "kesamutta", was(met, { "bathing-in-winter": 1 }), all, () => 0.5)?.id, "bathing-in-winter", "only by Gayā");
});

test("there is a question for whoever knows only the four truths, and more for each grove", () => {
	const met = was({ "ox-and-dog": 1, "thirty-friends": 1 });
	const asked = (to: string, seeds: typeof all) => {
		const found = new Set<string>();
		for (let i = 0; i < 100; i++) found.add(meetingOn("deer-park", to, met, seeds, () => 0.4 + (i / 100) * 0.599)?.id ?? "");
		return ROAD_MEETINGS.filter(({ id, answers }) => answers && found.has(id)).length;
	};
	const four = learned("dukkha-in-brief", "craving-arising", "cessation-truth", "eightfold-path");
	assert.ok(asked("gaya", four) >= 2);
	for (const place of WRITTEN_PLACES) {
		const own = ROAD_MEETINGS.filter(({ answers, knows = [] }) => answers && knows.some((id) => place.seedIds.includes(id)));
		assert.ok(own.length >= 3, `${place.id}: ${own.length}`);
	}
});

test("the meetings are complete", () => {
	const ids = ROAD_MEETINGS.map(({ id }) => id);
	assert.equal(new Set(ids).size, ids.length);
	for (const { id, road, near, knows = [], folk, answers, opens, story, gap } of ROAD_MEETINGS) {
		for (const end of [...(road ?? []), ...(near ? [near] : [])]) assert.ok(WRITTEN_PLACES.some((place) => place.id === end), `${id}: ${end}`);
		for (const seed of knows) assert.ok(PASSAGES.has(seed), `${id}: ${seed}`);
		assert.ok(FOLK[folk].length, id);
		assert.ok(opens.title && story.length, id);
		// After a question, the first picture is named by what was answered.
		story.forEach(({ title, picture }, i) => {
			assert.equal(Boolean(title), Boolean(i || !answers), `${id}: ${i}`);
			assert.ok(PICTURE_IDS.includes(picture), picture);
		});
		for (const choices of [answers, gap?.answers]) if (choices) assert.equal(choices.filter(({ right }) => right).length, 1, id);
	}
	const used = new Set<string>(ROAD_MEETINGS.flatMap(({ story }) => story.map(({ picture }) => picture)));
	assert.deepEqual(PICTURE_IDS.filter((id) => !used.has(id)), []);
});

const read = (language: "en" | "pli", id: string) => {
	const folder = id.match(/^[a-z]+/)?.[0];
	const file = new URL(`../../content/${language}/${folder}/${id}.${language === "en" ? "mdx" : "md"}`, import.meta.url);
	assert.ok(existsSync(file), id);
	return readFileSync(file, "utf8").replace(/\|([^|]*?)::[^|]*\|/g, "$1").replace(/\s+/g, " ");
};

test("every quote is in the discourse it names", () => {
	const quotes = [
		...ROAD_MEETINGS.flatMap(({ opens, story, source }) => [opens, ...story].map(({ quote }) => ({ quote, source }))),
		...QUIET_LINES,
	];
	for (const { quote, source } of quotes) {
		if (quote) assert.ok(read("en", source.suttaId).includes(quote), `${source.label}: ${quote}`);
	}
});

test("the Pāli on the road is in its discourse, and nearly all of it is known", () => {
	for (const { id, story, source, gap, knows = [] } of ROAD_MEETINGS) {
		const text = read("pli", source.suttaId).toLowerCase();
		for (const { pali } of story) {
			if (pali?.line) assert.ok(text.includes(pali.line), `${id}: ${pali.line}`);
			if (pali?.seed) assert.ok(getSeed(pali.seed)?.pali.includes(pali.line ?? "?"), `${id}: ${pali.seed}`);
		}
		const isNew = story.reduce((sum, { pali }) => sum + (pali?.isNew ?? 0), 0);
		assert.ok(isNew <= 2, `${id} brings ${isNew} new words`);
		if (!gap) continue;
		const word = gap.answers.find(({ right }) => right)?.text;
		assert.equal(getSeed(gap.seed)?.pali, `${gap.before} ${word} ${gap.after}`);
		assert.equal(getSeed(gap.seed)?.english, gap.meaning);
		assert.ok(knows.includes(gap.seed), "only a line the learner knows is asked for");
	}
});

test("who was met is saved, and joined from two devices", () => {
	const known = { seed: () => true, place: () => true, learnedIn: () => 0, saidAt: undefined };
	const saved = sanitizeGrove({ ...emptyGrove(), met: { upaka: 5, "someone-new": 7, "Bad Name": 1, late: "x" } }, known);
	assert.deepEqual(saved.met, { upaka: 5, "someone-new": 7 });
	assert.deepEqual(sanitizeGrove({ trees: {} }, known).met, {});
	assert.deepEqual(mergeGroves(saved, { ...emptyGrove(), met: { upaka: 3 } }).met, { upaka: 3, "someone-new": 7 });
	const missed = sanitizeGrove({ ...emptyGrove(), missed: { upaka: 5, "Bad Name": 1, late: "x" } }, known);
	assert.deepEqual(missed.missed, { upaka: 5 });
	assert.deepEqual(mergeGroves(missed, { ...emptyGrove(), missed: { upaka: 8 } }).missed, { upaka: 8 });
});

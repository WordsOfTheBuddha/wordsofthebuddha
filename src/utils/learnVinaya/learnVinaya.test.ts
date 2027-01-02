import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { MIXED, PLAN, SECTIONS } from "../../data/learnVinaya/lessons";
import type { Question, Step } from "../../data/learnVinaya/types";
import WORDS from "../../data/learnVinaya/words.json";
import { formKey } from "../padadipa/entries";
import { formsOf } from "../padadipa/wordFiles";
import { byReference, parsePassage } from "./passages";
import {
	FLOW,
	LESSONS,
	answerReview,
	dayAfter,
	dueLessons,
	finishPart,
	isHeld,
	newProgress,
	nextPart,
	pickMixed,
	readProgress,
	readyMixed,
	stepFor,
} from "./progress";
import { paliOf, wordsIn } from "./words";

const FOLDER = "src/content/vinaya";
const PASSAGES = new Map(
	readdirSync(FOLDER).map((file) => {
		const id = file.replace(/\.md$/, "");
		return [id, parsePassage(id, readFileSync(`${FOLDER}/${file}`, "utf8"))] as const;
	}),
);
const steps: Step[] = FLOW.flatMap((part) => part.steps);
const questions: Question[] = [
	...steps.filter((step): step is Question => step.kind !== "read"),
	...LESSONS.flatMap(({ reviews }) => reviews),
	...MIXED,
];

test("a quoted passage has the words of this site's page", () => {
	const plain = (text: string) =>
		text
			.replace(/\|([^|]*?)::[^|]*\|/g, "$1")
			// A quote inside a longer one has other marks than the same words alone.
			.replace(/[*_“”‘’]/g, "")
			.replace(/\s+/g, " ");
	for (const { id, site, english } of PASSAGES.values()) {
		if (!site) continue;
		const book = site.match(/^[a-z]+/)![0];
		const folder = `src/content/en/${book}`;
		const direct = `${folder}/${site}.mdx`;
		const file = existsSync(direct) ? direct : `${folder}/${site.split(".")[0]}/${site}.mdx`;
		const page = plain(readFileSync(file, "utf8"));
		for (const paragraph of english) {
			for (const part of plain(paragraph).split("…").map((piece) => piece.trim()).filter(Boolean)) {
				assert.ok(page.includes(part), `${id}: not on ${site}: ${part.slice(0, 80)}`);
			}
		}
	}
});

test("a draft says where its Pāli stands", () => {
	for (const { id, site, source } of PASSAGES.values()) assert.ok(site || source, id);
});

test("chapters come first, and then the rules in the order of their recitation", () => {
	const sorted = [...PASSAGES.values()].filter(({ site }) => !site?.startsWith("ud") && !site?.startsWith("sn")).sort(byReference);
	const books = [...new Set(sorted.map(({ ref }) => ref.split(" ")[0]))];
	assert.deepEqual(books, ["Kd", "Pm", "Pj", "Ss", "Ay", "Np", "Pc", "Pd", "Sk", "As"]);
});

test("a paragraph without its Pāli is refused", () => {
	const front = '---\nref: Kd 1:1\ntitle: "A"\n---\n\n';
	assert.equal(parsePassage("a", `${front}One.\n\n> Eka.\n`).pali[0], "Eka.");
	assert.throws(() => parsePassage("a", `${front}One.\n\nTwo.\n\n> Dve.\n`));
	assert.throws(() => parsePassage("a", `${front}One.\n`));
});

test("every passage, paragraph and picture that a lesson names is there", () => {
	const check = (id: string, at: number) => assert.ok(PASSAGES.get(id)?.english[at], `${id}, paragraph ${at}`);
	for (const step of steps) {
		if (step.kind !== "read") continue;
		step.from?.[1].forEach((at) => check(step.from![0], at));
		if (step.picture) assert.ok(existsSync(`public/images/learn-vinaya/story-${step.picture.story}.webp`));
	}
	for (const { see } of questions) if (see) check(...see);
	for (const { essay } of SECTIONS) for (const { see } of essay.points) check(...see);
	for (const { picture: [name, first], lessons } of SECTIONS) {
		for (let i = first; i <= first + lessons.length; i++) assert.ok(existsSync(`public/images/learn-vinaya/${name}-${i}.webp`), `${name} ${i}`);
	}
});

test("every question can be answered, and says why", () => {
	for (const question of questions) {
		if (question.kind === "own") {
			assert.ok(question.points.length && question.example, question.ask);
			continue;
		}
		assert.ok(question.why, question.ask);
		if (question.kind === "pick") {
			const options = [question.answer, ...question.others];
			assert.ok(options.length >= 3, question.ask);
			assert.equal(new Set(options).size, options.length, question.ask);
		}
		if (question.kind === "multi") {
			assert.ok(question.options.some(([, right]) => right), question.ask);
			assert.ok(question.options.some(([, right]) => !right), question.ask);
		}
		if (question.kind === "order") assert.equal(new Set(question.items).size, question.items.length);
	}
});

test("a question rests on something that was shown before it", () => {
	const shown = new Set<string>();
	for (const part of FLOW) {
		for (const step of part.steps) {
			if (step.kind === "read") step.from?.[1].forEach((at) => shown.add(`${step.from![0]} ${at}`));
			else if (step.see) assert.ok(shown.has(step.see.join(" ")), `${part.id}: ${step.ask}`);
		}
		if ("reviews" in part) {
			for (const { see, ask } of part.reviews) if (see) assert.ok(shown.has(see.join(" ")), `${part.id}: ${ask}`);
		}
	}
});

test("ids are used once, and what they point to exists", () => {
	const ids = [...FLOW, ...SECTIONS.map(({ essay }) => essay)].map(({ id }) => id);
	assert.equal(new Set(ids).size, ids.length);
	const lessons = new Set(LESSONS.map(({ id }) => id));
	for (const { later } of LESSONS) if (later) assert.ok(lessons.has(later.lesson));
	for (const { needs } of MIXED) for (const id of needs) assert.ok(lessons.has(id), id);
	assert.equal(new Set(MIXED.map(({ id }) => id)).size, MIXED.length);
	SECTIONS.forEach(({ title, lessons }, i) => {
		assert.equal(PLAN[i].title, title);
		assert.ok(lessons.length <= PLAN[i].lessons);
	});
});

test("a finished lesson comes back after 1, 3 and 7 days, and then rests", () => {
	const progress = newProgress();
	const [lesson] = LESSONS;
	let now = new Date(2027, 0, 1, 22).getTime();
	finishPart(progress, lesson, now);
	assert.equal(nextPart(progress), FLOW[1]);
	assert.deepEqual(dueLessons(progress, now), []);
	now = dayAfter(now, 1);
	assert.deepEqual(dueLessons(progress, now), [lesson]);

	answerReview(progress, lesson.id, false, now);
	assert.equal(isHeld(progress, lesson.id), false);
	assert.equal(progress.reviews[lesson.id].due, dayAfter(now, 1));
	for (const days of [3, 7]) {
		answerReview(progress, lesson.id, true, now);
		assert.equal(progress.reviews[lesson.id].due, dayAfter(now, days));
		assert.ok(isHeld(progress, lesson.id));
	}
	answerReview(progress, lesson.id, true, now);
	assert.deepEqual(dueLessons(progress, dayAfter(now, 400)), []);
	assert.equal(progress.reviews[lesson.id].seen, 4);
});

test("mixed questions wait for their lessons, and a missed one comes first", () => {
	const progress = newProgress();
	assert.deepEqual(readyMixed(progress), []);
	for (const { id } of LESSONS) progress.done[id] = 1;
	assert.equal(readyMixed(progress).length, MIXED.length);
	MIXED.forEach(({ id }, i) => (progress.mixed[id] = { at: 100 + i, right: i !== 7 }));
	delete progress.mixed[MIXED[9].id];
	assert.deepEqual(
		pickMixed(progress, 3).map(({ id }) => id),
		[MIXED[7].id, MIXED[9].id, MIXED[0].id],
	);
});

test("a skipped lesson isn't asked about", () => {
	const step = steps.find(({ without }) => without)!;
	const progress = newProgress();
	assert.equal(stepFor(progress, step), step);
	progress.skipped[step.without!.lesson] = 1;
	assert.notDeepEqual(stepFor(progress, step), step);
	progress.done[step.without!.lesson] = 1;
	assert.equal(stepFor(progress, step), step);
});

test("saved progress survives a round trip, and damage is left out", () => {
	const progress = newProgress();
	finishPart(progress, LESSONS[0], 1000);
	progress.own["a1.1"] = "My answer";
	progress.current = { id: "a2", step: 2, missed: [1] };
	assert.deepEqual(readProgress(JSON.stringify(progress)), progress);
	for (const bad of [null, "", "{", "[]", "7"]) assert.deepEqual(readProgress(bad), newProgress());
	assert.deepEqual(readProgress('{"done":{"a1":"x","a2":5},"reviews":{"a2":{"due":1}},"current":{"id":3}}').done, { a2: 5 });
});

test("the course and its drafts stay out of search, the sitemap and the learn page", () => {
	for (const file of ["src/pages/learn.astro", "src/pages/sitemap.xml.ts", "src/components/Navbar.astro"]) {
		assert.ok(!readFileSync(file, "utf8").includes("learn/vinaya"), file);
	}
	for (const page of ["vinaya.astro", "vinaya/text/index.astro", "vinaya/text/[id].astro"]) {
		assert.ok(readFileSync(`src/pages/learn/${page}`, "utf8").includes('robots="noindex, nofollow"'), page);
	}
	// The search index, routes, counts, suggestions and the AI catalogue are all built from src/content/en.
	assert.ok(!existsSync("src/content/en/vinaya"));
});

test("every Pāli word of the passages has a sense, or an entry that fits", () => {
	const words = new Set<string>();
	const places = new Map<string, number>();
	const without = new Set<string>();
	const entries = entryForms();
	for (const [id, { pali }] of PASSAGES) {
		pali.forEach((text, at) => {
			for (const { form, said } of wordsIn(id, at, text)) {
				words.add(form);
				const nth = (places.get(`${form} ${id}.${at}`) ?? 0) + 1;
				places.set(`${form} ${id}.${at}`, nth);
				if (!said && !entries.has(form)) without.add(form);
				if (said) assert.ok(said.here.trim() && !said.here.includes("  "), form);
			}
			assert.equal(paliOf(PASSAGES.get(id)!, at).replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)), text);
		});
	}
	assert.deepEqual([...without], []);
	for (const form of Object.keys(WORDS.words)) assert.ok(words.has(form), `${form} is in no passage`);
	for (const [form, rows] of Object.entries(WORDS.places)) {
		assert.ok(form in WORDS.words, `${form} has no usual sense`);
		for (const place of Object.keys(rows)) {
			const [paragraph, nth = "1"] = place.split("#");
			assert.ok((places.get(`${form} ${paragraph}`) ?? 0) >= Number(nth), `${form} isn't in ${place}`);
		}
	}
});

/** The forms that the written entries of Padadīpa answer by themselves. */
function entryForms(): Set<string> {
	const folder = "src/data/padadipa";
	const files = readdirSync(folder).filter((name) => /^(pilot|batch-.+)\.json$/.test(name));
	return new Set(
		files.flatMap((name) =>
			[...formsOf(JSON.parse(readFileSync(`${folder}/${name}`, "utf8")))].flatMap(([id, forms]) => [formKey(id), ...forms]),
		),
	);
}

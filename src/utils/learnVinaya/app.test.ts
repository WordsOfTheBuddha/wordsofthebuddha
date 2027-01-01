/** Plays the whole course in a simulated page, once answering well and once badly. */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { MIXED, SECTIONS } from "../../data/learnVinaya/lessons";
import type { Question, Step } from "../../data/learnVinaya/types";
import { startLearnVinaya, testingFrom } from "./app";
import { parsePassage } from "./passages";
import { FLOW, LESSONS, PROGRESS_KEY, dayAfter, isLesson, type Playable } from "./progress";

const FOLDER = "src/content/vinaya";
const PASSAGES = readdirSync(FOLDER).map((file) =>
	parsePassage(file.replace(/\.md$/, ""), readFileSync(`${FOLDER}/${file}`, "utf8")),
);
const passage = (id: string) => PASSAGES.find((each) => each.id === id)!;

function open(now: number, saved: string | null = null, address = "") {
	const { window } = new JSDOM('<div class="learn-vinaya" id="root"></div>', { url: "https://example.test/learn/vinaya" });
	window.scrollTo = () => {};
	window.HTMLDialogElement.prototype.show = function () {
		this.setAttribute("open", "");
	};
	window.HTMLDialogElement.prototype.close = function () {
		this.removeAttribute("open");
	};
	Object.assign(globalThis, { window, document: window.document, Node: window.Node });
	Object.defineProperty(globalThis, "localStorage", { value: window.localStorage, configurable: true });
	if (saved) window.localStorage.setItem(PROGRESS_KEY, saved);
	Date.now = () => now;

	const root = window.document.getElementById("root")!;
	startLearnVinaya(root, PASSAGES, testingFrom(address));
	const page = () => root.querySelector<HTMLElement>(".lv-page:not([hidden])")!;
	const buttons = (within: Element = page()) => [...within.querySelectorAll("button")];
	return {
		root,
		page,
		sheet: root.querySelector("dialog")!,
		title: () => page().querySelector("h1")!.textContent,
		has: (label: string) => buttons().some((button) => button.textContent!.startsWith(label)),
		tap(label: string, within?: Element) {
			const button = buttons(within).find((each) => each.textContent!.startsWith(label) && !each.disabled);
			assert.ok(button, `no button “${label}” on “${page().querySelector("h1")?.textContent}”`);
			button.click();
		},
		store: window.localStorage,
		saved: () => window.localStorage.getItem(PROGRESS_KEY)!,
	};
}
type Page = ReturnType<typeof open>;

function arrange({ page }: Page, items: string[]): void {
	const rows = () => [...page().querySelectorAll<HTMLElement>(".lv-order li")];
	items.forEach((item, i) => {
		for (let at = rows().findIndex((row) => row.dataset.item === item); at > i; at--) {
			rows()[at].querySelectorAll("button")[0].click();
		}
	});
	assert.deepEqual(rows().map((row) => row.dataset.item), items);
}

function answer(at: Page, step: Step, well: boolean): void {
	if (step.kind === "read") {
		const shown = [...at.page().querySelectorAll(".lp-reader-paragraphs > div")].map((each) => [
			each.querySelector(".lp-reader-text")!.textContent,
			each.querySelector(".lp-reader-pali")!.textContent,
		]);
		const [id, paragraphs] = step.from ?? ["", []];
		assert.deepEqual(shown, paragraphs.map((i) => [passage(id).english[i], passage(id).pali[i]]));
		return at.tap("Continue");
	}
	assert.ok(at.page().textContent!.includes(step.ask), step.ask);
	if (step.kind === "own") {
		at.tap("Compare my answer");
		assert.ok(at.page().textContent!.includes(step.example));
		return at.tap("Continue");
	}
	if (step.kind === "pick") at.tap(well ? step.answer : step.others[0]);
	if (step.kind === "multi") {
		for (const [label, right] of step.options) if (right === well) at.tap(label);
		at.tap("Check");
	}
	if (step.kind === "order") {
		arrange(at, [...step.items].reverse());
		at.tap("Check the order");
		if (well) arrange(at, step.items);
		at.tap("Check the order");
		assert.deepEqual([...at.page().querySelectorAll(".lv-answer li")].map((row) => row.textContent), step.items);
	}
	const verdict = at.page().querySelector('.lv-box[role="status"]')!;
	assert.ok(verdict.textContent!.startsWith(well ? "Right." : "Not quite."), step.ask);
	if (step.see) {
		at.tap("Read it in");
		const marked = at.sheet.querySelectorAll(".lv-marked .lp-reader-text");
		assert.equal(marked.length, 1);
		assert.equal(marked[0].textContent, passage(step.see[0]).english[step.see[1]]);
		at.tap("Close", at.sheet);
	}
	at.tap("Continue");
}

/** Looks back through every earlier page, and returns. */
function pageBack(at: Page, part: Playable, upTo: number): void {
	const before = at.page();
	at.tap("← Back");
	for (let i = upTo - 1; i >= 0; i--) {
		assert.ok(at.page().textContent!.includes(`page ${i + 1} of ${upTo}`));
		assert.equal(at.title(), part.steps[i].heading);
		if (i) at.tap("← Earlier");
	}
	at.tap("Return to where you were");
	assert.equal(at.page(), before);
}

function playAll(at: Page, well: boolean): void {
	FLOW.forEach((part, n) => {
		at.tap(n ? (isLesson(part) ? "Next: " : "Look back at") : "Start: ");
		part.steps.forEach((step, i) => {
			assert.equal(at.title(), step.heading);
			if (i === part.steps.length - 1) pageBack(at, part, i);
			answer(at, step, well);
		});
		if (!well) {
			for (const step of part.steps) {
				if (step.kind === "read" || step.kind === "own") continue;
				assert.equal(at.title(), "Once more");
				answer(at, step, true);
			}
		}
		assert.match(at.title()!, isLesson(part) ? /is in the picture$/ : /^Section finished$/);
	});
	at.tap("Back to the start");
}

const START = new Date(2027, 0, 1, 19).getTime();
const reviewQuestions: Question[] = LESSONS.flatMap(({ reviews }) => reviews);

for (const well of [true, false]) {
	test(`the whole course can be played, answering ${well ? "well" : "badly"}`, () => {
		let at = open(START);
		playAll(at, well);
		assert.match(at.title()!, /^All \w+ sections are finished$/);
		assert.equal(at.root.querySelectorAll(".lv-number").length, LESSONS.length);
		at.root.querySelectorAll<HTMLElement>(".lv-number").forEach((number, i) => {
			number.click();
			assert.ok(at.sheet.textContent!.includes(LESSONS[i].cause));
			at.tap("Close", at.sheet);
		});

		const seen = new Set<string>();
		for (const days of well ? [1, 4, 11] : [1, 2]) {
			at = open(dayAfter(START, days), at.saved());
			assert.equal(at.title(), `${LESSONS.length} people are waiting`);
			at.tap("Answer them");
			for (const _ of LESSONS) {
				assert.equal(at.title(), "Someone has a question");
				const question = reviewQuestions.find(({ ask }) => at.page().textContent!.includes(ask))!;
				seen.add(question.ask);
				answer(at, question, well);
			}
			for (let i = 0; i < 2; i++) {
				assert.equal(at.title(), "Across the sections");
				answer(at, MIXED.find(({ ask }) => at.page().textContent!.includes(ask))!, well);
			}
			assert.equal(at.title(), "That was the mixed round");
			at.tap("Back to the start");
			assert.equal(at.root.querySelectorAll(".lv-number-held").length, well ? LESSONS.length : 0);
		}
		assert.equal(seen.size, reviewQuestions.length);
	});
}

test("a lesson left midway goes on from there", () => {
	let at = open(START);
	at.tap("Start: ");
	answer(at, FLOW[0].steps[0], true);
	at.tap("Leave the lesson");
	at = open(START, at.saved());
	at.tap("Go on with: ");
	assert.equal(at.title(), FLOW[0].steps[1].heading);
});

test("a testing link starts at any section, without touching the learner’s own progress", () => {
	for (const none of ["", "?section=0", "?section=99", "?section=x"]) assert.equal(testingFrom(none), null);
	assert.ok(!open(START).has("Testing menu"));
	SECTIONS.forEach(({ lessons }, i) => {
		const at = open(START, null, `?section=${i + 1}`);
		assert.equal(at.root.querySelectorAll(".lv-scene").length, i + 1);
		at.tap(`Start: ${lessons[0].title}`);
		assert.equal(at.saved(), null);
		assert.ok(at.store.getItem(`${PROGRESS_KEY}-section-${i + 1}`));
	});
});

test("the testing menu goes straight to any lesson, its cases, and the longer answers", () => {
	const at = open(START, null, "?test");
	const choose = (label: string) => {
		at.tap("Testing menu");
		at.tap(label, at.sheet);
		assert.ok(!at.sheet.open);
	};
	for (const part of [...FLOW].reverse()) {
		choose(isLesson(part) ? `${LESSONS.indexOf(part) + 1}. ${part.title}` : `Look back: ${part.title}`);
		assert.equal(at.title(), part.steps[0].heading);
		at.tap("Leave the lesson");
		assert.equal(at.root.querySelectorAll(".lv-number").length, LESSONS.filter((each) => FLOW.indexOf(each) < FLOW.indexOf(part)).length);
	}
	SECTIONS.forEach(({ lessons, essay }, i) => {
		for (const turn of [0, 1]) {
			at.tap("Testing menu");
			at.tap("The new cases of later days", at.sheet.querySelectorAll("details")[i]);
			for (const { reviews } of lessons) answer(at, reviews[turn % reviews.length], true);
		}
		choose(`The longer answer: ${essay.title}`);
		assert.equal(at.title(), essay.title);
	});
	choose(`All ${MIXED.length} questions`);
	for (const _ of MIXED) answer(at, MIXED.find(({ ask }) => at.page().textContent!.includes(ask))!, true);
	assert.equal(at.title(), "That was the mixed round");
	assert.equal(at.saved(), null);
});

test("the Pāli opens everywhere at once, and stays open", () => {
	let at = open(START);
	at.tap("Start: ");
	at.tap("Pāli");
	assert.ok(at.root.classList.contains("has-pali"));
	at = open(START, at.saved());
	assert.ok(at.root.classList.contains("has-pali"));
});

test("every Pāli word can be tapped, on the page and in a sheet over it", () => {
	const at = open(START, undefined, "?test");
	at.tap("Testing menu");
	at.tap("Close", at.sheet);
	const long = LESSONS.find(({ steps }) => steps[0].kind === "read" && steps[0].from && passage(steps[0].from[0]).english.length > steps[0].from[1].length)!;
	at.tap("Testing menu");
	at.tap(`${LESSONS.indexOf(long) + 1}. ${long.title}`, at.sheet);
	const words = (within: Element) => [...within.querySelectorAll(".lp-reader-pali .pali-word")];
	assert.ok(words(at.page()).length > 10);
	assert.ok(words(at.page()).some((word) => word.getAttribute("data-here")));
	at.tap("Read the parts left out");
	const view = at.page().parentElement!;
	assert.equal(view.getAttribute("aria-hidden"), "true");
	assert.ok(words(at.sheet).length > words(at.page()).length);
	document.dispatchEvent(new (window as unknown as typeof globalThis).KeyboardEvent("keydown", { key: "Escape" }));
	assert.equal(at.sheet.hasAttribute("open"), false);
	assert.equal(view.hasAttribute("aria-hidden"), false);
});

test("the text size is kept, within its three steps", () => {
	let at = open(START);
	at.tap("Start: ");
	const scale = () => at.root.style.getPropertyValue("--lp-font-scale");
	assert.equal(scale(), "1");
	at.tap("A+");
	at.tap("A+");
	assert.equal(scale(), "1.2");
	assert.ok([...at.page().querySelectorAll<HTMLButtonElement>("[data-action=font-increase]")].every(({ disabled }) => disabled));
	at = open(START, at.saved());
	assert.equal(scale(), "1.2");
});

test("an optional lesson can be skipped, and the section still finishes", () => {
	const optional = LESSONS.find(({ optional }) => optional)!;
	const before = FLOW.slice(0, FLOW.indexOf(optional));
	const done = Object.fromEntries(before.map(({ id }) => [id, 1]));
	const at = open(START, JSON.stringify({ version: 1, done }));
	at.tap(`Start: ${optional.title}`);
	at.tap("Skip this lesson");
	assert.equal(JSON.parse(at.saved()).done[optional.id], undefined);
	assert.equal(at.title(), FLOW[FLOW.indexOf(optional) + 1].steps[0].heading);
});

test("each section has a longer answer with its own checklist", () => {
	const done = Object.fromEntries(FLOW.map(({ id }) => [id, 1]));
	const at = open(START, JSON.stringify({ version: 1, done }));
	for (const { essay } of SECTIONS) {
		at.tap(`✎${essay.title}`);
		at.tap("Check my answer");
		assert.equal(at.page().querySelectorAll("input[type=checkbox]").length, essay.points.length);
		at.tap("Back to the start");
	}
});

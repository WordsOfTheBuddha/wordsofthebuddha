/**
 * Learn Vinaya in the browser. The page holds the passages as JSON; the lessons come
 * with this script. Everything is drawn into one element, and progress stays in this
 * browser.
 */
import { MIXED, PLAN, SECTIONS } from "../../data/learnVinaya/lessons";
import type {
	Lesson,
	MixedQuestion,
	OrderQuestion,
	OwnWordsQuestion,
	ParagraphRef,
	Question,
	ReadStep,
	Section,
	Step,
} from "../../data/learnVinaya/types";
import { canDictate, createDictation, type Dictation } from "../learnPali/dictation";
import { MAX_FONT_SIZE_STEP, clampFontSizeStep, fontSizePercent, fontSizeScale } from "../learnPali/fontSize";
import { readerParagraph } from "../learnPali/readerParagraph";
import type { Passage } from "./passages";
import { paliOf } from "./words";
import {
	FLOW,
	LESSONS,
	PROGRESS_KEY,
	answerReview,
	dueLessons,
	finishPart,
	isHeld,
	isLesson,
	isPassed,
	newProgress,
	nextPart,
	pickMixed,
	progressBefore,
	readProgress,
	readyMixed,
	shuffled,
	stepFor,
	type Playable,
} from "./progress";

const IN_WORDS = "no one two three four five six seven eight nine ten eleven twelve".split(" ");
const IMAGES = "/images/learn-vinaya";

type Child = Node | string | null | undefined | false;

function el<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	props: Partial<HTMLElementTagNameMap[K]> & Record<string, unknown> = {},
	...children: Child[]
): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	for (const [key, value] of Object.entries(props)) {
		if (key in node) (node as unknown as Record<string, unknown>)[key] = value;
		else node.setAttribute(key, String(value));
	}
	node.append(...children.filter((child): child is Node | string => Boolean(child)));
	return node;
}

const text = (content: string, className = "") => el("p", { className, textContent: content });
const button = (label: string, onclick: () => void, className = "lv-btn") =>
	el("button", { type: "button", className, textContent: label, onclick });
const quiet = (label: string, onclick: () => void) => button(label, onclick, "lv-btn lv-btn-quiet");
const link = (label: string, onclick: () => void) => button(label, onclick, "lv-link");
const heading = (content: string) => el("h1", { tabIndex: -1, textContent: content });
const box = (kind: "right" | "wrong" | "note", ...children: Child[]) =>
	el("div", { className: `lv-box lv-box-${kind}` }, ...children);
const fold = (title: string, ...children: Child[]) =>
	el("details", {}, el("summary", { textContent: title }), ...children);

/** A testing link: where it starts, and the name of its own copy of the progress. */
export type Testing = { section: number; savedAs: string };

/** `?test` opens the testing menu, and `?section=4` starts at section 4 with the menu at hand. */
export function testingFrom(address: string): Testing | null {
	const query = new URLSearchParams(address);
	const section = Number(query.get("section"));
	if (Number.isInteger(section) && section > 0 && section <= SECTIONS.length) return { section, savedAs: `section-${section}` };
	return query.has("test") ? { section: 1, savedAs: "test" } : null;
}

export function startLearnVinaya(root: HTMLElement, passages: Passage[], testing: Testing | null = null): void {
	const savedAs = testing ? `${PROGRESS_KEY}-${testing.savedAs}` : PROGRESS_KEY;
	const fresh = () => (testing ? progressBefore(SECTIONS[testing.section - 1].lessons[0].id) : newProgress());
	const passageOf = new Map(passages.map((passage) => [passage.id, passage]));
	const passage = (id: string): Passage => {
		const found = passageOf.get(id);
		if (!found) throw new Error(`No passage ${id}`);
		return found;
	};
	const numberOf = (lesson: Lesson) => LESSONS.indexOf(lesson) + 1;

	/* ---------- saving ---------- */

	let savedHere = true;
	let progress = fresh();
	try {
		const saved = localStorage.getItem(savedAs);
		if (saved) progress = readProgress(saved);
	} catch {
		savedHere = false;
	}
	function save(): void {
		try {
			localStorage.setItem(savedAs, JSON.stringify(progress));
			savedHere = true;
		} catch {
			savedHere = false;
		}
	}

	const view = el("div", { className: "lv-view" });
	const veil = el("div", { className: "lv-veil", hidden: true });
	const sheet = el("dialog", { className: "lv-sheet" });
	sheet.setAttribute("aria-labelledby", "lv-sheet-title");
	root.replaceChildren(view, veil, sheet);

	/* ---------- speaking an answer ---------- */

	let dictation: Dictation | null = null;
	const hush = () => {
		dictation?.stop();
		dictation = null;
	};

	/** A box for the learner's own words, with a mic where the browser can listen. */
	function ownBox(key: string, label: string, long: boolean, changed: () => void = () => {}) {
		const area = el("textarea", { className: long ? "lv-long" : "", value: progress.own[key] ?? "" });
		area.setAttribute("aria-label", label);
		area.dataset.role = "own-input";
		area.addEventListener("input", () => {
			progress.own[key] = area.value;
			save();
			changed();
		});
		const wrap = el("div", {}, area);
		if (canDictate()) {
			const status = text("", "lv-small");
			status.dataset.dictateStatus = "";
			status.setAttribute("role", "status");
			status.hidden = true;
			const mic = quiet("Speak your answer", () => {
				dictation ??= createDictation(wrap);
				dictation.toggle();
			});
			mic.dataset.action = "dictate";
			wrap.append(mic, status);
		}
		return { wrap, area };
	}

	/* ---------- screens, and a sheet over them ---------- */

	function show(...children: Child[]): void {
		hush();
		closeSheet();
		const bar =
			testing &&
			el(
				"div",
				{ className: "lv-from" },
				el("span", { textContent: "Testing. Your own progress isn’t touched." }),
				link("Testing menu", openTests),
			);
		view.replaceChildren(el("div", { className: "lv-page" }, bar, ...children));
		window.scrollTo(0, 0);
		view.querySelector("h1")?.focus({ preventScroll: true });
	}

	function openSheet(title: string, ...children: Child[]): void {
		sheet.replaceChildren(
			el(
				"div",
				{ className: "lv-sheet-bar" },
				el("h2", { id: "lv-sheet-title", textContent: title }),
				link("Close", closeSheet),
			),
			el("div", { className: "lv-sheet-body" }, ...children),
		);
		if (!sheet.open) {
			opener = document.activeElement as HTMLElement | null;
			// Not showModal(): the dictionary drawer has to open above the sheet.
			sheet.show();
			veil.hidden = false;
			view.inert = true;
			// The drawer's Previous and Next skip the words under the sheet.
			view.setAttribute("aria-hidden", "true");
		}
		sheet.scrollTop = 0;
	}
	let opener: HTMLElement | null = null;
	function closeSheet(): void {
		if (!sheet.open) return;
		sheet.close();
		veil.hidden = true;
		view.inert = false;
		view.removeAttribute("aria-hidden");
		opener?.focus({ preventScroll: true });
	}
	veil.addEventListener("click", closeSheet);
	// The drawer, when it is open, takes Escape before this does.
	document.addEventListener("keydown", ({ key }) => {
		if (key === "Escape") closeSheet();
	});

	/* ---------- passages ---------- */

	/** Pāli on or off and the size of the text, for every passage on the page. */
	function applyReading(): void {
		root.classList.toggle("has-pali", progress.pali);
		root.style.setProperty("--lp-font-scale", String(fontSizeScale(progress.size)));
		root.querySelectorAll(".lv-pali-toggle").forEach((toggle) => toggle.setAttribute("aria-pressed", String(progress.pali)));
		root.querySelectorAll<HTMLButtonElement>(".lp-font-btn").forEach(labelSize);
	}
	function labelSize(change: HTMLButtonElement): void {
		const isLarger = change.dataset.action === "font-increase";
		change.disabled = progress.size === (isLarger ? MAX_FONT_SIZE_STEP : 0);
		change.setAttribute("aria-label", `${isLarger ? "Larger" : "Smaller"} text (now ${fontSizePercent(progress.size)}%)`);
	}
	function readingControls(): HTMLElement {
		const pali = button(
			"Pāli",
			() => {
				progress.pali = !progress.pali;
				save();
				applyReading();
			},
			"lv-pali-toggle",
		);
		pali.setAttribute("aria-pressed", String(progress.pali));
		const size = (action: "font-decrease" | "font-increase", sign: string, by: 1 | -1) => {
			const change = button(
				sign,
				() => {
					progress.size = clampFontSizeStep(progress.size + by);
					save();
					applyReading();
				},
				"lp-font-btn",
			);
			change.dataset.action = action;
			labelSize(change);
			return change;
		};
		const sizes = el("div", { className: "lp-font-controls" }, size("font-decrease", "A−", -1), size("font-increase", "A+", 1));
		sizes.setAttribute("role", "group");
		sizes.setAttribute("aria-label", "Text size");
		return el("div", { className: "lv-reading" }, sizes, pali);
	}

	/** Paragraphs of a passage, as Learn by Heart shows a discourse. Every Pāli word can be looked up. */
	const paragraphs = (id: string, ats: number[], marked = -1) =>
		el(
			"div",
			{ className: "lp-reader-paragraphs" },
			...ats.map((at) => {
				const { english, pali } = passage(id);
				const one = readerParagraph({ pali: pali[at], english: [english[at]] }, paliOf(passage(id), at));
				if (at === marked) one.className = "lv-marked";
				return one;
			}),
		);

	const kindOf = ({ site }: Passage) => (site ? "this site’s translation" : "draft translation");

	function openPassage(id: string, marked = -1): void {
		const { ref, title, english, note, site } = passage(id);
		const kind = kindOf(passage(id));
		openSheet(
			`${ref}, ${title}`,
			el("div", { className: "lv-from" }, el("span", { textContent: kind[0].toUpperCase() + kind.slice(1) }), readingControls()),
			paragraphs(id, [...english.keys()], marked),
			note && text(note, "lv-small"),
			el("a", {
				className: "lv-link",
				href: site ? `/${site}` : `/learn/vinaya/text/${id}`,
				target: "_blank",
				rel: "noopener",
				textContent: site ? "Read the whole text in a new tab" : "Open this draft in a new tab",
			}),
		);
		sheet.querySelector(".lv-marked")?.scrollIntoView?.({ block: "center" });
	}
	const cite = ([id, at]: ParagraphRef) => link(`Read it in ${passage(id).ref}`, () => openPassage(id, at));

	/** The paragraphs of a passage that these steps show. */
	const shownOf = (steps: Step[], id: string) =>
		new Set(steps.flatMap((step) => (step.kind === "read" && step.from?.[0] === id ? step.from[1] : [])));

	/** Where a shown text comes from. It opens only when the lesson leaves part of the passage out. */
	function source(part: Playable, at: number, id: string): HTMLElement {
		const all = passage(id).english.length;
		const isWhole = shownOf(part.steps, id).size >= all;
		const isOver = shownOf(part.steps.slice(0, at + 1), id).size >= all;
		const more = !isWhole ? "" : isOver ? " You’ve now read all of it here." : " It goes on in a later step.";
		return el(
			"div",
			{ className: "lv-from" },
			el("span", { textContent: `From ${passage(id).ref}, ${kindOf(passage(id))}.${more}` }),
			!isWhole && link("Read the parts left out", () => openPassage(id)),
			readingControls(),
		);
	}

	const readBody = (step: ReadStep): Child[] => [
		step.picture &&
			el("img", {
				className: "lv-picture",
				src: `${IMAGES}/story-${step.picture.story}.webp`,
				width: 810,
				height: 648,
				alt: step.picture.alt,
			}),
		step.caption && text(step.caption, "lv-small"),
		step.lead && text(step.lead),
		step.from && paragraphs(...step.from),
		step.list &&
			el(
				"ul",
				{ className: "lv-list" },
				...step.list.map(([name, about]) => el("li", {}, el("b", { textContent: `${name}: ` }), about)),
			),
		step.tail && text(step.tail),
	];

	/* ---------- the place, with a number for each ruling learned ---------- */

	function scene(section: Section, { fresh = null, only = null }: { fresh?: Lesson | null; only?: Lesson | null } = {}) {
		const { lessons } = section;
		const open = lessons.findIndex(({ id }) => !isPassed(progress, id));
		const count = open < 0 ? lessons.length : open;
		const picture = el("img", {
			src: `${IMAGES}/${section.picture[0]}-${section.picture[1] + count}.webp`,
			width: 810,
			height: 648,
			alt: count ? lessons.slice(0, count).map(({ gain }) => gain).join(" ") : section.start,
		});
		const place = el("div", { className: "lv-scene" }, picture);
		const waiting = dueLessons(progress, Date.now());
		for (const lesson of lessons.slice(0, count)) {
			if (!progress.done[lesson.id] || (only && lesson !== only)) continue;
			const waits = Boolean(only) || waiting.includes(lesson);
			const state = waits ? " lv-number-waits" : isHeld(progress, lesson.id) ? " lv-number-held" : "";
			const number = button(
				waits ? "?" : String(numberOf(lesson)),
				() => {
					if (only) return;
					if (waits) review([lesson], home);
					else openRuling(lesson);
				},
				`lv-number${state}${lesson === fresh ? " lv-number-new" : ""}`,
			);
			number.setAttribute(
				"aria-label",
				waits ? `Someone is waiting: ${lesson.title}` : `Ruling ${numberOf(lesson)}: ${lesson.title}`,
			);
			number.style.left = `${lesson.at[0]}%`;
			number.style.top = `${lesson.at[1]}%`;
			place.append(number);
		}
		return place;
	}

	/** A finished lesson, to read again without leaving the page underneath. */
	function openRuling(lesson: Lesson): void {
		const finished = LESSONS.filter(({ id }) => progress.done[id]);
		const at = finished.indexOf(lesson);
		const later = lesson.later && progress.done[lesson.later.lesson] ? lesson.later.text : "";
		const beside = (to: number, word: string) =>
			finished[to] && quiet(`${word}: ${numberOf(finished[to])}`, () => openRuling(finished[to]));
		openSheet(
			`${numberOf(lesson)}. ${lesson.title}`,
			box("right", text(lesson.rule)),
			later && box("note", el("p", {}, el("b", { textContent: "Changed later. " }), later)),
			text(`What led to it: ${lesson.cause}`),
			el(
				"div",
				{ className: "lv-from" },
				el("span", {
					textContent: isHeld(progress, lesson.id)
						? "You remembered this on a later day."
						: "It turns green when you remember it on a later day.",
				}),
				readingControls(),
			),
			...lesson.steps.flatMap((step): Child[] =>
				step.kind === "read" ? [el("h3", { textContent: step.heading }), ...readBody(step)] : [],
			),
			text(`In the picture: ${lesson.gain}`),
			el("div", { className: "lv-pair" }, beside(at - 1, "Earlier"), beside(at + 1, "Later")),
			quiet("Take this lesson again", () => play(lesson, 0)),
		);
	}

	/* ---------- putting things in order: drag a row, or use its arrows ---------- */

	function ordering({ items }: OrderQuestion, done: (right: boolean, at: HTMLElement) => void): HTMLElement[] {
		const list = el("ul", { className: "lv-order" });
		const note = text("", "lv-small");
		note.setAttribute("role", "status");
		let tries = 0;
		let start = shuffled(items);
		if (items.every((item, i) => item === start[i])) start = [...items.slice(1), items[0]];

		const rows = () => [...list.children] as HTMLLIElement[];
		const clear = () => rows().forEach((row) => row.classList.remove("lv-right"));
		const ends = () =>
			rows().forEach((row, i, all) => {
				const [up, down] = row.querySelectorAll("button");
				up.disabled = i === 0;
				down.disabled = i === all.length - 1;
			});
		function step(row: HTMLLIElement, by: 1 | -1, pressed: HTMLButtonElement): void {
			const other = by < 0 ? row.previousElementSibling : row.nextElementSibling;
			if (!other) return;
			clear();
			if (by < 0) list.insertBefore(row, other);
			else list.insertBefore(other, row);
			ends();
			note.textContent = `Now at place ${rows().indexOf(row) + 1} of ${items.length}.`;
			(pressed.disabled ? row.querySelector<HTMLButtonElement>("button:not(:disabled)") : pressed)?.focus();
		}

		for (const item of start) {
			const grip = el("div", { className: "lv-grip", textContent: "⠿" });
			grip.setAttribute("aria-hidden", "true");
			const up = button("▲", () => step(row, -1, up), "");
			const down = button("▼", () => step(row, 1, down), "");
			up.setAttribute("aria-label", `Move up: ${item}`);
			down.setAttribute("aria-label", `Move down: ${item}`);
			const row = el("li", {}, grip, el("span", { textContent: item }), up, down);
			row.dataset.item = item;

			let from: number | null = null;
			row.addEventListener("pointerdown", (event) => {
				const target = event.target as Element;
				// A finger on the words scrolls the page. Only the dots drag.
				if (event.button || target.closest("button") || (event.pointerType === "touch" && !target.closest(".lv-grip"))) return;
				from = event.clientY;
				clear();
				row.classList.add("lv-dragged");
				row.setPointerCapture?.(event.pointerId);
				event.preventDefault();
			});
			row.addEventListener("pointermove", (event) => {
				if (from === null) return;
				let moved = event.clientY - from;
				for (;;) {
					const other = (moved > 0 ? row.nextElementSibling : row.previousElementSibling) as HTMLElement | null;
					if (!other || Math.abs(moved) <= other.offsetHeight / 2 + 4) break;
					const before = row.offsetTop;
					list.insertBefore(other, moved > 0 ? row : row.nextElementSibling);
					const by = row.offsetTop - before;
					if (!by) break;
					from += by;
					moved -= by;
				}
				row.style.transform = `translateY(${moved}px)`;
			});
			const drop = () => {
				if (from === null) return;
				from = null;
				row.classList.remove("lv-dragged");
				row.style.transform = "";
				ends();
			};
			for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) row.addEventListener(end, drop);
			list.append(row);
		}
		ends();

		const check = button("Check the order", () => {
			const right = rows().map((row, i) => row.dataset.item === items[i]);
			const count = right.filter(Boolean).length;
			tries++;
			if (count < items.length && tries < 2) {
				rows().forEach((row, i) => row.classList.toggle("lv-right", right[i]));
				note.textContent = `${count} of ${items.length} ${count === 1 ? "is" : "are"} in the right place. Move the others, then check again.`;
				return;
			}
			list.replaceWith(rightOrder(items));
			note.remove();
			done(count === items.length, check);
		});
		return [text("Drag a row by its dots, or use the arrows.", "lv-small"), list, note, check];
	}
	const rightOrder = (items: string[]) =>
		el("ol", { className: "lv-answer" }, ...items.map((item) => el("li", { textContent: item })));

	/* ---------- one question ---------- */

	/** What was chosen on this visit, for looking back. */
	const chosen = new Map<string, string[]>();

	function ownWords(question: OwnWordsQuestion, key: string, next: (right: boolean) => void): HTMLElement {
		const { wrap } = ownBox(key, question.ask, false);
		const compare = button("Compare my answer", () => {
			hush();
			compare.replaceWith(
				el(
					"div",
					{},
					text("Tick what your answer has:"),
					...question.points.map(tick),
					box("note", text(question.example)),
					button("Continue", () => next(true)),
				),
			);
		});
		return el("div", {}, text(question.ask), wrap, compare);
	}
	const tick = (label: string) =>
		el("label", { className: "lv-tick" }, el("input", { type: "checkbox" }), el("span", { textContent: label }));

	/** `next` runs once the answer has been shown. */
	function ask(question: Question, key: string, next: (right: boolean) => void): HTMLElement {
		if (question.kind === "own") return ownWords(question, key, next);
		const body = el("div", {}, text(question.ask));
		const settle = (right: boolean, at: HTMLElement) =>
			at.replaceWith(
				el(
					"div",
					{ className: `lv-box lv-box-${right ? "right" : "wrong"}`, role: "status" },
					el("p", {}, el("b", { textContent: right ? "Right. " : "Not quite. " }), question.why),
					question.see && cite(question.see),
				),
				button("Continue", () => next(right)),
			);

		if (question.kind === "order") {
			body.append(...ordering(question, settle));
			return body;
		}
		if (question.kind === "multi") {
			const options = question.options.map(([label, right]) => {
				const option = button(
					label,
					() => option.setAttribute("aria-pressed", String(option.getAttribute("aria-pressed") !== "true")),
					"lv-option",
				);
				option.setAttribute("aria-pressed", "false");
				return { option, label, right };
			});
			const isOn = ({ option }: (typeof options)[number]) => option.getAttribute("aria-pressed") === "true";
			const check = button("Check", () => {
				for (const item of options) {
					item.option.disabled = true;
					if (item.right) item.option.classList.add("lv-right");
					else if (isOn(item)) item.option.classList.add("lv-wrong");
				}
				chosen.set(key, options.filter(isOn).map(({ label }) => label));
				settle(options.every((item) => isOn(item) === item.right), check);
			});
			body.append(...options.map(({ option }) => option), check);
			return body;
		}
		const slot = el("div");
		const options = shuffled([question.answer, ...question.others]).map((label) => {
			const option = button(
				label,
				() => {
					const right = label === question.answer;
					for (const other of options) {
						other.disabled = true;
						if (other.textContent === question.answer) other.classList.add("lv-right");
					}
					if (!right) option.classList.add("lv-wrong");
					option.setAttribute("aria-pressed", "true");
					chosen.set(key, [label]);
					settle(right, slot);
				},
				"lv-option",
			);
			return option;
		});
		body.append(...options, slot);
		return body;
	}

	/* ---------- lessons: read first, then from memory, then cases ---------- */

	const sectionOf = (part: Playable) =>
		SECTIONS.find(({ lessons, lookBack }) => lookBack === part || lessons.includes(part as Lesson))!;

	/** A missed question comes round once more, after the last step. */
	function play(part: Playable, step: number, missed: number[] = []): void {
		const { steps } = part;
		if (step >= steps.length + missed.length) return finish(part);
		const again = step >= steps.length;
		const at = again ? missed[step - steps.length] : step;
		const now = stepFor(progress, steps[at]);
		if (!again) {
			progress.current = { id: part.id, step, missed };
			save();
		}
		const key = `${part.id}.${at}`;
		const next = (right: boolean) => play(part, step + 1, !right && !again ? [...missed, at] : missed);

		const bar = el("progress", { max: steps.length + missed.length, value: step });
		bar.setAttribute("aria-label", "Progress in this lesson");
		const upTo = Math.min(step, steps.length);
		const waiting = again ? missed.slice(step - steps.length) : missed;

		const body =
			now.kind === "read"
				? el("div", {}, ...readBody(now), now.from && source(part, at, now.from[0]), button("Continue", () => next(true)))
				: ask(now, key, next);

		const met = [...new Set(steps.slice(0, at).flatMap((before) => (before.kind === "read" && before.from ? [before.from[0]] : [])))];
		const finished = LESSONS.filter((lesson) => progress.done[lesson.id] && lesson !== part);
		const passagesMet = now.kind === "read" ? [] : met;
		const lookUp =
			(passagesMet.length || finished.length) &&
			fold(
				"Look something up",
				...passagesMet.map((id) => el("div", {}, link(`Read ${passage(id).ref}, ${passage(id).title}`, () => openPassage(id)))),
				finished.length > 0 && el("p", { className: "lv-fold-title" }, el("b", { textContent: "Earlier lessons" })),
				...finished.map((lesson) => el("div", {}, link(`${numberOf(lesson)}. ${lesson.title}`, () => openRuling(lesson)))),
			);

		show(
			bar,
			upTo > 0 && link("← Back", () => lookBack(part, upTo - 1, upTo, waiting)),
			text(isLesson(part) ? `${numberOf(part)}. ${part.title}` : part.title, "lv-small"),
			heading(again ? "Once more" : (now.heading ?? "")),
			step === 0 && isLesson(part) && part.care
				? box("note", text(part.care), part.optional && quiet("Skip this lesson", () => skip(part)))
				: null,
			body,
			lookUp ? lookUp : null,
			quiet("Leave the lesson", home),
		);
	}

	function skip(lesson: Lesson): void {
		progress.skipped[lesson.id] = Date.now();
		progress.current = null;
		save();
		const up = nextPart(progress);
		if (up) play(up, 0);
		else home();
	}

	/** Earlier pages of a lesson, only to read. The page that was left waits underneath as it was. */
	function lookBack(part: Playable, at: number, upTo: number, waiting: number[]): void {
		hush();
		const page = view.querySelector<HTMLElement>(".lv-page:not(.lv-past)")!;
		if (!page.hidden) page.dataset.scroll = String(window.scrollY);
		const back = () => {
			view.querySelector(".lv-past")?.remove();
			page.hidden = false;
			window.scrollTo(0, Number(page.dataset.scroll) || 0);
			page.querySelector<HTMLElement>(".lv-link")?.focus({ preventScroll: true });
		};
		const step = stepFor(progress, part.steps[at]);
		const key = `${part.id}.${at}`;
		const go = (to: number) => lookBack(part, to, upTo, waiting);

		const title = heading(step.heading ?? "");
		const past = el(
			"div",
			{ className: "lv-page lv-past" },
			link("Return to where you were", back),
			text(`Looking back: page ${at + 1} of ${upTo}`, "lv-small"),
			title,
			...(step.kind === "read" ? [...readBody(step), step.from && readingControls()] : pastQuestion(step, key, waiting.includes(at))),
			el(
				"div",
				{ className: "lv-pair" },
				at > 0 && quiet("← Earlier", () => go(at - 1)),
				at < upTo - 1 && quiet("Later →", () => go(at + 1)),
			),
			button("Return to where you were", back),
		);
		page.hidden = true;
		view.querySelector(".lv-past")?.remove();
		view.append(past);
		window.scrollTo(0, 0);
		title.focus({ preventScroll: true });
	}

	function pastQuestion(question: Question, key: string, comesAgain: boolean): Child[] {
		if (comesAgain) {
			return [text(question.ask), box("note", text("This one comes round once more, so its answer isn’t shown yet."))];
		}
		if (question.kind === "own") {
			return [text(question.ask), box("note", text(progress.own[key] || "You left this one empty."))];
		}
		const mine = chosen.get(key) ?? [];
		const option = (label: string, right: boolean) =>
			el("div", {
				className: `lv-option${right ? " lv-right" : mine.includes(label) ? " lv-wrong" : ""}`,
				textContent: label + (mine.includes(label) ? " (your answer)" : ""),
			});
		const answers =
			question.kind === "order"
				? [rightOrder(question.items)]
				: question.kind === "multi"
					? question.options.map(([label, right]) => option(label, right))
					: [option(question.answer, true), ...question.others.map((label) => option(label, false))];
		return [text(question.ask), ...answers, box("right", text(question.why ?? ""), question.see && cite(question.see))];
	}

	function finish(part: Playable): void {
		const isNew = !progress.done[part.id];
		finishPart(progress, part, Date.now());
		save();
		const up = nextPart(progress);
		const section = sectionOf(part);
		const more = up && button(isLesson(up) ? `Next: ${up.title}` : "Look back at the whole section", () => play(up, 0));
		if (!isLesson(part)) {
			const learned = section.lessons.filter(({ id }) => progress.done[id]).length;
			return show(
				scene(section),
				heading("Section finished"),
				text(`You have followed ${learned} rulings, from what went wrong to what changed.`),
				more,
				button("Write the story in your own words", () => essay(section), more ? "lv-btn lv-btn-quiet" : "lv-btn"),
				quiet("Back to the start", home),
			);
		}
		const changed = LESSONS.find(({ later }) => later?.lesson === part.id);
		show(
			scene(section, { fresh: part }),
			heading(isNew ? `Number ${numberOf(part)} is in the picture` : "Lesson finished"),
			text(part.gain),
			box("right", text(part.rule)),
			changed && text(`This changes number ${numberOf(changed)}. ${changed.later!.text}`),
			more,
			quiet("Back to the start", home),
		);
	}

	/* ---------- one longer answer for each section ---------- */

	function essay(section: Section): void {
		const { id, title, ask: prompt } = section.essay;
		const points = section.essay.points.filter(
			({ about }) => !about || progress.done[about] || !progress.skipped[about],
		);
		const list = el("div");
		const { wrap } = ownBox(id, prompt, true);
		show(
			scene(section),
			heading(title),
			text(prompt),
			fold("Show some questions to help me", el("ul", {}, ...points.map(({ hint }) => el("li", { textContent: hint })))),
			wrap,
			button("Check my answer", () => {
				hush();
				list.replaceChildren(
					el("h3", { textContent: "Tick what your answer has" }),
					...points.map(({ point, see }) => el("div", {}, tick(point), cite(see))),
				);
				list.scrollIntoView?.({ block: "start", behavior: "smooth" });
			}),
			list,
			quiet("Back to the start", home),
		);
	}

	/* ---------- new cases on later days, and questions across the sections ---------- */

	function review(queue: Lesson[], then: () => void): void {
		const [lesson, ...rest] = queue;
		if (!lesson) return then();
		const { seen } = progress.reviews[lesson.id];
		const turn = seen % lesson.reviews.length;
		show(
			scene(sectionOf(lesson), { only: lesson }),
			heading("Someone has a question"),
			ask(lesson.reviews[turn], `${lesson.id}.r${turn}`, (right) => {
				answerReview(progress, lesson.id, right, Date.now());
				save();
				review(rest, then);
			}),
			quiet("Leave", home),
		);
	}

	function mixed(questions: MixedQuestion[], at = 0, good = 0): void {
		if (!questions.length) return home();
		const question = questions[at];
		if (!question) {
			const missed = questions.length - good;
			return show(
				heading("That was the mixed round"),
				text(`You judged ${good} of ${questions.length} well.${missed ? " What you missed comes first next time." : ""}`),
				button("Back to the start", home),
				readyMixed(progress).length > questions.length && quiet("Another round", () => mixed(pickMixed(progress, 5))),
			);
		}
		show(
			text(`Question ${at + 1} of ${questions.length}`, "lv-small"),
			heading("Across the sections"),
			ask(question, question.id, (right) => {
				progress.mixed[question.id] = { at: Date.now(), right };
				save();
				mixed(questions, at + 1, good + Number(right));
			}),
			quiet("Leave", home),
		);
	}

	/* ---------- the testing menu, for a testing link only ---------- */

	/** Goes straight to a lesson. What comes before it counts as finished, and what comes after as not begun. */
	function jump(part: Playable): void {
		const { own, pali, size } = progress;
		progress = { ...progressBefore(part.id), own, pali, size };
		play(part, 0);
	}

	/** Counts these parts as finished, on top of what already is. */
	function passAll(parts: Playable[]): void {
		for (const { id } of parts) progress.done[id] ??= 1;
		progress.current = null;
		save();
	}

	function openTests(): void {
		const throughSection = (section: Section) => FLOW.slice(0, FLOW.indexOf(section.lookBack) + 1);
		const choice = (label: string, onclick: () => void) => el("div", {}, link(label, onclick));
		openSheet(
			"Testing menu",
			text("Start anywhere. What comes before counts as finished. Starting at a lesson clears the testing progress from there on."),
			...SECTIONS.map((section, i) =>
				fold(
					`${i + 1}. ${section.title}`,
					...section.lessons.map((lesson) => choice(`${numberOf(lesson)}. ${lesson.title}`, () => jump(lesson))),
					choice(`Look back: ${section.lookBack.title}`, () => jump(section.lookBack)),
					choice("The new cases of later days, now", () => {
						passAll(throughSection(section));
						for (const { id } of section.lessons) {
							progress.reviews[id] = { level: 0, seen: progress.reviews[id]?.seen ?? 0, due: 1 };
						}
						save();
						review(section.lessons, home);
					}),
					choice(`The longer answer: ${section.essay.title}`, () => {
						passAll(throughSection(section));
						essay(section);
					}),
				),
			),
			choice(`All ${MIXED.length} questions across the sections`, () => {
				passAll(FLOW);
				mixed(pickMixed(progress, MIXED.length));
			}),
			el("a", { className: "lv-link", href: "/learn/vinaya", textContent: "Leave testing, and go to your own progress" }),
		);
	}

	/* ---------- the start page ---------- */

	function home(): void {
		const due = dueLessons(progress, Date.now());
		const up = nextPart(progress);
		const hasBegun = Object.keys(progress.done).length > 0;
		const { current } = progress;
		const isMidway = Boolean(up && current?.id === up.id && current.step > 0);
		const goOn = () => up && (isMidway ? play(up, current!.step, current!.missed) : play(up, 0));

		const top: Child[] = due.length
			? [
					heading(due.length === 1 ? "Someone is waiting" : `${due.length} people are waiting`),
					text("Each has a new case about something you have learned."),
					button("Answer them", () => review(due, () => mixed(pickMixed(progress, 2)))),
					up && quiet(`${isMidway ? "Or go on with" : "Or start"}: ${up.title}`, goOn),
				]
			: up
				? [
						heading(hasBegun ? "What happened next?" : "How did the rules begin?"),
						text(
							hasBegun
								? "Each ruling answers something that went wrong. Follow the story on from where you are."
								: "Nobody wrote the Vinaya in one go. Something went wrong, people talked about it, and a ruling followed. Then something else went wrong.",
						),
						button(`${isMidway ? "Go on with" : "Start"}: ${up.title}`, goOn),
					]
				: [heading(`All ${IN_WORDS[SECTIONS.length]} sections are finished`), text("People will still come back with new cases.")];

		show(
			...top,
			readyMixed(progress).length > 2 && quiet("Mix the sections: 5 questions", () => mixed(pickMixed(progress, 5))),
			fold(
				"How this works",
				text("Each lesson tells you what went wrong and what was decided. Then it asks you from memory, and gives you a case to judge."),
				text("When you finish a lesson, its ruling is added to the picture, with a number. Tap the number, or the lesson’s name below, to read the lesson again."),
				text("On later days, a question mark shows where someone is waiting with a new case. If you judge it well, the number turns green. If you miss it, it comes back the next day. Nothing is ever taken out of the picture."),
				text("This course follows the Pāli text. Monasteries differ in how they keep the Vinaya, so if you live in one, follow your teachers there."),
			),
			...SECTIONS.flatMap(sectionPart),
			...coverage(),
			el("p", {}, el("a", { className: "lv-link", href: "/learn/vinaya/text", textContent: "Read the draft translations" })),
			hasBegun && startAgain(),
			text(
				savedHere
					? "Your progress is saved in this browser only."
					: "Your progress can’t be saved here, so it will be lost when you close the page.",
				"lv-small",
			),
		);
	}

	function sectionPart(section: Section): Child[] {
		const { lessons, lookBack: last, essay: story } = section;
		const up = nextPart(progress);
		const learned = lessons.filter(({ id }) => progress.done[id]).length;
		const held = lessons.filter(({ id }) => isHeld(progress, id)).length;
		const hasStarted = lessons.some((lesson) => lesson === up || isPassed(progress, lesson.id));

		const row = (mark: string, title: string, note: string, isOpen: boolean, state: string, onclick: () => void) => {
			const item = button("", onclick, `lv-option lv-row${isOpen ? "" : " lv-locked"}`);
			item.disabled = !isOpen;
			item.append(
				el("span", { className: `lv-mark${state}`, textContent: mark }),
				el("span", {}, el("b", { textContent: title }), note ? el("small", { textContent: note }) : null),
			);
			return item;
		};
		const rows = fold(
			"The lessons",
			...[...lessons, last].map((part) => {
				const isDone = Boolean(progress.done[part.id]);
				const isOpen = isPassed(progress, part.id) || part === up;
				const state = !isDone ? " lv-mark-empty" : isLesson(part) && isHeld(progress, part.id) ? " lv-mark-held" : "";
				return isLesson(part)
					? row(
							String(numberOf(part)),
							part.title,
							isDone ? part.rule : progress.skipped[part.id] ? "Skipped. You can still take it." : "",
							isOpen,
							state,
							() => (isDone ? openRuling(part) : play(part, 0)),
						)
					: row("↺", part.title, "", isOpen, state, () => play(part, 0));
			}),
			row(
				"✎",
				story.title,
				progress.own[story.id]?.trim()
					? "You’ve written an answer. You can go on with it."
					: "Optional: a longer answer in your own words",
				Boolean(progress.done[last.id]),
				progress.own[story.id]?.trim() ? "" : " lv-mark-empty",
				() => essay(section),
			),
		);
		rows.open = ![...lessons, last].every(({ id }) => isPassed(progress, id));
		return [
			el("h2", { textContent: section.title }),
			text(section.about),
			hasStarted && scene(section),
			hasStarted &&
				text(
					`${learned} of ${lessons.length} rulings learned${held ? `, ${held} remembered later` : ""}`,
					"lv-small",
				),
			rows,
		];
	}

	/** How far the lessons reach into the whole plan. */
	function coverage(): Child[] {
		// "Kd 1:28" is in chapter 1, and "Pc 61" and "Ss 1:2" are about one rule each.
		const books = new Set(passages.map(({ ref }) => ref.split(":")[0]).filter((ref) => /^(Kd|Pj|Ss|Ay|Np|Pc|Pd|Sk) /.test(ref)));
		const chapters = [...books].filter((ref) => ref.startsWith("Kd")).length;
		const rules = books.size - chapters;
		const planned = PLAN.reduce((sum, { lessons }) => sum + lessons, 0);
		const finished = ({ lessons }: Section) => lessons.filter(({ id }) => progress.done[id]).length;
		const learned = SECTIONS.reduce((sum, section) => sum + finished(section), 0);
		const bar = (label: string, max: number, value: number) => {
			const progressBar = el("progress", { max, value });
			progressBar.setAttribute("aria-label", label);
			return progressBar;
		};
		return [
			el("h2", { textContent: "How much of the Vinaya is this?" }),
			text(`You’ve finished ${learned} of the ${planned} lessons in the whole plan. ${LESSONS.length} can be played so far.`),
			bar("Lessons finished, out of the whole plan", planned, learned),
			fold(
				"All twelve sections",
				...PLAN.map(({ title, lessons, rounds, story }, i) => {
					const section = SECTIONS[i];
					const built = section?.lessons.length ?? 0;
					const extras = [
						rounds && `${rounds} short ${rounds === 1 ? "round" : "rounds"} on the rules`,
						story && "a picture story",
					].filter(Boolean);
					const state = section ? `${finished(section)} of ${lessons} lessons finished` : `${lessons} lessons, not built yet`;
					const toCome = [built && built < lessons && `${lessons - built} more lessons`, ...extras].filter(Boolean);
					return el(
						"div",
						{ className: "lv-planned" },
						el("b", { textContent: `${i + 1}. ${title}` }),
						el("small", { textContent: toCome.length ? `${state}. Also planned: ${toCome.join(", ")}` : state }),
						bar(title, lessons, section ? finished(section) : 0),
					);
				}),
			),
			fold(
				"What it covers, and what it leaves out",
				text(
					`So far the lessons draw on parts of ${chapters} of the 22 chapters on life in the Saṅgha (the Khandhakas), and on ${rules} of the 227 rules for bhikkhus.`,
				),
				text("The whole plan reaches all 22 chapters and the story of the nuns’ community. Each of the 227 rules is met at least once, in a lesson or in a short round of rules on one subject."),
				text("It leaves out long tables of combinations, most of the nuns’ own rules, the Parivāra (a later book of lists and questions), and commentaries and today’s practice."),
			),
		];
	}

	function startAgain(): HTMLElement {
		const wrap = el("div");
		const first = () =>
			wrap.replaceChildren(
				quiet("Start again from the beginning", () =>
					wrap.replaceChildren(
						text("This clears your progress and answers in this browser."),
						button("Yes, clear everything", () => {
							progress = fresh();
							save();
							applyReading();
							home();
						}),
						quiet("Keep it", first),
					),
				),
			);
		first();
		return wrap;
	}

	applyReading();
	home();
}

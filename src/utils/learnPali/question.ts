/**
 * One question on the page: how it looks, what tapping does, and its answer
 * once checked. Lessons, quests, readings and grammar guides all use it.
 */
import type { ChoiceOption, LearnPaliItem, SortItem } from "../../data/learnPali/types";
import {
	canonicalAnswer,
	compareLine,
	differenceOf,
	endingChange,
	endingSlip,
	ENOUGH,
	isItemCorrect,
	isLightWord,
	isNotWord,
	judgeLine,
	letterSlip,
	orderPieces,
	turningPiece,
	type Difference,
	type MarkedWord,
} from "./normalize";
import { MAX_WORDS } from "./progress";

export type Selection = string | string[];

/** Where the learner is with a question. */
export type Ask = {
	/** Shuffled option ids, words, or positions, fixed while on screen. */
	order: string[];
	selection: Selection;
	/** The row or card that the next tap goes to. */
	matchRow: number | null;
	checked: boolean;
	/** Offer the words to choose from. Recall is typed without them. */
	wordBank?: boolean;
};

/** A microphone, drawn in the text colour. Shown only where the browser can listen. */
const MIC_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg>`;

export function esc(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

const listOf = (selection: Selection): string[] => (Array.isArray(selection) ? selection : []);
const textOf = (selection: Selection): string => (typeof selection === "string" ? selection : "");
const langOf = (item: { lang?: "pi" | "en" }) => (item.lang === "en" ? "" : `lang="pi"`);

export function emptySelection(item: LearnPaliItem | undefined): Selection {
	switch (item?.kind) {
		case "match":
			return item.pairs.map(() => "");
		case "sort":
			return item.cards.map(() => "");
		case "multi":
		case "order":
		case "tap":
			return [];
		default:
			return "";
	}
}

const lettersIn = (text: string) => text.match(/\p{L}/gu)?.length ?? 0;

export function isAnswerReady(item: LearnPaliItem, selection: Selection): boolean {
	// Checking shows the whole line, so it takes a real try: about half of it.
	if (item.kind === "recall") return lettersIn(textOf(selection)) * 2 >= lettersIn(item.line);
	if (!Array.isArray(selection)) return selection.trim().length > 0;
	if (item.kind === "order" && !item.extra?.length) return selection.length === item.chunks.length;
	if (item.kind === "match" || item.kind === "sort") return selection.every(Boolean);
	return selection.length > 0;
}

/** The row a tapped meaning goes to: the marked one, or the first empty one. */
function matchTarget({ selection, matchRow }: Ask): number {
	return matchRow ?? listOf(selection).findIndex((meaning) => !meaning);
}

/** The card a tapped group takes: the marked one, or the first that is still out. */
function sortTarget({ selection, matchRow, order }: Ask): number {
	if (matchRow !== null) return matchRow;
	const next = order.find((card) => !listOf(selection)[Number(card)]);
	return next === undefined ? -1 : Number(next);
}

/** What a tap on part of a question changes, or null when the tap is for something else. */
export function tapAnswer(
	item: LearnPaliItem,
	ask: Ask,
	action: string,
	value: string,
): Pick<Ask, "selection" | "matchRow"> | null {
	const chosen = [...listOf(ask.selection)];
	const toggled = () =>
		chosen.includes(value) ? chosen.filter((entry) => entry !== value) : [...chosen, value];
	const put = (at: number, entry: string) => {
		if (at >= 0) chosen[at] = entry;
		return { selection: chosen, matchRow: null };
	};
	switch (action) {
		case "pick-single":
		case "pick-word":
			return { selection: value, matchRow: null };
		case "pick-multi":
		case "place-piece":
			return { selection: toggled(), matchRow: null };
		case "tap-word":
			// With one word to find, tapping another moves the mark.
			return {
				selection: item.kind === "tap" && item.correct.length === 1 ? [value] : toggled(),
				matchRow: null,
			};
		case "pick-match-row":
		case "pick-card":
			return { ...put(Number(value), ""), matchRow: Number(value) };
		case "pick-meaning":
			return put(matchTarget(ask), value);
		case "pick-group":
			return put(sortTarget(ask), value);
		default:
			return null;
	}
}

/** One answer to choose. Once checked, it says which was right and which was picked by mistake. */
function optionButton(
	{ id, text, why }: ChoiceOption,
	{
		action,
		picked,
		right,
		checked,
		many,
	}: { action: string; picked: boolean; right: boolean; checked: boolean; many?: boolean },
): string {
	const wrong = checked && picked && !right;
	// One of several answers, left unticked: its box stays empty.
	const missed = Boolean(many) && checked && right && !picked;
	const mark = !checked ? (picked ? (many ? "✓" : "●") : "") : missed ? "" : right ? "✓" : picked ? "✕" : "";
	const tag = !checked
		? ""
		: wrong
			? many
				? "Not one of them"
				: "Your answer"
			: missed
				? "You missed this"
				: right
					? picked
						? "Right"
						: "The answer"
					: "";
	return `
		<button
			type="button"
			${many ? `aria-pressed="${picked}"` : `role="radio" aria-checked="${picked}"`}
			class="lp-option ${missed ? "is-missed" : checked && right ? "is-right" : ""} ${wrong ? "is-wrong" : ""}"
			data-action="${action}"
			data-value="${esc(id)}"
			${checked ? "disabled" : ""}
		>
			<span class="lp-option-mark ${many ? "is-square" : ""}" aria-hidden="true">${mark}</span>
			<span class="lp-option-text">${esc(text)}</span>
			${tag ? `<span class="lp-option-tag">${tag}</span>` : ""}
		</button>
		${wrong && why ? `<p class="lp-option-why" role="status">${esc(why)}</p>` : ""}
	`;
}

const verdict = (checked: boolean, right: boolean) =>
	checked
		? `<span class="lp-verdict" aria-label="${right ? "right" : "wrong"}" role="img">${right ? "✓" : "✕"}</span>`
		: "";
const verdictClass = (checked: boolean, right: boolean) => (checked ? (right ? "is-right" : "is-wrong") : "");

function sortBody(item: SortItem, ask: Ask): string {
	const { order, checked } = ask;
	const placed = listOf(ask.selection);
	const active = sortTarget(ask);
	const out = order.filter((card) => !placed[Number(card)]);
	const card = (index: string) => {
		const [text, group] = item.cards[Number(index)] ?? ["", 0];
		const inGroup = placed[Number(index)];
		const right = inGroup === String(group);
		return `
			<button type="button" class="lp-word-chip ${inGroup ? verdictClass(checked, right) : ""}" data-action="pick-card" data-value="${esc(index)}"
				${inGroup ? "" : `aria-pressed="${Number(index) === active}"`} ${checked ? "disabled" : ""}>
				${esc(text)}${inGroup ? verdict(checked, right) : ""}
			</button>`;
	};
	return `
		<p class="lp-question-sub">Tap a group to put the marked card in it. Tap a card to mark it or take it back.</p>
		${out.length ? `<div class="lp-word-bank lp-sort-cards" role="group" aria-label="Cards">${out.map(card).join("")}</div>` : ""}
		<div class="lp-sort">
			${item.groups
				.map(
					(group, index) => `
					<section class="lp-sort-group">
						<button type="button" class="lp-sort-name" data-action="pick-group" data-value="${index}" ${checked || !out.length ? "disabled" : ""}>${esc(group)}</button>
						<div class="lp-word-bank">${order
							.filter((entry) => placed[Number(entry)] === String(index))
							.map(card)
							.join("")}</div>
					</section>`,
				)
				.join("")}
		</div>
	`;
}

/** The question's choices, or the field to type in. */
export function questionBody(item: LearnPaliItem, ask: Ask): string {
	const { order, checked } = ask;
	const disabled = checked ? "disabled" : "";
	const chosen = listOf(ask.selection);
	const typed = textOf(ask.selection);
	switch (item.kind) {
		case "single":
		case "multi": {
			const many = item.kind === "multi";
			const options = [...item.options].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
			return `
				<p class="lp-question-sub">${many ? "Choose all that apply." : "Choose one answer."}</p>
				<div class="lp-options" role="${many ? "group" : "radiogroup"}" aria-label="${esc(item.prompt)}">
					${options
						.map((option) =>
							optionButton(option, {
								action: many ? "pick-multi" : "pick-single",
								many,
								picked: many ? chosen.includes(option.id) : typed === option.id,
								right: many ? item.correct.includes(option.id) : option.id === item.correct,
								checked,
							}),
						)
						.join("")}
				</div>
			`;
		}
		case "order": {
			const pieces = orderPieces(item);
			const piece = (index: string, off: boolean) =>
				`<button type="button" class="lp-word-chip" ${langOf(item)} data-action="place-piece" data-value="${esc(index)}" ${off ? "disabled" : ""}>${esc(pieces[Number(index)] ?? "")}</button>`;
			return `
				<p class="lp-question-sub">Tap the pieces in order. Tap one in the line to take it back.${item.extra?.length ? " Not every piece belongs." : ""}</p>
				<div class="lp-order-line" role="group" aria-label="Your line">
					${chosen.map((index) => piece(index, checked)).join("")}
				</div>
				<div class="lp-word-bank" role="group" aria-label="Pieces">
					${order.map((index) => piece(index, checked || chosen.includes(index))).join("")}
				</div>
			`;
		}
		case "tap":
			return `
				<p class="lp-question-sub">${item.correct.length === 1 ? "Tap one word." : "Tap every word that fits."}</p>
				<div class="lp-tap" ${langOf(item)} role="group" aria-label="${esc(item.prompt)}">
					${item.words
						.map((word, index) => {
							const picked = chosen.includes(String(index));
							const right = item.correct.includes(index);
							const missed = checked && right && !picked;
							return `<button type="button" class="lp-tap-word ${missed ? "is-missed" : picked ? verdictClass(checked, right) : ""}" data-action="tap-word" data-value="${index}" aria-pressed="${picked}" ${disabled}>${esc(word)}${picked ? verdict(checked, right) : ""}</button>`;
						})
						.join(" ")}
				</div>
			`;
		case "sort":
			return sortBody(item, ask);
		case "match": {
			const active = matchTarget(ask);
			return `
				<p class="lp-question-sub">Tap a meaning to place it beside the marked word. Tap a word to mark it.</p>
				<div class="lp-match" role="group" aria-label="${esc(item.prompt)}">
					${item.pairs
						.map(([word, meaning], index) => {
							const right = chosen[index] === meaning;
							return `
							<button type="button" class="lp-match-row ${verdictClass(checked, right)}" data-action="pick-match-row" data-value="${index}" aria-pressed="${!checked && index === active}" ${disabled}>
								<span lang="pi">${esc(word)}</span>
								<span class="lp-match-slot">${esc(chosen[index] ?? "")}${verdict(checked, right)}</span>
							</button>`;
						})
						.join("")}
				</div>
				<div class="lp-word-bank" role="group" aria-label="Meanings">
					${order.map((meaning) => `<button type="button" class="lp-word-chip" data-action="pick-meaning" data-value="${esc(meaning)}" ${checked || chosen.includes(meaning) ? "disabled" : ""}>${esc(meaning)}</button>`).join("")}
				</div>
			`;
		}
		case "recall":
			return `
				<p class="lp-question-sub">${item.line.split(/[\s—]+/).filter(Boolean).length} words in Pāli. Diacritics and punctuation are optional, but keep a final ṁ (a plain m is fine). You can check it once about half is there.</p>
				<textarea class="lp-cloze-input lp-long-input" rows="3" data-role="recall-input" lang="pi" autocapitalize="none" spellcheck="false" autocomplete="off" aria-label="Type the line from memory" ${disabled}>${esc(typed)}</textarea>
			`;
		case "own":
			return `
				<p class="lp-question-sub">There is no wrong answer. What you write is kept at the seat in your grove, for you to read again.</p>
				<div class="lp-own-input">
					<textarea class="lp-cloze-input lp-long-input" rows="5" maxlength="${MAX_WORDS}" data-role="own-input" autocomplete="off" aria-label="Your own words" ${disabled}>${esc(typed)}</textarea>
					${checked ? "" : `<button type="button" class="lp-dictate-btn" data-action="dictate" aria-pressed="false" aria-label="Speak your answer" title="Speak your answer">${MIC_ICON}</button>`}
				</div>
				${checked ? "" : `<p class="lp-dictate-status" data-dictate-status role="status" aria-live="polite" hidden></p>`}
			`;
		case "cloze":
			return `
				<p class="lp-question-sub">Diacritics are optional, but keep a final ṁ (a plain m is fine). ṁ and ṃ are treated as the same.</p>
				<div class="lp-cloze">
					<span lang="pi">${esc(item.before)}</span>
					<input type="text" class="lp-cloze-input" id="lp-cloze-input" data-role="cloze-input" autocomplete="off" autocapitalize="none" spellcheck="false"
						value="${esc(typed)}" placeholder="Type Pali word…" aria-label="Missing Pali word" ${disabled} />
					<span lang="pi">${esc(item.after)}</span>
				</div>
				${
					ask.wordBank && order.length
						? `<div class="lp-word-bank">
							<span class="lp-word-bank-label">Word bank:</span>
							${order.map((word) => `<button type="button" class="lp-word-chip" data-action="pick-word" data-value="${esc(word)}" ${disabled}>${esc(word)}</button>`).join("")}
						</div>`
						: ""
				}
			`;
	}
}

/** Says which letter was off in a word that still counts as recalled. */
function slipNote(answer: string, typed: string): string {
	const slip = letterSlip(answer, typed);
	if (!slip) return "";
	switch (slip.kind) {
		case "missing":
			return `Nearly exact: one “${slip.letter}” is missing.`;
		case "added":
			return `Nearly exact: there is one “${slip.typed}” too many.`;
		case "changed":
			return `Nearly exact: “${slip.typed}” should be “${slip.letter}”.`;
		case "swapped":
			return "Nearly exact: two letters are swapped.";
	}
}

/** What the ending that was typed says, and what the line needs. An ending with several jobs is left to the explanation. */
function endingNote(answer: string, typed: string): string {
	const change = endingChange(answer, typed);
	if (!change) return endingSlip(answer, typed) ? "Only the ending differs, and it changes the word’s job." : "";
	const { answer: right, typed: wrong } = change;
	return `Only the ending differs. Yours, ${wrong.shown}, ${wrong.says}. This line needs ${right.shown}${right.many ? "" : `, which ${right.says}`}.`;
}

/** What a small piece at the front does to a word. */
const TURNS: Record<string, string> = {
	"a-": "A- at the front of a word mostly says “not”, so it can turn the meaning around.",
	"an-": "An- at the front of a word mostly says “not”, so it can turn the meaning around.",
	na: "One of them has na, “not”, in it, so they say opposite things.",
	"vi-": "Vi- at the front can turn a word around.",
	"du-": "Su- at the front says “good” or “well”, and du- says “bad” or “badly”.",
	"micchā-": "Sammā is “right”, and micchā is “wrong”.",
};
const turningNote = (answer: string, typed: string) => TURNS[turningPiece(answer, typed) ?? ""] ?? "";

/** Names the letters that differ, when they are few enough to help. */
function differenceNote({ answer, typed }: Difference): string {
	if ((!answer && !typed) || Math.max(answer.length, typed.length) > 4) return "";
	if (!typed) return `“${answer}” is missing.`;
	if (!answer) return `“${typed}” is too much.`;
	return `“${typed}” should be “${answer}”.`;
}

const line = (html: string, lang = `lang="pi"`) => `<p class="lp-answer-line" ${lang}>${html}</p>`;

function recallAnswer(item: Extract<LearnPaliItem, { kind: "recall" }>, typed: string): string {
	// With nothing typed there is nothing to mark.
	if (!typed.trim()) return line(esc(item.line));
	const marks = compareLine(item.line, typed, item.passage);
	const words = marks
		.filter(({ status }) => status !== "beyond" && status !== "extra")
		.map(({ status, word }) =>
			status === "ok" ? esc(word) : status === "near" ? `<mark>${esc(word)}</mark>` : `<u>${esc(word)}</u>`,
		);
	const notes = marks.flatMap((mark) => {
		if (mark.status !== "near" && mark.status !== "wrong") return [];
		const typed = mark.typed ?? "";
		const differs = differenceOf(mark.word, typed);
		const why =
			mark.status === "near"
				? slipNote(mark.word, typed)
				: turningNote(mark.word, typed) || endingNote(mark.word, typed) || differenceNote(differs);
		const lit = (start: string, middle: string, end: string) =>
			`${esc(start)}${middle ? `<span class="lp-differs">${esc(middle)}</span>` : ""}${esc(end)}`;
		return [
			`<li><strong lang="pi">${lit(differs.start, differs.answer, differs.end)}</strong> <span>Your answer has <span lang="pi">${lit(differs.typedStart, differs.typed, differs.typedEnd)}</span>. ${esc(why)}</span></li>`,
		];
	});
	const lettersOf = ({ word }: MarkedWord) => word.replace(/[^\p{L}\p{M}]/gu, "");
	const missed = marks.filter(({ status }) => status === "missed");
	const added = marks.filter(({ status }) => status === "extra");
	const light = [...new Set(added.filter(({ word }) => isLightWord(word)).map(lettersOf))];
	const extra = added.filter(({ word }) => !isLightWord(word));
	const pali = (words: string[], between: string) => `<span lang="pi">${esc(words.join(between))}</span>`;
	return [
		line(words.join(" ")),
		notes.length ? `<ul class="lp-answer-pairs">${notes.join("")}</ul>` : "",
		missed.length ? `<p>Left out: ${pali(missed.map(lettersOf), ", ")}</p>` : "",
		extra.length ? `<p>Not in this line: ${pali(extra.map(lettersOf), " ")}</p>` : "",
		turnNote(marks),
		light.length
			? `<p>You added ${pali(light, ", ")}, which this line doesn’t have. ${light.length > 1 ? "Small words like these hardly change" : "A small word like this hardly changes"} what it says, so ${light.length > 1 ? "they don’t" : "it doesn’t"} count against you.</p>`
			: "",
		marks.some(({ status }) => status === "beyond")
			? "<p>Your answer has more of the passage than this part. That’s fine, and only this part is marked.</p>"
			: "",
	].join("");
}

/** Why a line that is nearly all there is still not right. */
function turnNote(marks: MarkedWord[]): string {
	const not = marks.find(({ status, word }) => (status === "missed" || status === "extra") && isNotWord(word));
	if (not) return `<p>A word that says “not” turns the meaning around, so the line isn’t right ${not.status === "missed" ? "without" : "with"} it.</p>`;
	// Already said beside the word.
	if (marks.some(({ status, word, typed }) => status === "wrong" && turningNote(word, typed ?? ""))) return "";
	const { right, slips, lost } = judgeLine(marks);
	const asked = marks.filter(({ status }) => status !== "beyond" && status !== "extra").length;
	if (right || !lost || (asked - slips) / asked <= ENOUGH) return "";
	return marks.some(({ status }) => status === "wrong" || status === "extra")
		? "<p>The rest is right, but another word there changes what the line says.</p>"
		: "<p>The rest is right, but that is one of the line’s main words, so the line needs it.</p>";
}

/** True when a line counts as right though a word or two aren't as the passage has them. */
export const isNearlyAll = (item: LearnPaliItem, selection: Selection): boolean => {
	if (item.kind !== "recall") return false;
	const { right, slips } = judgeLine(compareLine(item.line, textOf(selection), item.passage));
	return right && slips > 0;
};

/** The line a question is about. Its English is shown for a line that is new. */
export type AskedLine = { pali: string; english?: string };

/** The right answer, shown in its own line with the key words marked. */
export function answerLine(item: LearnPaliItem, selection: Selection, about?: AskedLine): string {
	switch (item.kind) {
		case "cloze": {
			const typed = textOf(selection);
			const answer = canonicalAnswer(item) ?? "";
			const slip = isItemCorrect(item, typed)
				? slipNote(answer, typed)
				: turningNote(answer, typed) || endingNote(answer, typed);
			return `${line(`${esc(item.before)}<mark>${esc(answer)}</mark>${esc(item.after)}`)}${slip ? `<p>${esc(slip)}</p>` : ""}`;
		}
		case "order":
			return line(esc(item.chunks.join(" ")), langOf(item));
		case "tap":
			return line(
				item.words
					.map((word, index) => (item.correct.includes(index) ? `<mark>${esc(word)}</mark>` : esc(word)))
					.join(" "),
				langOf(item),
			);
		case "match":
			return `<ul class="lp-answer-pairs">${item.pairs.map(([word, meaning]) => `<li><strong lang="pi">${esc(word)}</strong> ${esc(meaning)}</li>`).join("")}</ul>`;
		case "sort":
			return `<ul class="lp-answer-pairs">${item.groups
				.map((group, index) => {
					const cards = item.cards.filter(([, at]) => at === index).map(([text]) => text);
					return `<li><strong>${esc(group)}:</strong> ${esc(cards.join(" · "))}</li>`;
				})
				.join("")}</ul>`;
		case "recall":
			return recallAnswer(item, textOf(selection));
		case "own":
			return about ? line(esc(about.pali)) : "";
		default: {
			if (about?.english) return `${line(esc(about.pali))}<p>“${esc(about.english)}”</p>`;
			if (!about || !item.focus?.length) return "";
			const focus = new Set(item.focus);
			return line(
				about.pali
					.split(/([\p{L}\p{M}]+)/u)
					.map((word) => (focus.has(word.toLowerCase()) ? `<mark>${esc(word)}</mark>` : esc(word)))
					.join(""),
			);
		}
	}
}

/** The right answer in words, for a list of what to look at again. */
export function answerText(item: LearnPaliItem): string {
	switch (item.kind) {
		case "single":
			return item.options.find(({ id }) => id === item.correct)?.text ?? "";
		case "multi":
			return item.options
				.filter(({ id }) => item.correct.includes(id))
				.map(({ text }) => text)
				.join(" · ");
		case "cloze":
			return `${item.before}${item.display}${item.after}`;
		case "order":
			return item.chunks.join(" ");
		case "tap":
			return item.correct.map((index) => item.words[index]).join(" · ");
		case "match":
			return item.pairs.map(([word, meaning]) => `${word}: ${meaning}`).join(" · ");
		case "sort":
			return item.cards.map(([text, group]) => `${text}: ${item.groups[group]}`).join(" · ");
		case "recall":
			return item.line;
		case "own":
			return "";
	}
}

/** What to look for in one's own answer, to tick off before the example. Nothing is marked. */
export function ownWordsAnswer(item: LearnPaliItem): string {
	if (item.kind !== "own") return "";
	if (!item.points?.length) return `<p>${esc(item.explanation)}</p>`;
	return `
		<fieldset class="lp-points">
			<legend>Which of these did you say?</legend>
			${item.points.map((point) => `<label><input type="checkbox" /> <span>${esc(point)}</span></label>`).join("")}
		</fieldset>
		<details class="lp-example">
			<summary>See one way to say it</summary>
			<p>${esc(item.explanation)}</p>
		</details>`;
}

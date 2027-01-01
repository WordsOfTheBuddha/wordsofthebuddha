/**
 * Word practice: which words a learner has met, what to ask today, and the
 * stones each word has in the wall. Passages and their recall are separate.
 */
import { SEEDS, getSeed } from "../../data/learnPali";
import { PLACES } from "../../data/learnPali/places";
import type { MatchItem, SingleChoiceItem } from "../../data/learnPali/types";
import {
	CLOSE,
	FORMS,
	LOOKALIKES,
	NEW_WORDS,
	SENSES,
	WORDS,
	type CourseWord,
} from "../../data/learnPali/vocabulary";
import { DAY_MS, afterRecall, dayNumber, gapDays, newMemory, type Memory } from "./memory";
import { shuffled } from "./session";

/** How the wall behaves. Everything about stones that may still change is here. */
export const STONE_RULES = {
	/** Stones one word can have, each from a right answer on a day of its own. */
	high: 3,
	/** Stones each word needs for the wall to be finished. This stays, even if a word can have more one day. */
	finished: 3,
	/** Stones a missed word loses. */
	lostOnMiss: 1,
	/** Of the overdue words with stones, the share that loses one when elephants visit. */
	elephantShare: 0.5,
	/** Once every word round a grove has all its stones, none of them is ever lost. */
	finishedStays: true,
};
export const ROUND_SIZE = 10;

/** What is saved for one word. */
export type WordProgress = {
	memory: Memory;
	dueAt: number;
	lastAt: number;
	/** How often it was asked. */
	asked: number;
	stones: number;
	/** When its first stone was laid. Stones lie in this order, from the gate on. */
	laidAt?: number;
	/** When elephants last knocked a stone loose. Left out once the word is answered again. */
	knockedAt?: number;
	/** Its wall was finished, so its stones stay. */
	firm?: true;
};
export type VocabularyProgress = Record<string, WordProgress>;

/** Passage id to when all of it was learned. */
export type LearnedPassages = Record<string, number>;

const byId = new Map(WORDS.map((word) => [word.id, word]));
export const getWord = (id: string): CourseWord | undefined => byId.get(id);

/** The forms in a text, as FORMS spells them. */
export const formsIn = (text: string): string[] =>
	text.normalize("NFC").toLowerCase().replace(/[’‘'“”"]/g, "").match(/[\p{L}\p{M}]+/gu) ?? [];

export const wordsOfForm = (form: string): string[] => FORMS.get(form) ?? (byId.has(form) ? [form] : []);

const unique = <T>(list: T[]): T[] => [...new Set(list)];
const wordsInText = (text: string) => unique(formsIn(text).flatMap(wordsOfForm));
const passageWordIds = new Map(SEEDS.map((seed) => [seed.id, wordsInText(seed.pali)]));

/** Every word of a passage, in the order it says them. */
export const wordsOfPassage = (passageId: string): string[] => passageWordIds.get(passageId) ?? [];

/** One word's place in the wall round a grove, beside the passage that brings it first. */
export type WallPlace = { wordId: string; passageId: string };
export function wallOf(placeId: string): WallPlace[] {
	const seen = new Set<string>();
	for (const place of PLACES) {
		const wall = place.seedIds.flatMap((passageId) =>
			wordsOfPassage(passageId).flatMap((wordId) => {
				if (seen.has(wordId)) return [];
				seen.add(wordId);
				return [{ wordId, passageId }];
			}),
		);
		if (place.id === placeId) return wall;
	}
	return [];
}

const homes = new Map<string, string>();

/** The grove that asks a word: the one whose wall it is in. A word that is in no wall is asked in the first grove. */
export function homeOfWord(wordId: string): string {
	if (!homes.size) for (const { id } of PLACES) for (const one of wallOf(id)) homes.set(one.wordId, id);
	return homes.get(wordId) ?? PLACES[0].id;
}

/** The places of the wall as they lie: words with a stone in the order those came, then the rest as they are met. */
export function wallInOrder(placeId: string, saved: VocabularyProgress, met: Map<string, number>): WallPlace[] {
	const rank = ({ wordId }: WallPlace) =>
		saved[wordId]?.laidAt ?? (met.has(wordId) ? Number.MAX_SAFE_INTEGER : Infinity);
	return wallOf(placeId)
		.map((place, index) => ({ place, index, at: rank(place) }))
		.sort((a, b) => (a.at === b.at ? a.index - b.index : a.at - b.at))
		.map(({ place }) => place);
}

/** Word id to when the learner first met it. */
export function metWords(learned: LearnedPassages): Map<string, number> {
	const met = new Map<string, number>();
	for (const [passageId, at] of Object.entries(learned)) {
		for (const id of wordsOfPassage(passageId)) met.set(id, Math.min(at, met.get(id) ?? at));
	}
	return met;
}

const isLaid = (word?: WordProgress) => Boolean(word && (word.firm || word.stones >= STONE_RULES.finished));

/**
 * Every word round the grove has its stones, or they all had them once. The stones of a
 * finished wall are firm, so it stays finished when a later passage brings more words.
 */
export function isWallFinished(saved: VocabularyProgress, placeId: string): boolean {
	const wall = wallOf(placeId);
	const firm = wall.filter(({ wordId }) => saved[wordId]?.firm).length;
	return wall.length > 0 && (firm * 2 > wall.length || wall.every(({ wordId }) => isLaid(saved[wordId])));
}

/** Makes the stones of each finished wall stay. */
function withFirmWalls(saved: VocabularyProgress): VocabularyProgress {
	if (!STONE_RULES.finishedStays) return saved;
	const out = { ...saved };
	for (const { id } of PLACES) {
		if (!isWallFinished(out, id)) continue;
		for (const { wordId } of wallOf(id)) {
			if (isLaid(out[wordId]) && !out[wordId].firm) out[wordId] = { ...out[wordId], firm: true };
		}
	}
	return out;
}

/**
 * Elephants visit a grove, and knock stones loose from words that are overdue,
 * the longest overdue first. Call it once for each visit. The next right answer
 * to a word puts a stone back.
 */
export function knockStones(
	saved: VocabularyProgress,
	placeId: string,
	now: number,
): { saved: VocabularyProgress; knocked: string[] } {
	if (isWallFinished(saved, placeId)) return { saved, knocked: [] };
	const today = dayNumber(now);
	const loose = wallOf(placeId)
		.map(({ wordId }) => wordId)
		.filter((id) => {
			const word = saved[id];
			return word && !word.firm && word.stones > 0 && dayNumber(word.dueAt) < today;
		})
		.sort((a, b) => saved[a].dueAt - saved[b].dueAt);
	const knocked = loose.slice(0, Math.ceil(loose.length * STONE_RULES.elephantShare));
	const out = { ...saved };
	for (const id of knocked) out[id] = { ...out[id], stones: out[id].stones - 1, knockedAt: now };
	return { saved: out, knocked };
}

/** Asked at most once a day, for the first time as soon as its passage is learned. */
const canAsk = (word: WordProgress | undefined, now: number) =>
	!word || dayNumber(word.lastAt) < dayNumber(now);

/** Words to ask now, most overdue first, then new ones. */
export function dueWords(
	learned: LearnedPassages,
	saved: VocabularyProgress,
	now: number,
): string[] {
	const today = dayNumber(now);
	const due: Array<{ id: string; isNew: number; at: number }> = [];
	for (const [id, metAt] of metWords(learned)) {
		const word = saved[id];
		if (!canAsk(word, now)) continue;
		if (!word) due.push({ id, isNew: 1, at: metAt });
		else if (dayNumber(word.dueAt) <= today) due.push({ id, isNew: 0, at: word.dueAt });
	}
	return due.sort((a, b) => a.isNew - b.isNew || a.at - b.at).map(({ id }) => id);
}

/** `alone`: the word by itself. `piece`: a part of a long word. `alike`: beside words it can be taken for. `line`: in a line. */
export type QuestionKind = "alone" | "piece" | "alike" | "line";
export type WordQuestion = {
	/** The word whose progress the answer changes. */
	wordId: string;
	kind: QuestionKind;
	/** Drawn and checked like any other question. */
	item: SingleChoiceItem | MatchItem;
	/** The Pāli to show large above the answers: a word, or a line with `focus` lit up. */
	show?: { pali: string; focus?: string; passageId?: string };
};

type Random = () => number;
/** The same numbers for the same word on the same day, so that a reload asks the same. */
function randomFor(text: string): Random {
	let state = 2166136261;
	for (const letter of text) state = Math.imul(state ^ (letter.codePointAt(0) ?? 0), 16777619);
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const isClose = (a: string, b: string) => CLOSE.some((group) => group.includes(a) && group.includes(b));

/** Meanings of other words of the same kind, from words already met where there are enough. */
function wrongMeanings(word: CourseWord, met: Set<string>, count: number, random: Random): string[] {
	const others = shuffled(
		WORDS.filter(
			(other) =>
				other.id !== word.id &&
				other.kind === word.kind &&
				other.meaning !== word.meaning &&
				!isClose(other.id, word.id),
		),
		random,
	);
	const known = others.filter(({ id }) => met.has(id));
	const rest = others.filter(({ id }) => !met.has(id));
	return unique([...known, ...rest].map(({ meaning }) => meaning)).slice(0, count);
}

function choice(
	id: string,
	prompt: string,
	answer: string,
	wrong: string[],
	explanation: string,
	random: Random,
): SingleChoiceItem {
	const texts = shuffled([answer, ...wrong], random);
	return {
		id,
		kind: "single",
		skill: "meaning",
		prompt,
		options: texts.map((text, index) => ({ id: `o${index}`, text })),
		correct: `o${texts.indexOf(answer)}`,
		hints: [],
		explanation,
		grammarRuleIds: [],
	};
}

const madeOf = ({ pieces }: CourseWord) =>
	pieces ? pieces.map(([pali, meaning]) => `${pali}, “${meaning}”`).join(" + ") : "";
const explain = (word: CourseWord) =>
	`${word.id} is “${word.meaning}”.${word.pieces ? ` It is made of ${madeOf(word)}.` : ""}`;

function askAlone(word: CourseWord, met: Set<string>, random: Random): WordQuestion {
	return {
		wordId: word.id,
		kind: "alone",
		show: { pali: word.id },
		item: choice(
			`word-${word.id}-alone`,
			"What does this word mean?",
			word.meaning,
			wrongMeanings(word, met, 3, random),
			explain(word),
			random,
		),
	};
}

/** What each known word and piece of a word means. */
function knownPieces(met: Set<string>): Map<string, string> {
	const known = new Map<string, string>();
	for (const id of met) {
		const word = byId.get(id);
		if (!word) continue;
		for (const [pali, meaning] of word.pieces ?? []) if (!known.has(pali)) known.set(pali, meaning);
	}
	for (const id of met) known.set(id, byId.get(id)?.meaning ?? "");
	return known;
}

/** Such as “seeing impermanence” and “the perception of impermanence”: only a close piece differs. */
const meansNearly = (a: string[], b: string[]) =>
	a.every((piece, index) => piece === b[index] || isClose(piece, b[index]));

/** A new word that shares something with this one, or else a part of the word itself. */
function askPiece(word: CourseWord, met: Set<string>, random: Random): WordQuestion | null {
	const known = knownPieces(met);
	const own = new Set([word.id, ...(word.pieces ?? []).map(([pali]) => pali)]);
	const fresh = shuffled(
		NEW_WORDS.filter(
			({ pieces }) => pieces.some((piece) => own.has(piece)) && pieces.every((piece) => known.has(piece)),
		),
		random,
	)[0];
	if (fresh) {
		// The nearest wrong answers share a piece, so both pieces have to be known.
		const shares = ({ pieces }: { pieces: string[] }) =>
			pieces.some((piece) => fresh.pieces.includes(piece)) ? 0 : 1;
		const wrong = shuffled(NEW_WORDS, random)
			.filter(({ meaning, pieces }) => meaning !== fresh.meaning && !meansNearly(pieces, fresh.pieces))
			.sort((a, b) => shares(a) - shares(b))
			.slice(0, 3)
			.map(({ meaning }) => meaning);
		return {
			wordId: word.id,
			kind: "piece",
			show: { pali: fresh.word },
			item: choice(
				`word-${word.id}-piece`,
				"This word is new, but you know its parts. What does it mean?",
				fresh.meaning,
				wrong,
				`${fresh.word} is made of ${fresh.pieces.map((piece) => `${piece}, “${known.get(piece)}”`).join(" + ")}.`,
				random,
			),
		};
	}
	if (!word.pieces) return null;
	// “Not”, “right” and names give themselves away.
	const pieces = word.pieces.filter(
		([pali, meaning]) => !["a", "an", "sammā"].includes(pali) && pali !== meaning.toLowerCase(),
	);
	const [pali, meaning] = shuffled(pieces, random)[0];
	const others = shuffled(
		WORDS.flatMap((other) => other.pieces ?? []).filter(([other]) => other !== pali && !isClose(other, pali)),
		random,
	)
		.map(([, other]) => other)
		.filter((other) => !other.includes(meaning) && !meaning.includes(other));
	// The word's other parts are the best wrong answers.
	const near = word.pieces.filter(([other]) => other !== pali).map(([, other]) => other);
	return {
		wordId: word.id,
		kind: "piece",
		show: { pali: word.id, focus: pali },
		item: choice(
			`word-${word.id}-piece`,
			`What does the part “${pali}” mean here?`,
			meaning,
			unique([...near.filter((other) => other !== meaning), ...others]).slice(0, 3),
			explain(word),
			random,
		),
	};
}

/** The word and one it can be taken for, with a second such pair when the learner knows one. */
function askAlike(word: CourseWord, met: Set<string>, random: Random): WordQuestion | null {
	const known = knownPieces(met);
	const pairs = shuffled(
		LOOKALIKES.filter((pair) => pair.every((side) => known.has(side))),
		random,
	);
	const own = pairs.find((pair) => pair.includes(word.id));
	if (!own) return null;
	const meanings = (pair: string[]) => pair.map((side) => known.get(side) ?? "");
	const taken = new Set(meanings(own));
	const other = pairs.find(
		(pair) =>
			!pair.some((side) => own.includes(side) || own.some((mine) => isClose(mine, side))) &&
			!meanings(pair).some((meaning) => taken.has(meaning)),
	);
	const sides = shuffled([...own, ...(other ?? [])], random);
	if (sides.length < 4) {
		const wrong = meanings(own.filter((side) => side !== word.id));
		return {
			wordId: word.id,
			kind: "alike",
			show: { pali: word.id },
			item: choice(
				`word-${word.id}-alike`,
				"Look closely. What does this word mean?",
				word.meaning,
				unique([...wrong, ...wrongMeanings(word, met, 4, random)]).slice(0, 3),
				own.map((side) => `${side} is “${known.get(side)}”`).join(", and ") + ".",
				random,
			),
		};
	}
	return {
		wordId: word.id,
		kind: "alike",
		item: {
			id: `word-${word.id}-alike`,
			kind: "match",
			skill: "meaning",
			prompt: "These look alike. Match each word with its meaning.",
			pairs: sides.map((side): [string, string] => [side, known.get(side) ?? ""]),
			hints: [],
			explanation: own.map((side) => `${side} is “${known.get(side)}”`).join(", and ") + ".",
			grammarRuleIds: [],
		},
	};
}

/** The verse line, or the sentence, that has this form in it. */
function lineWith(passageId: string, form: string): string | null {
	const lines = (getSeed(passageId)?.pali ?? "").split(/\n+|(?<=[.?!;])\s+/);
	return lines.map((line) => line.trim()).find((line) => formsIn(line).includes(form)) ?? null;
}

function askInLine(
	word: CourseWord,
	learned: LearnedPassages,
	met: Set<string>,
	random: Random,
): WordQuestion | null {
	const senses = SENSES[word.id];
	const places = senses
		? senses.lines.filter(({ passageId }) => passageId in learned)
		: Object.keys(learned).flatMap((passageId) =>
				formsIn(getSeed(passageId)?.pali ?? "")
					.filter((form) => wordsOfForm(form).includes(word.id))
					.map((form) => ({ passageId, form, meaning: word.meaning })),
			);
	const place = shuffled(places, random)[0];
	const pali = place && lineWith(place.passageId, place.form);
	if (!place || !pali) return null;
	const joined = wordsOfForm(place.form).length > 1;
	const wrong = senses
		? senses.meanings.filter((meaning) => meaning !== place.meaning)
		: wrongMeanings(word, met, 3, random);
	return {
		wordId: word.id,
		kind: "line",
		show: { pali, focus: place.form, passageId: place.passageId },
		item: choice(
			`word-${word.id}-line`,
			senses || joined || place.form !== word.id
				? `What does ${word.id} mean in this line?`
				: "What does the marked word mean in this line?",
			place.meaning,
			wrong,
			senses ? `Here ${word.id} is “${place.meaning}”. The line decides.` : explain(word),
			random,
		),
	};
}

/** For a hint: a learned line that the word stands in, with its form there. */
export function lineOfWord(
	wordId: string,
	learned: LearnedPassages,
): { pali: string; focus: string; passageId: string } | null {
	for (const passageId of Object.keys(learned)) {
		const focus = formsIn(getSeed(passageId)?.pali ?? "").find((form) => wordsOfForm(form).includes(wordId));
		const pali = focus && lineWith(passageId, focus);
		if (focus && pali) return { pali, focus, passageId };
	}
	return null;
}

/** A question on one word. It is asked alone first, then in other ways in turn. */
export function askWord(
	wordId: string,
	learned: LearnedPassages,
	saved: VocabularyProgress,
	now: number,
): WordQuestion | null {
	const word = byId.get(wordId);
	if (!word) return null;
	const random = randomFor(`${wordId} ${dayNumber(now)}`);
	const met = new Set(metWords(learned).keys());
	const alone = askAlone(word, met, random);
	const stones = saved[wordId]?.stones ?? 0;
	// Until it has a stone, a word is asked in the plainest way.
	if (stones === 0) return alone;
	const parts = askPiece(word, met, random);
	const alike = askAlike(word, met, random);
	const inLine = askInLine(word, learned, met, random);
	const asked = saved[wordId]?.asked ?? 0;
	const apart = asked % 2 ? (parts ?? alike) : (alike ?? parts);
	if (stones === 1) return apart ?? inLine ?? alone;
	if (stones === 2) return inLine ?? apart ?? alone;
	const all = [parts, alike, inLine, alone].filter((question) => question !== null);
	return all[asked % all.length];
}

/**
 * The next questions of a grove, or of the whole course without one. Words asked today are out,
 * so ask for a round once and keep it while it lasts.
 */
export function todaysRound(
	learned: LearnedPassages,
	saved: VocabularyProgress,
	now: number,
	placeId?: string,
): WordQuestion[] {
	return dueWords(learned, saved, now)
		.filter((id) => !placeId || homeOfWord(id) === placeId)
		.slice(0, ROUND_SIZE)
		.flatMap((id) => askWord(id, learned, saved, now) ?? []);
}

/** How many words wait: what is left of the round that is open, or else the size of the next one. */
export function wordsWaiting(
	round: { questions: unknown[]; right: unknown[] } | null,
	learned: LearnedPassages,
	saved: VocabularyProgress,
	now: number,
	placeId?: string,
): number {
	const left = round ? round.questions.length - round.right.length : 0;
	return left || todaysRound(learned, saved, now, placeId).length;
}

/** The first answer to a word on a day. A second on the same day changes nothing. After a hint, a word comes back sooner. */
export function answerWord(
	saved: VocabularyProgress,
	learned: LearnedPassages,
	wordId: string,
	right: boolean,
	now: number,
	hinted = false,
): VocabularyProgress {
	const metAt = metWords(learned).get(wordId);
	const before = saved[wordId];
	if (metAt === undefined || !canAsk(before, now)) return saved;
	const memory = afterRecall(
		before?.memory ?? newMemory(),
		Math.max(1, dayNumber(now) - dayNumber(before?.lastAt ?? metAt)),
		!right ? "missed" : hinted ? "hint" : "clear",
	);
	const stones = before?.stones ?? 0;
	const firm = before?.firm;
	const laidAt = before?.laidAt ?? (right ? now : undefined);
	return withFirmWalls({
		...saved,
		[wordId]: {
			memory,
			dueAt: now + (right ? gapDays(memory) : 1) * DAY_MS,
			lastAt: now,
			asked: (before?.asked ?? 0) + 1,
			stones: right
				? Math.min(STONE_RULES.high, stones + 1)
				: Math.max(0, stones - (firm ? 0 : STONE_RULES.lostOnMiss)),
			...(laidAt === undefined ? {} : { laidAt }),
			...(firm ? { firm } : {}),
		},
	});
}

const isTime = (value: unknown): value is number =>
	typeof value === "number" && Number.isFinite(value) && value >= 0;
const isIn = (value: unknown, low: number, high: number): value is number =>
	typeof value === "number" && value >= low && value <= high;

/** Keeps only known words and sound values. */
export function sanitizeVocabulary(raw: unknown): VocabularyProgress {
	const out: VocabularyProgress = {};
	if (!raw || typeof raw !== "object") return out;
	for (const [id, value] of Object.entries(raw)) {
		if (!byId.has(id) || !value || typeof value !== "object") continue;
		const { memory, dueAt, lastAt, asked, stones, laidAt, knockedAt, firm } = value as Partial<WordProgress>;
		if (!isTime(lastAt)) continue;
		const sound = isIn(memory?.stability, 0.001, 36500) && isIn(memory?.difficulty, 1, 10);
		out[id] = {
			memory: sound && memory ? { stability: memory.stability, difficulty: memory.difficulty } : newMemory(),
			dueAt: isTime(dueAt) ? Math.floor(dueAt) : lastAt + DAY_MS,
			lastAt: Math.floor(lastAt),
			asked: isTime(asked) ? Math.floor(asked) : 1,
			stones: firm === true ? STONE_RULES.high : isTime(stones) ? Math.min(STONE_RULES.high, Math.floor(stones)) : 0,
			// Absent rather than undefined: Firestore refuses undefined values.
			// Before the order was saved, the last answer is the nearest there is.
			...(isTime(laidAt)
				? { laidAt: Math.floor(laidAt) }
				: (isTime(stones) && stones > 0) || isTime(knockedAt) || firm === true
					? { laidAt: Math.floor(lastAt) }
					: {}),
			...(isTime(knockedAt) ? { knockedAt: Math.floor(knockedAt) } : {}),
			...(firm === true ? { firm } : {}),
		};
	}
	return out;
}

/**
 * For each word, the device that asked it last is right, also when it took a
 * stone away. After that, the one whose elephants came last. The stones of a
 * finished wall stay, whichever device finished it.
 */
export function mergeVocabulary(a: VocabularyProgress, b: VocabularyProgress): VocabularyProgress {
	const out = { ...a };
	const rank = (word: WordProgress) => [word.lastAt, word.knockedAt ?? 0, word.stones];
	for (const [id, theirs] of Object.entries(b)) {
		const mine = out[id];
		if (!mine) {
			out[id] = theirs;
			continue;
		}
		const [rm, rt] = [rank(mine), rank(theirs)];
		const differ = rm.findIndex((value, index) => value !== rt[index]);
		const last = differ >= 0 && rt[differ] > rm[differ] ? theirs : mine;
		const laidAt = Math.min(mine.laidAt ?? Infinity, theirs.laidAt ?? Infinity);
		out[id] = {
			...last,
			...(laidAt < Infinity ? { laidAt } : {}),
			...(mine.firm || theirs.firm ? { stones: STONE_RULES.high, firm: true } : {}),
		};
	}
	return withFirmWalls(out);
}

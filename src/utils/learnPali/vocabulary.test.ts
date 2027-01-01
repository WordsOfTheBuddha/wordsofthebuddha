import assert from "node:assert/strict";
import { test } from "node:test";
import { SEEDS, getSeed } from "../../data/learnPali";
import { PLACES } from "../../data/learnPali/places";
import { SEEDS as WRITTEN } from "../../data/learnPali/seeds";
import { CLOSE, FORMS, LOOKALIKES, NEW_WORDS, SENSES, WORDS } from "../../data/learnPali/vocabulary";
import { DAY_MS } from "./memory";
import { isItemCorrect } from "./normalize";
import {
	ROUND_SIZE,
	STONE_RULES,
	answerWord,
	askWord,
	dueWords,
	formsIn,
	getWord,
	isWallFinished,
	knockStones,
	lineOfWord,
	mergeVocabulary,
	metWords,
	sanitizeVocabulary,
	todaysRound,
	wordsWaiting,
	wallInOrder,
	wallOf,
	wordsOfForm,
	wordsOfPassage,
	type LearnedPassages,
	type VocabularyProgress,
	type WordProgress,
} from "./vocabulary";

const START = new Date(2026, 0, 5, 9).getTime();
const day = (count: number) => START + count * DAY_MS;
const ALL: LearnedPassages = Object.fromEntries(SEEDS.map(({ id }) => [id, START]));
const word = (extra: Partial<WordProgress> = {}): WordProgress => ({
	memory: { stability: 5, difficulty: 5 }, dueAt: day(9), lastAt: day(3), asked: 3, stones: 2, laidAt: day(3), ...extra,
});
const pieces = new Set(WORDS.flatMap((entry) => [entry.id, ...(entry.pieces ?? []).map(([pali]) => pali)]));

test("every word of every passage is in the list, and every listed word is in a passage", () => {
	const used = new Set<string>();
	for (const seed of WRITTEN) {
		for (const form of formsIn(seed.pali)) {
			const ids = wordsOfForm(form);
			assert.ok(ids.length || FORMS.has(form), `${form} in ${seed.id}`);
			for (const id of ids) {
				assert.ok(getWord(id), `${id} for ${form}`);
				used.add(id);
			}
		}
	}
	assert.deepEqual(WORDS.filter(({ id }) => !used.has(id)).map(({ id }) => id), []);
	assert.equal(new Set(WORDS.map(({ id }) => id)).size, WORDS.length);
	const forms = new Set(WRITTEN.flatMap(({ pali }) => formsIn(pali)));
	assert.deepEqual([...FORMS.keys()].filter((form) => !forms.has(form)), []);
});

test("lookalikes, close words, senses and new words use words the course has", () => {
	for (const side of [...LOOKALIKES.flat(), ...NEW_WORDS.flatMap((entry) => entry.pieces)]) {
		assert.ok(pieces.has(side), side);
	}
	for (const side of CLOSE.flat()) assert.ok(pieces.has(side), side);
	for (const [id, { meanings, lines }] of Object.entries(SENSES)) {
		assert.ok(getWord(id), id);
		for (const { passageId, form, meaning } of lines) {
			assert.ok(meanings.includes(meaning), meaning);
			assert.ok(formsIn(getSeed(passageId)?.pali ?? "").includes(form), `${form} in ${passageId}`);
		}
	}
});

test("the wall has each word of the grove once, passage by passage", () => {
	const [{ id, seedIds }] = PLACES;
	const wall = wallOf(id);
	assert.equal(new Set(wall.map(({ wordId }) => wordId)).size, wall.length);
	assert.deepEqual(new Set(wall.map(({ wordId }) => wordId)), new Set(seedIds.flatMap(wordsOfPassage)));
	const order = wall.map(({ passageId }) => seedIds.indexOf(passageId));
	assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test("words can be asked as soon as their passage is learned, ten at a time and once a day", () => {
	const learned = { "craving-arising": START };
	const now = START + 1000;
	const round = todaysRound(learned, {}, now);
	assert.equal(round.length, ROUND_SIZE);
	assert.ok(round.every(({ kind }) => kind === "alone"));
	assert.deepEqual(todaysRound(learned, {}, now), round, "a reload asks the same");
	let saved: VocabularyProgress = {};
	const met = metWords(learned).size;
	for (let asked = 0; asked < met; ) {
		const next = todaysRound(learned, saved, now);
		assert.equal(next.length, Math.min(ROUND_SIZE, met - asked));
		for (const { wordId } of next) saved = answerWord(saved, learned, wordId, true, now);
		asked += next.length;
	}
	assert.deepEqual(todaysRound(learned, saved, now), [], "none twice on a day");
	assert.ok(todaysRound(learned, saved, day(9)).length > 0);
});

test("a grove asks only for the words of its own wall, and every word is asked in one grove", () => {
	const [first, next] = PLACES;
	const learned = Object.fromEntries([...first.seedIds.slice(0, 8), next.seedIds[0], "metta-verse"].map((id) => [id, START]));
	const now = START + 1000;
	const inWall = (placeId: string) => new Set(wallOf(placeId).map(({ wordId }) => wordId));
	const askedIn = (placeId: string) => {
		let saved: VocabularyProgress = {};
		const asked: string[] = [];
		for (let round = todaysRound(learned, saved, now, placeId); round.length; round = todaysRound(learned, saved, now, placeId)) {
			assert.equal(wordsWaiting(null, learned, saved, now, placeId), round.length);
			for (const { wordId } of round) {
				saved = answerWord(saved, learned, wordId, true, now);
				asked.push(wordId);
			}
		}
		return asked;
	};
	const there = askedIn(next.id);
	assert.ok(there.length > 1 && there.every((id) => inWall(next.id).has(id)));
	assert.ok(askedIn(first.id).every((id) => !inWall(next.id).has(id)));
	const all = PLACES.flatMap(({ id }) => askedIn(id));
	assert.equal(new Set(all).size, all.length);
	assert.deepEqual(new Set(all), new Set(metWords(learned).keys()));
});

test("the words that wait are the rest of the round, and then the next round", () => {
	const learned = { "craving-arising": START };
	const now = START + 1000;
	const met = metWords(learned).size;
	assert.ok(met > ROUND_SIZE, "there is a second round");
	let saved: VocabularyProgress = {};
	let asked = 0;
	assert.equal(wordsWaiting(null, learned, saved, now), ROUND_SIZE);
	while (asked < met) {
		const questions = todaysRound(learned, saved, now);
		const round = { questions, right: [] as boolean[] };
		for (const { wordId } of questions) {
			assert.equal(wordsWaiting(round, learned, saved, now), questions.length - round.right.length);
			saved = answerWord(saved, learned, wordId, true, now);
			round.right.push(true);
		}
		asked += questions.length;
		// The last answer is still on screen, and then the round is over: both show the next round.
		const next = Math.min(ROUND_SIZE, met - asked);
		assert.equal(wordsWaiting(round, learned, saved, now), next);
		assert.equal(wordsWaiting(null, learned, saved, now), next);
		assert.equal(todaysRound(learned, saved, now).length, next, "as many as are then asked");
	}
	assert.equal(wordsWaiting(null, learned, saved, now), 0, "none is left today");
});

test("every question has its answer once and no wrong answer that is also right", () => {
	for (const learned of [ALL, { "craving-arising": START }, { "safe-refuge": START, "not-mine": START }]) {
		for (const id of metWords(learned as LearnedPassages).keys()) {
			for (let count = 0; count < 12; count++) {
				const saved = { [id]: word({ stones: Math.min(3, count), asked: count }) };
				const question = askWord(id, learned as LearnedPassages, saved, day(20 + count));
				assert.ok(question, id);
				const { item } = question;
				if (item.kind === "match") {
					assert.equal(item.pairs.length, 4, id);
					assert.equal(new Set(item.pairs.map(([, meaning]) => meaning)).size, 4, id);
					assert.ok(isItemCorrect(item, item.pairs.map(([, meaning]) => meaning)));
					continue;
				}
				const texts = item.options.map(({ text }) => text);
				assert.ok(texts.length >= 3, id);
				assert.equal(new Set(texts).size, texts.length, `${id}: ${texts}`);
				assert.ok(texts.every(Boolean) && item.options.some((option) => option.id === item.correct), id);
				if (question.kind !== "alone") continue;
				for (const { id: other, meaning } of WORDS) {
					if (other === id || meaning === getWord(id)?.meaning || !texts.includes(meaning)) continue;
					assert.ok(!CLOSE.some((group) => group.includes(id) && group.includes(other)), `${id} and ${other}`);
				}
			}
		}
	}
});

test("each stone brings a different way of asking", () => {
	const ask = (stones: number) => askWord("bhavataṇhā", ALL, { bhavataṇhā: word({ stones, asked: stones }) }, day(20))?.kind;
	assert.deepEqual([ask(0), ask(1), ask(2)], ["alone", "piece", "line"]);
	assert.equal(askWord("soka", ALL, { soka: word({ stones: 1, asked: 2 }) }, day(20))?.kind, "alike");
	const sense = askWord("dhamma", ALL, { dhamma: word() }, day(20));
	assert.equal(sense?.kind, "line");
	assert.ok(sense?.show?.pali && formsIn(sense.show.pali).includes(sense.show.focus ?? ""));
});

test("a new word is asked only when all its parts are known", () => {
	const learned = { "craving-arising": START };
	const met = new Set(metWords(learned).keys());
	const known = new Set([...met].flatMap((id) => [id, ...(getWord(id)?.pieces ?? []).map(([pali]) => pali)]));
	for (const id of met) {
		for (let count = 1; count < 20; count += 2) {
			const question = askWord(id, learned, { [id]: word({ stones: 1, asked: count }) }, day(count));
			const fresh = NEW_WORDS.find((entry) => entry.word === question?.show?.pali);
			if (question?.kind === "piece" && fresh) assert.ok(fresh.pieces.every((piece) => known.has(piece)), fresh.word);
		}
	}
});

test("a right answer sets one stone a day up to three, and a miss takes the top one", () => {
	const learned = { "craving-arising": START };
	let saved: VocabularyProgress = {};
	const answer = (right: boolean, at: number) => (saved = answerWord(saved, learned, "taṇhā", right, at)).taṇhā;
	assert.equal(answerWord(saved, learned, "taṇhā", true, START + 5).taṇhā.stones, 1, "as soon as it is learned");
	assert.equal(answer(true, day(1)).stones, 1);
	assert.equal(answer(true, day(1) + 60_000).stones, 1, "once a day");
	assert.equal(answer(true, day(2)).stones, 2);
	assert.equal(answer(true, day(5)).stones, 3);
	assert.equal(answer(true, day(12)).stones, STONE_RULES.high);
	const missed = answer(false, day(30));
	assert.equal(missed.stones, 2);
	assert.deepEqual(dueWords(learned, { taṇhā: missed }, day(31))[0], "taṇhā");
	assert.equal(answer(true, day(31)).stones, 3);
	assert.deepEqual(answerWord({}, learned, "soka", true, day(3)), {}, "a word not met yet");
});

const DEER = PLACES[0].id;
const wallWith = (extra: Partial<WordProgress>): VocabularyProgress =>
	Object.fromEntries(wallOf(DEER).map(({ wordId }) => [wordId, word(extra)]));

test("elephants knock stones loose in proportion to the overdue words", () => {
	const ids = wallOf(DEER).map(({ wordId }) => wordId);
	const saved = wallWith({});
	assert.deepEqual(knockStones(saved, DEER, day(9)).knocked, [], "due today is not overdue");
	for (const count of [1, 4, 10]) {
		const some = { ...saved };
		ids.slice(0, count).forEach((id, index) => (some[id] = word({ dueAt: day(8 - index / 10) })));
		const visit = knockStones(some, DEER, day(9));
		assert.equal(visit.knocked.length, Math.ceil(count * STONE_RULES.elephantShare));
		assert.equal(visit.knocked[0], ids[count - 1], "the longest overdue first");
		assert.deepEqual(visit.saved[visit.knocked[0]], { ...some[visit.knocked[0]], stones: 1, knockedAt: day(9) });
		assert.equal(visit.saved[ids[20]], saved[ids[20]]);
	}
	assert.deepEqual(knockStones(wallWith({ stones: 0 }), DEER, day(20)).knocked, []);
	const back = answerWord({ [ids[0]]: word({ stones: 1, knockedAt: day(9) }) }, ALL, ids[0], true, day(10))[ids[0]];
	assert.equal(back.stones, 2);
	assert.ok(!("knockedAt" in back));
});

test("a finished wall stays finished", () => {
	const last = wallOf(DEER)[0].wordId;
	const almost = { ...wallWith({ stones: 3 }), [last]: word({ stones: 2 }) };
	assert.equal(isWallFinished(almost, DEER), false);
	assert.ok(knockStones(almost, DEER, day(30)).knocked.length > 0);
	const done = answerWord(almost, ALL, last, true, day(30));
	assert.ok(isWallFinished(done, DEER));
	const missed = answerWord(done, ALL, last, false, day(40));
	assert.equal(missed[last].stones, 3);
	assert.equal(missed[last].dueAt, day(41), "it is still asked again");
	assert.deepEqual(knockStones(missed, DEER, day(300)).knocked, []);
	assert.deepEqual(sanitizeVocabulary(missed), missed);
	// A later passage brings more words, and none of them has a stone yet.
	const more = wallOf(DEER).slice(0, 12).map(({ wordId }) => wordId);
	const grown = Object.fromEntries(Object.entries(done).filter(([id]) => !more.includes(id)));
	assert.ok(isWallFinished(grown, DEER));
	assert.deepEqual(knockStones(grown, DEER, day(90)).knocked, []);
	// Another device missed a word later, not knowing that the wall was finished.
	const other = { ...almost, [last]: word({ stones: 1, lastAt: day(50) }) };
	assert.ok(isWallFinished(mergeVocabulary(done, other), DEER));
	assert.deepEqual(mergeVocabulary(done, other), mergeVocabulary(other, done));
});

test("saved words are cleaned, and the device that asked last is kept", () => {
	const good = word();
	assert.deepEqual(sanitizeVocabulary({ taṇhā: good }), { taṇhā: good });
	assert.deepEqual(sanitizeVocabulary(JSON.parse(JSON.stringify({ taṇhā: good, nope: good, soka: 4, loka: {} }))), { taṇhā: good });
	assert.equal(sanitizeVocabulary({ taṇhā: { ...good, stones: 99 } }).taṇhā.stones, 3);
	assert.deepEqual(sanitizeVocabulary(null), {});
	const later = word({ stones: 1, lastAt: day(6) });
	assert.deepEqual(mergeVocabulary({ taṇhā: good }, { taṇhā: later, soka: good }), { taṇhā: later, soka: good });
	assert.deepEqual(mergeVocabulary({ taṇhā: later }, { taṇhā: good }), { taṇhā: later });
	const knocked = word({ stones: 1, knockedAt: day(12) });
	assert.deepEqual(mergeVocabulary({ taṇhā: good }, { taṇhā: knocked }), { taṇhā: knocked }, "a knock is not undone");
	assert.deepEqual(mergeVocabulary({ taṇhā: later }, { taṇhā: knocked }), { taṇhā: later }, "an answer elsewhere counts more");
	const more = word({ stones: 3 });
	assert.deepEqual(mergeVocabulary({ taṇhā: good }, { taṇhā: more }), mergeVocabulary({ taṇhā: more }, { taṇhā: good }));
});

test("stones lie in the order they were first laid, from the gate on", () => {
	const ids = wallOf(DEER).map(({ wordId }) => wordId);
	const met = new Map([[ids[2], day(1)], [ids[3], day(1)], [ids[5], day(1)]]);
	let saved = answerWord({}, ALL, ids[5], true, day(5));
	saved = answerWord(saved, ALL, ids[2], true, day(6));
	const order = () => wallInOrder(DEER, saved, met).map(({ wordId }) => wordId);
	assert.deepEqual(order().slice(0, 4), [ids[5], ids[2], ids[3], ids[0]]);
	assert.equal(order().length, ids.length);
	// Neither a second stone, nor a miss, nor an elephant moves a word.
	saved = answerWord(saved, ALL, ids[5], true, day(40));
	saved = answerWord(saved, ALL, ids[5], false, day(200));
	saved = { ...saved, [ids[2]]: { ...saved[ids[2]], stones: 0, knockedAt: day(201) } };
	assert.deepEqual(order().slice(0, 2), [ids[5], ids[2]]);
	// Groves from before the order was saved take the last answer, once and for all.
	const { laidAt: _, ...old } = saved[ids[5]];
	assert.equal(sanitizeVocabulary({ [ids[5]]: old })[ids[5]].laidAt, old.lastAt);
	assert.ok(!("laidAt" in answerWord({}, ALL, ids[3], false, day(5))[ids[3]]));
});

test("every word has a line for its hint, and a hint brings the word back sooner", () => {
	const learned: LearnedPassages = Object.fromEntries(PLACES.flatMap(({ seedIds }) => seedIds.map((id) => [id, START])));
	for (const id of metWords(learned).keys()) {
		const line = lineOfWord(id, learned);
		assert.ok(line && formsIn(line.pali).includes(line.focus), id);
	}
	const plain = answerWord({}, learned, "taṇhā", true, day(1)).taṇhā;
	const hinted = answerWord({}, learned, "taṇhā", true, day(1), true).taṇhā;
	assert.equal(hinted.stones, 1);
	assert.ok(hinted.dueAt < plain.dueAt);
});

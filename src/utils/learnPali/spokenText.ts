/**
 * Turns what was heard into text for the answer box.
 *
 * The recogniser's spelling of Pāli is only a guide to the sounds, and it may
 * join or part words as it likes. So a word that sounds like one of the passage
 * is spelt, joined and parted as the passage has it. Anything else stays as it
 * was heard, and a word that was not heard is never put in: the learner should
 * see what is missing.
 */
import { soundsOf, toRoman } from "./recite";

/** How many words may be said together, or apart. */
const MOST_JOINED = 4;
/** The longest stretch, in words, that counts as having begun again. */
const LONGEST_RESTART = 12;

const bare = (word: string) => word.replace(/^[^\p{L}]+|[^\p{L}\p{M}]+$/gu, "");
const joined = (sounds: string[]) => sounds.join("").replace(/(.)\1+/g, "$1");
/** Broad sounds, with ñ also as many write it by ear: “sanya” for saññā. */
const sounds = (text: string) => joined([soundsOf(text).replace(/ny(?=[aeiou])/g, "n")]);
/** Where a vowel meets a vowel, Pāli often keeps only the second: pañca + upādāna is pañcupādāna. */
const elided = (parts: string[]) =>
	joined(parts.map((part, at) => (/^[aeiou]/.test(parts[at + 1] ?? "") ? part.replace(/[aeiou]$/, "") : part)));

/** Leaves out words said twice in a row, unless the passage repeats them too. */
function withoutRestarts(words: string[], passage: string): string[] {
	const out = [...words];
	const said = ` ${passage} `;
	for (let at = 0; at < out.length; at++) {
		for (let size = Math.min(LONGEST_RESTART, Math.floor((out.length - at) / 2)); size > 0; size--) {
			const first = out.slice(at, at + size).map(sounds).join(" ");
			const second = out.slice(at + size, at + 2 * size).map(sounds).join(" ");
			if (first !== second || said.includes(` ${first} ${first} `)) continue;
			out.splice(at, size);
			// The same words may have been said a third time.
			size = Math.min(LONGEST_RESTART, Math.floor((out.length - at) / 2)) + 1;
		}
	}
	return out;
}

export function spokenText(passage: string, heard: string): string {
	const words = passage
		.normalize("NFC")
		.toLowerCase()
		.split(/[\s\p{Pd}\u2212]+/u)
		.map(bare)
		.filter((word) => sounds(word));
	const want = words.map(sounds);
	const got = toRoman(heard)
		.normalize("NFC")
		.toLowerCase()
		.split(/[^\p{L}\p{M}]+/u)
		.filter(Boolean);

	/** Every stretch of the passage, by its sounds. */
	const places = new Map<string, { from: number; text: string }[]>();
	for (let size = 1; size <= MOST_JOINED; size++) {
		for (let from = 0; from + size <= words.length; from++) {
			const key = joined(want.slice(from, from + size));
			const place = { from, text: words.slice(from, from + size).join(" ") };
			places.set(key, [...(places.get(key) ?? []), place]);
		}
	}

	const out: string[] = [];
	let next = 0; // where in the passage the learner most likely is
	for (let at = 0; at < got.length; ) {
		let taken = 1;
		let text = got[at];
		for (let size = Math.min(MOST_JOINED, got.length - at); size > 0; size--) {
			const parts = got.slice(at, at + size).map(sounds);
			const found = places.get(joined(parts)) ?? places.get(elided(parts));
			if (!found) continue;
			const raw = got.slice(at, at + size).join(" ");
			const place = found.find((each) => each.text === raw) ?? found.find(({ from }) => from >= next) ?? found[0];
			text = place.text;
			taken = size;
			next = place.from + text.split(" ").length;
			break;
		}
		out.push(...text.split(" "));
		at += taken;
	}
	return withoutRestarts(out, want.join(" ")).join(" ");
}

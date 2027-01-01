/**
 * One file per word, fetched when the word is looked up, and a small index
 * that says which words have one. Written entries (src/data/padadipa/batch-*.json,
 * in the pilot's shape) and gathered ones (gathered.ts) share both, so the
 * drawer reads them the same way.
 */
import { automationKeyForText } from "../encyclopediaKey";
import { createEntries, formKey, type PadadipaData, type Passage, type Place } from "./entries";

export const WORDS_BASE = "/padadipa/v1";

/** How far a lookup can go by an entry on its own. */
export const GATHERED = 0;
export const WRITTEN = 1;
/** Gathered, with only a rare meaning in the glosses: DPD opens first. */
export const DPD_FIRST = 2;

/**
 * `[file, word, meaning, kind, other forms…]`: what a lookup and the word
 * search need before the entry itself is fetched.
 */
export type WordRow = [file: string, word: string, meaning: string, kind: 0 | 1 | 2, ...forms: string[]];

/** The page on a word as more than a word, marked where it is on a person. */
export type PageAbout = [slug: string, title: string, kind?: "person"];

export type WordIndex = {
	version: 1;
	/** Written words that nearly always have their first sense. */
	usual?: string[];
	/** Forms DPD traces to several words, with the one they are here. */
	forms?: Record<string, string>;
	/** The quality, topic, simile or person page on a word: its slug and title. */
	about?: Record<string, PageAbout>;
	words: WordRow[];
};

/** src/data/padadipa/lookups.json: what DPD's answer alone can't settle. */
export type Lookups = {
	/** Words whose glosses hold only a rare meaning, with the reason. */
	dpdFirst: Record<string, string>;
	forms: NonNullable<WordIndex["forms"]>;
};

/** A file name every host can serve, unique among `taken`. */
export function wordFileName(word: string, taken: Set<string>): string {
	const base =
		automationKeyForText(word)
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "")
			.slice(0, 100) || "word";
	let name = base;
	for (let n = 2; taken.has(name); n++) name = `${base}-${n}`;
	taken.add(name);
	return name;
}

/** Each word of a batch on its own, with only the passages it needs. */
export function splitEntries(data: PadadipaData): Map<string, PadadipaData> {
	const out = new Map<string, PadadipaData>();
	for (const [id, entry] of Object.entries(data.words)) {
		if (entry.dpd) continue;
		const passages: Passage[] = [];
		const moved = new Map<number, number>();
		const keep = ([p, i]: Place): Place => {
			if (!moved.has(p)) moved.set(p, passages.push(data.passages[p]) - 1);
			return [moved.get(p)!, i];
		};
		const word = {
			...entry,
			...(entry.s
				? {
						s: entry.s.map(([name, gloss, at, ...rest]) => [
							name,
							gloss,
							at && keep(at),
							...rest,
						]) as typeof entry.s,
					}
				: {}),
			...(entry.m
				? { m: entry.m.map(([name, at]): [string, Place] => [name, keep(at)]) }
				: {}),
			at: (entry.at ?? []).map(keep),
		};
		const forms = new Set([formKey(id)]);
		for (const P of passages)
			for (const w of P.k) if (w[3] === id) forms.add(formKey(P.pa.slice(w[0], w[1])));
		const ids = new Set(passages.map((P) => P.id));
		const mine = (key: string) =>
			forms.has(key) || key.startsWith(`${id}|`) || ids.has(key.replace(/\.\d+$/, ""));
		const only = (set: Record<string, string>) =>
			Object.fromEntries(Object.entries(set).filter(([key]) => mine(key)));
		out.set(id, {
			passages,
			words: { [id]: word },
			grammar: only(data.grammar),
			names: only(data.names),
		});
	}
	return out;
}

/** Forms that belong to one word of a batch and no other. */
export function formsOf(data: PadadipaData): Map<string, Set<string>> {
	const all = createEntries(data).forms();
	const uses = new Map<string, number>();
	for (const forms of all.values())
		for (const form of forms) uses.set(form, (uses.get(form) ?? 0) + 1);
	for (const forms of all.values())
		for (const form of forms) if (uses.get(form)! > 1) forms.delete(form);
	return all;
}

/**
 * Which meaning each word has in each paragraph, put together at build time
 * from two sources: the glosses in the translations, which stand in one
 * paragraph and give one meaning, and a file of picks made by rules for the
 * written entries. A gloss is a person's word, so it wins.
 */
import type { EncyclopediaEntry } from "../../types/encyclopedia";
import { entrySenses } from "../encyclopedia";
import type { DiscourseBlock } from "../encyclopediaPassages";
import type { Entry } from "./entries";
import { isWord, meaningsOf, writtenForms, type Blocks } from "./gathered";
import { pageWords, paragraphKey, pickForm, writePicks, type Pick, type Picks } from "./here";

/** src/data/padadipa/picks.json. Senses go by name, so an entry can reorder them. */
export type PicksFile = {
	version: 1;
	words: [string, string[]][];
	/** Words whose uses without a pick were read and have the first sense. */
	usual?: string[];
	picks: Picks;
};
/** src/data/padadipa/gloss-senses.json: sense name, gloss's English, pattern. */
export type GlossSenses = {
	words: Record<string, [string, string, string?][]>;
	/** Set phrases: a word's entry, its sense there, the words, and its form among them. */
	phrases?: [string, string, string, string?][];
};

/** `fit` is how much of the form the word's spelling accounts for. */
type Use = Pick & { fit: number; where: string };
type Paragraph = {
	forms: string[];
	uses: (Use | null)[];
	/** Places where two glosses don't agree. */
	split: Set<number>;
	/** Places in a set phrase, where neither a gloss nor a rule is asked. */
	fixed: Set<number>;
};

/** The sense a gloss plainly means in a written entry, or -1. */
export function senseOfGloss(
	entry: Entry,
	rules: GlossSenses["words"][string] | undefined,
	label: string,
	gloss: string,
): number {
	const said = label.toLowerCase().replace(/[[\]]/g, "").trim();
	const rule = rules?.find(
		([, labels, pattern]) =>
			labels.split("|").includes(said) &&
			(!pattern || new RegExp(pattern, "iu").test(gloss.trim())),
	);
	return rule ? (entry.s ?? []).findIndex(([name]) => name === rule[0]) : -1;
}

export function createPicks(
	blocks: Blocks,
	/** Every discourse a paragraph stands in, translated or not. */
	copies: (key: string) => ReadonlySet<string> = () => new Set(),
) {
	const paragraphs = new Map<string, Paragraph>();
	const keys = new Map<string, string>();
	const disagreements: {
		where: string;
		word: string;
		form: string;
		gloss: number;
		rules: number;
	}[] = [];

	/** A paragraph's words, by discourse and number. */
	const numbered = new Map<string, Map<number, DiscourseBlock>>();
	function paragraphOf(id: string, n: number): { block: DiscourseBlock; key: string } | null {
		if (!numbered.has(id))
			numbered.set(id, new Map([...(blocks(id)?.values() ?? [])].map((b) => [b.paragraph, b])));
		const block = numbered.get(id)!.get(n);
		if (!block?.pali) return null;
		let key = keys.get(block.pali);
		if (!key) keys.set(block.pali, (key = paragraphKey(block.pali)));
		if (!paragraphs.has(key)) {
			const forms = pageWords(block.pali).map(pickForm);
			paragraphs.set(key, { forms, uses: forms.map(() => null), split: new Set(), fixed: new Set() });
		}
		return { block, key };
	}

	function put(key: string, at: number, use: Use) {
		const { uses, split, fixed } = paragraphs.get(key)!;
		if (fixed.has(at)) return;
		const before = uses[at];
		// The same paragraph can stand in several discourses, and two words can
		// be alike.
		if (!before || (before.word !== use.word && use.fit > before.fit)) uses[at] = use;
		else if (before.word === use.word && before.sense !== use.sense) split.add(at);
	}

	/** Every paragraph a word is glossed in, with the glosses' senses in order. */
	function* glossed(entry: EncyclopediaEntry, senseOf: (key: string) => number) {
		const at = new Map<string, { id: string; n: number; senses: [number, number][] }>();
		for (const sense of entrySenses(entry)) {
			const pick = senseOf(sense.automationKey);
			for (const { id, paragraphs: list } of sense.occurrences ?? [])
				for (const n of list ?? []) {
					const found = paragraphOf(id, n);
					if (!found) continue;
					const place = found.block.english.indexOf(`::${sense.gloss ?? ""}`);
					const name = `${id}~${n}`;
					if (!at.has(name)) at.set(name, { id, n, senses: [] });
					at.get(name)!.senses.push([place, pick]);
				}
		}
		for (const { id, n, senses } of at.values()) {
			const { key } = paragraphOf(id, n)!;
			yield {
				key,
				where: `${id}#${n}`,
				senses: senses.sort((a, b) => a[0] - b[0]).map(([, pick]) => pick),
			};
		}
	}

	/**
	 * Where the word stands in a paragraph. `alone` is false when it is also
	 * part of a longer word there, which may be the one the gloss is for.
	 */
	const placesOf = (key: string, test: ReturnType<typeof isWord>) => {
		const { forms } = paragraphs.get(key)!;
		const all = forms.map((_, i) => i);
		const sure = all.filter((i) => test.surely(forms[i]));
		const places = sure.length ? sure : all.filter((i) => test.byStem(forms[i]));
		const within = all.filter((i) => test.inside(forms[i]) && !places.includes(i));
		return { places, alone: !within.length };
	};
	/** How much of a token the word's own spelling accounts for. */
	const fitOf = (names: string[], token: string) =>
		Math.max(
			...names.map((name) => {
				let same = 0;
				while (same < name.length && name[same] === token[same]) same++;
				return same;
			}),
		);

	/** Meanings glossed in another paragraph: key, form, then discourse and pick. */
	const nearby = new Map<string, Map<string, Map<string, Pick>>>();
	/** A discourse's word forms under their first letters, with their paragraphs. */
	const formsIn = new Map<string, Map<string, Map<string, Set<string>>>>();
	function formsOf(id: string) {
		let forms = formsIn.get(id);
		if (!forms) {
			formsIn.set(id, (forms = new Map()));
			for (const n of [...(blocks(id)?.values() ?? [])].map((b) => b.paragraph)) {
				const found = paragraphOf(id, n);
				for (const form of found ? paragraphs.get(found.key)!.forms : []) {
					const start = form.slice(0, 2);
					if (!forms.has(start)) forms.set(start, new Map());
					const list = forms.get(start)!;
					if (!list.has(form)) list.set(form, new Set());
					list.get(form)!.add(found!.key);
				}
			}
		}
		return forms;
	}
	/** Translations gloss a word once, so its meaning there holds for the rest. */
	function addNearby(id: string, word: string, sense: number, names: string[]) {
		const test = isWord(names);
		const starts = new Set(names.map((name) => pickForm(name).slice(0, 2)));
		for (const start of starts)
			for (const [form, keys] of formsOf(id).get(start) ?? []) {
				if (!test.surely(form)) continue;
				for (const key of keys) {
					if (!nearby.has(key)) nearby.set(key, new Map());
					const forms = nearby.get(key)!;
					if (!forms.has(form)) forms.set(form, new Map());
					const at = forms.get(form)!;
					const before = at.get(id);
					// Two words the form could be: neither is sure.
					at.set(id, before && before.word !== word ? { word: "", sense: -1 } : { word, sense });
				}
			}
	}
	/** What every discourse with this paragraph says of a form, if they agree. */
	function agreed(key: string, form: string): Pick | null {
		const said = nearby.get(key)?.get(form);
		if (!said) return null;
		const [first] = said.values();
		return first.word &&
			[...said.values()].every((x) => x.word === first.word && x.sense === first.sense) &&
			[...copies(key)].every((id) => said.has(id))
			? first
			: null;
	}

	/** A gathered word: its meanings are the glosses themselves. */
	function addGathered(entry: EncyclopediaEntry, word: string) {
		const names = writtenForms(entry);
		const test = isWord(names);
		const rows = meaningsOf(entry);
		const senseOf = (key: string) => rows.findIndex((row) => row.keys.includes(key));
		for (const { key, where, senses } of glossed(entry, senseOf)) {
			const { places, alone } = placesOf(key, test);
			const one = new Set(senses).size === 1;
			if (rows.length > 1 && !alone) continue;
			if (!one && senses.length !== places.length) continue;
			places.forEach((at, i) => {
				const sense = senses[one ? 0 : i];
				const fit = fitOf(names, paragraphs.get(key)!.forms[at]);
				if (sense >= 0) put(key, at, { word, sense, fit, where });
			});
		}
		if (rows.length < 2) return;
		const inDiscourse = new Map<string, Set<number>>();
		for (const sense of entrySenses(entry))
			for (const { id } of sense.occurrences ?? []) {
				if (!inDiscourse.has(id)) inDiscourse.set(id, new Set());
				inDiscourse.get(id)!.add(senseOf(sense.automationKey));
			}
		for (const [id, [sense, ...others]] of [...inDiscourse].map(([id, set]) => [id, [...set]] as const))
			// "[purification of] mind" is worded for its own sentence.
			if (sense >= 0 && !others.length && !rows[sense].name.includes("["))
				addNearby(id, word, sense, names);
	}

	/**
	 * A written entry has senses of its own, and one paragraph can use several
	 * (`diṭṭheva dhamme` beside the Dhamma), so a gloss speaks only for a word
	 * that stands there as often as it is glossed.
	 */
	function addWritten(entry: EncyclopediaEntry, word: string, own: Entry, plain: GlossSenses) {
		if ((own.s?.length ?? 0) < 2) return;
		const names = [...writtenForms(entry), word];
		const test = isWord(names);
		const senses = new Map(
			entrySenses(entry).map((sense) => [
				sense.automationKey,
				senseOfGloss(own, plain.words[word], sense.label ?? "", sense.gloss ?? ""),
			]),
		);
		for (const { key, where, senses: found } of glossed(entry, (k) => senses.get(k) ?? -1)) {
			const { places, alone } = placesOf(key, test);
			if (!alone || found.length !== places.length) continue;
			places.forEach((at, i) => {
				if (found[i] >= 0)
					put(key, at, { word, sense: found[i], fit: 99, where });
			});
		}
	}

	/**
	 * Words that always mean one thing in a set phrase, like `sati` in `sati vā
	 * upādisese`, in every paragraph of the site. To be called before the rest.
	 */
	function addPhrases(
		phrases: GlossSenses["phrases"],
		own: ReadonlyMap<string, Entry>,
		texts: Iterable<string>,
	) {
		const found = (phrases ?? []).map(([word, name, phrase, form = word]) => ({
			word,
			form: pickForm(form),
			sense: own.get(word)?.s?.findIndex(([x]) => x === name) ?? -1,
			parts: phrase.split(" ").map(pickForm),
		}));
		const lost = found.findIndex(({ sense, form, parts }) => sense < 0 || !parts.includes(form));
		if (lost >= 0) throw new Error(`no such sense or form: ${phrases![lost].join(", ")}`);
		for (const pali of texts) {
			if (!found.some(({ parts }) => parts.every((part) => pali.toLowerCase().includes(part)))) continue;
			const forms = pageWords(pali).map(pickForm);
			const key = paragraphKey(pali);
			for (const { word, form, sense, parts } of found)
				forms.forEach((_, start) => {
					if (!parts.every((part, i) => forms[start + i] === part)) return;
					const at = start + parts.indexOf(form);
					if (!paragraphs.has(key))
						paragraphs.set(key, { forms, uses: forms.map(() => null), split: new Set(), fixed: new Set() });
					put(key, at, { word, sense, fit: 100, where: "phrase" });
					paragraphs.get(key)!.fixed.add(at);
				});
		}
	}

	const rules = new Map<string, string>();
	let ruleSenses: { words: string[]; senses: number[][] } = { words: [], senses: [] };

	/** The rules' picks. Returns senses the entries no longer have. */
	function addRules(file: PicksFile, own: ReadonlyMap<string, Entry>): string[] {
		const lost = new Set<string>();
		const senses = file.words.map(([word, names]) =>
			names.map((name) => {
				const at = own.get(word)?.s?.findIndex(([x]) => x === name) ?? -1;
				if (at < 0) lost.add(`${word}: ${name}`);
				return at;
			}),
		);
		for (const [key, line] of Object.entries(file.picks)) rules.set(key, line);
		ruleSenses = { words: file.words.map(([word]) => word), senses };
		return [...lost];
	}

	/** Everything, as one line per paragraph. */
	function lines(): { words: string[]; picks: Map<string, string> } {
		const words: string[] = [];
		const index = new Map<string, number>();
		const name = (word: string, sense: number) => {
			if (!index.has(word)) index.set(word, words.push(word) - 1);
			return `${index.get(word)}.${sense}`;
		};
		const picks = new Map<string, string>();
		for (const key of new Set([...paragraphs.keys(), ...rules.keys()])) {
			const uses = new Map<string, (string | null)[]>();
			for (const part of rules.get(key)?.split(";") ?? []) {
				const [form, list] = part.split(" ");
				uses.set(
					form,
					list.split(",").map((pick) => {
						const [w, s] = pick.split(".").map(Number);
						const sense = ruleSenses.senses[w]?.[s] ?? -1;
						return sense < 0 ? null : name(ruleSenses.words[w], sense);
					}),
				);
			}
			const own = paragraphs.get(key);
			if (own) {
				const count = new Map<string, number>();
				for (const form of own.forms) count.set(form, (count.get(form) ?? 0) + 1);
				const seen = new Map<string, number>();
				own.forms.forEach((form, at) => {
					const nth = seen.get(form) ?? 0;
					seen.set(form, nth + 1);
					const use = own.split.has(at) ? null : own.uses[at];
					const near = use ? null : agreed(key, form);
					if (!use && !near) return;
					const n = count.get(form)!;
					let list = uses.get(form);
					if (!list || list.length !== n)
						uses.set(form, (list = Array.from({ length: n }, () => list?.[0] ?? null)));
					if (!use) {
						list[nth] ??= `${name(near!.word, near!.sense)}~`;
						return;
					}
					const mine = name(use.word, use.sense);
					const theirs = list[nth];
					if (theirs && theirs !== mine) {
						const [word, sense] = theirs.split(".").map(Number);
						// A gloss for another word that only looks like this one
						if (words[word] !== use.word && use.where !== "phrase") return;
						if (use.where === "phrase") {
							list[nth] = mine;
							return;
						}
						disagreements.push({
							where: use.where,
							word: use.word,
							form,
							gloss: use.sense,
							rules: sense,
						});
					}
					list[nth] = mine;
				});
			}
			const line = writePicks(uses);
			if (line) picks.set(key, line);
		}
		return { words, picks };
	}

	return { addRules, addPhrases, addWritten, addGathered, lines, disagreements };
}

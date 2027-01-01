/**
 * The words that have a file of their own, on the reader's side: which one a
 * lookup means, and its entry, fetched when it's needed.
 */
import { createEntries, formKey, type Entries, type Look, type Entry, type PadadipaData } from "./entries";
import { createViews } from "./views";
import { DPD_FIRST, WORDS_BASE, WRITTEN, type WordIndex, type WordRow } from "./wordFiles";

/** Entries with what draws them. A look that carries none is the pilot's. */
export type Source = { entries: Entries; views: ReturnType<typeof createViews> };

/** The page the reader is on, such as `mn22`. */
const discourse = () =>
	typeof window === "undefined" ? "" : window.location.pathname.replace(/^\/|\/$/g, "");

export const sourceOf = (data: PadadipaData): Source => {
	const entries = createEntries(data);
	return { entries, views: createViews(entries, discourse) };
};

export const baseForm = (lemma: string) => lemma.replace(/ \d+(\.\d+)*$/, "");
/** `kalyāṇamittā` in a gloss is DPD's `kalyāṇamitta`. */
const loose = (form: string) =>
	formKey(form).replace(/(?:[aāo]ṁ?|[iī]ṁ?|[uū]ṁ?|e)$/u, (end) =>
		/^[iī]/u.test(end) ? "i" : /^[uū]/u.test(end) ? "u" : "a",
	);
const unaccented = (s: string) =>
	formKey(s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));

type Definition = { lemma?: string; meaning?: string };

/** The first letters of each telling word, so "makes" meets "making". */
const telling = (text: string) =>
	new Set(
		(text.toLowerCase().match(/[a-z]{3,}/g) ?? [])
			.filter((x) => !/^(?:the|and|for|not|out|its|his|that|this|with|from|what|which|one|ones|lit|name|who|whose)$/.test(x))
			.map((x) => x.slice(0, 5).replace(/(?:es|ed|s|e)$/, "")),
	);

const basesOf = (definitions: Definition[] = []) => {
	const bases = new Map<string, Definition[]>();
	for (const d of definitions) {
		const base = formKey(baseForm(d.lemma ?? ""));
		if (base) bases.set(base, [...(bases.get(base) ?? []), d]);
	}
	return bases;
};

/**
 * Whether a gathered entry covers the meaning DPD puts first. For a form that
 * could also be a word spelled almost the same, that says which one it is.
 */
export function coversFirstMeaning(entry: Entry, definitions: { meaning?: string }[]): boolean {
	const first = telling(definitions[0]?.meaning ?? "");
	if (!first.size) return true;
	return (entry.s ?? []).some(([name, gloss]) =>
		[...telling([name, ...gloss.split(/[,;]/).slice(0, 2)].join(" "))].some((x) => first.has(x)),
	);
}

export function createWords(fetchJson: (url: string) => Promise<unknown>) {
	let rows: WordRow[] = [];
	let usual = new Set<string>();
	let forms: Record<string, string> = {};
	let about: NonNullable<WordIndex["about"]> = {};
	const exact = new Map<string, WordRow>();
	/** Null where two words would share the key. */
	const near = new Map<string, WordRow | null>();
	const files = new Map<string, Promise<Source>>();
	/** Forms that turned out to be a word spelled almost like the entry's. */
	const another = new Set<string>();
	const tapped = (found: WordRow, word: string) => `${found[0]} ${formKey(word)}`;
	let ready: Promise<boolean> | null = null;

	function add(index: WordIndex) {
		rows = index.words;
		usual = new Set(index.usual);
		forms = index.forms ?? {};
		about = index.about ?? {};
		for (const row of rows) {
			const [, word, , , ...forms] = row;
			for (const form of [word, ...forms]) {
				if (!exact.has(formKey(form))) exact.set(formKey(form), row);
				if (/\s/.test(form)) continue;
				const key = loose(form);
				const other = near.get(key);
				near.set(key, other === undefined || other === row ? row : null);
			}
		}
	}

	/** The index, once. False when it couldn't be fetched, to try again later. */
	function load(): Promise<boolean> {
		ready ??= fetchJson(`${WORDS_BASE}/index.json`).then(
			(index) => {
				add(index as WordIndex);
				return true;
			},
			() => {
				ready = null;
				return false;
			},
		);
		return ready;
	}

	const row = (form: string) => exact.get(formKey(form)) ?? near.get(loose(form)) ?? null;

	/**
	 * The word a tapped form belongs to. DPD has to trace the form to a single
	 * dictionary word: `santi` is "peace" and also "there are", and only the
	 * sentence says which. Without DPD, the form itself has to be the word.
	 */
	function match(word: string, definitions?: Definition[]): WordRow | null {
		const found = trace(word, settled(word, definitions));
		return found && found[3] !== DPD_FIRST && !another.has(tapped(found, word)) ? found : null;
	}
	/**
	 * DPD's answer without the words a form isn't: `hitāya` is `hita`, "for the
	 * benefit of", and not a word of its own. Read by hand in lookups.json.
	 */
	function settled<T extends Definition>(word: string, definitions?: T[]): T[] | undefined {
		const meant = forms[formKey(word)];
		if (!meant || !definitions?.length) return definitions;
		const kept = definitions.filter((d) => formKey(baseForm(d.lemma ?? "")) === formKey(meant));
		return kept.length ? kept : [{ ...definitions[0], lemma: meant }];
	}
	function trace(word: string, definitions?: Definition[]): WordRow | null {
		const bases = [...basesOf(definitions).keys()];
		if (!bases.length) return exact.get(formKey(word)) ?? null;
		// `dukkhaṁ` and `dukkha` are one word to a reader; look() checks that.
		if (new Set(bases.map(loose)).size > 1) return null;
		const found = bases.map(row).find(Boolean) ?? exact.get(formKey(word)) ?? null;
		return bases.length > 1 && found && row(bases[1]) !== found ? null : found;
	}

	/** The file of a word we know is meant, when DPD allows the form to be it. */
	function among(word: string, definitions?: Definition[]): WordRow | null {
		const found = named(word);
		const bases = [...basesOf(definitions).keys()];
		return found && (!bases.length || bases.some((base) => row(base) === found))
			? found
			: null;
	}

	function open(found: WordRow): Promise<Source> {
		let file = files.get(found[0]);
		if (!file) {
			file = fetchJson(`${WORDS_BASE}/${found[0]}.json`).then((data) =>
				sourceOf(data as PadadipaData),
			);
			file.catch(() => files.delete(found[0]));
			files.set(found[0], file);
		}
		return file;
	}

	/** The entry for a form, in the passage it stands in where we know that. */
	async function look(
		found: WordRow,
		head: string,
		inPassage?: (entries: Entries) => Look | null,
		/** DPD's answer, when a tap on the page led here and not our own link. */
		definitions?: Definition[],
	): Promise<(Look & { source: Source }) | null> {
		const source = await open(found);
		const entry = source.entries.data.words[found[1]];
		const bases = basesOf(settled(head, definitions));
		// `añña`, "another", is spelled almost like `aññā`, "final knowledge".
		const sure =
			found[3] === WRITTEN ||
			(bases.size === 1 && exact.get([...bases.keys()][0]) === found);
		if (
			!sure &&
			![...bases.values()].every((base) => coversFirstMeaning(entry, base))
		) {
			another.add(tapped(found, head));
			return null;
		}
		const seen = inPassage?.(source.entries);
		const at =
			seen?.id === found[1] && !seen.entry.from
				? seen
				: source.entries.lookId(found[1], head);
		return at && { ...at, source };
	}

	/** Words that begin with what was typed, in Pāli or in English. */
	function starting(typed: string, limit = 6): WordRow[] {
		const key = unaccented(typed);
		const english = typed.trim().toLowerCase();
		if (key.length < 2) return [];
		const score = (r: WordRow) => {
			const word = unaccented(r[1]);
			if (word === key) return 0;
			if (word.startsWith(key)) return 1 + word.length / 100;
			const meaning = r[2].toLowerCase();
			if (english.length < 3) return -1;
			if (meaning === english) return 2;
			return meaning.split(/[^\p{L}-]+/u).some((x) => x.startsWith(english))
				? 3 + meaning.length / 100
				: -1;
		};
		return rows
			.map((r) => [score(r), r] as const)
			.filter(([n]) => n >= 0)
			.sort((a, b) => a[0] - b[0] || a[1][1].localeCompare(b[1][1]))
			.slice(0, limit)
			.map(([, r]) => r);
	}

	/** A form that only one written word has, as with the pilot's own. */
	const writtenForm = (word: string) => {
		const found = named(word);
		return found?.[3] === WRITTEN ? found : null;
	};
	/** Whether a use nothing settles still has the word's first sense. */
	const isUsual = (word: string) => usual.has(word);
	const written = () => rows.filter((r) => r[3] === WRITTEN).length;

	/** The word itself, as a list here names it. */
	const named = (word: string) => exact.get(formKey(word)) ?? null;
	/**
	 * The word a gloss names in its brackets. Its own file comes before that of
	 * a word with the same form: `santi` is "peace" there, and not "there are".
	 */
	function glossed(term: string): WordRow | null {
		const own = (word: string) => rows.find((r) => formKey(r[1]) === formKey(word));
		const found = own(term) ?? row(term);
		if (found) return found;
		const same = rows.filter((r) => unaccented(r[1]) === unaccented(term));
		return same.length === 1 ? same[0] : null;
	}
	/** The page that tells of this word as a quality, topic, simile or person. */
	const pageAbout = (word: string) => about[formKey(word)];
	/** Whether an encyclopedia address, which has no accents, has a file here. */
	const filed = (norm: string) => rows.some((r) => unaccented(r[1]) === unaccented(norm));

	return { load, match, settled, among, row, named, glossed, pageAbout, writtenForm, isUsual, written, filed, look, starting };
}

export type Words = ReturnType<typeof createWords>;

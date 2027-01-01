/**
 * Padadīpa's own entries: which word a tap means, and in which sense.
 *
 * The data is the 100-word pilot (src/data/padadipa/pilot.json): entries
 * written from the discourses, and the passages they were written from with
 * every Pāli word placed. Pure functions only, so tests need no browser.
 */

import type { PageAbout } from "./wordFiles";

/** [start, end, clause, entry id, sense, English start, English end, override] */
export type PlacedWord = [
	number,
	number,
	number,
	string | null,
	number,
	number,
	number,
	({ h?: string; e?: [string, string] } | null)?,
];

export type Passage = {
	id: string;
	ref: string;
	title: string;
	cut: [number, number];
	pa: string;
	en: string;
	/** Clauses: Pāli start and end, English start and end. */
	c: [number, number, number, number][];
	k: PlacedWord[];
};

export type Place = [passage: number, word: number];

export type Entry = {
	kind: string;
	/** Uses, and discourses they are in. */
	n: number;
	d: number;
	/** The overall meaning. */
	sum?: string;
	/** A little word: this one line is its whole entry. */
	one?: string;
	/** Gathered from the site's glosses, not written as an entry. */
	from?: "glosses";
	/** The word's own page on the site, for a gathered entry. */
	page?: string;
	/** Senses: name, gloss, example, other wordings. */
	s?: [string, string, Place?, string[]?][];
	/** Related words. */
	r?: [string, string][];
	/** Key discourses: reference, title, why. */
	k?: [string, string, string][];
	/** Further examples. */
	m?: [string, Place][];
	parts?: string;
	at: Place[];
	/** Left to DPD on purpose: no entry of ours. */
	dpd?: 1;
};

export type PadadipaData = {
	passages: Passage[];
	words: Record<string, Entry>;
	/** What a form does, in plain words, by form, by sense or by place. */
	grammar: Record<string, string>;
	/** The same in grammar-book terms. */
	names: Record<string, string>;
};

/** A gloss in the English text: the words it stands under and what it says. */
export type Gloss = {
	/** Empty when the gloss names no Pāli, and its English is the headword. */
	name: string;
	text: string;
	/** The same with its links. */
	html: string;
};

/** One word as the reader met it. `p` is -1 when no passage was recognized. */
export type Look = {
	id: string;
	head: string;
	form: string;
	entry: Entry;
	p: number;
	i: number;
	/** Index into the entry's senses, or -1 when the passage doesn't settle it. */
	sense: number;
	/** A meaning written for this one place. */
	note?: string;
	/** The words around it match, but the phrase we quote is from elsewhere. */
	elsewhere?: boolean;
	/** The meaning is glossed in another paragraph of the discourse. */
	nearby?: boolean;
	/** Nothing settles the meaning here, and the word nearly always has this one. */
	usual?: boolean;
	/** Tapped on a page, where nothing says which meaning it has. */
	open?: boolean;
	/** Opened from the English, whose gloss says what the word means here. */
	gloss?: Gloss;
	/** The quality, topic, simile or person page on this: slug and title. */
	about?: PageAbout;
};

/** Same spelling for a form however a page writes it. */
export function formKey(word: string): string {
	return word
		.normalize("NFC")
		.toLowerCase()
		.replace(/ṃ/g, "ṁ")
		.replace(/[^\p{L}\p{M}]/gu, "");
}

/** A page keeps `parinibbāyissatī”ti` as one word; our passages have two. */
function splitAtQuotes(word: string): string[] {
	const parts = word.split(/[’']?[”"“]+[’']?/).filter((x) => formKey(x));
	return parts.length ? parts : [word];
}

export function createEntries(data: PadadipaData) {
	const { passages, words, grammar, names } = data;
	const own = (id: string | null | undefined): Entry | null => {
		const entry = id ? words[id] : null;
		return entry && !entry.dpd ? entry : null;
	};

	// Where each form stands in our passages, and which entry a form belongs to.
	const lines = passages.map((P) =>
		P.k.map((w) => formKey(P.pa.slice(w[0], w[1]))),
	);
	const where = new Map<string, Place[]>();
	const idsOf = new Map<string, Set<string>>();
	lines.forEach((line, p) =>
		line.forEach((form, i) => {
			if (!where.has(form)) where.set(form, []);
			where.get(form)!.push([p, i]);
			const id = passages[p].k[i][3];
			if (!id) return;
			if (!idsOf.has(form)) idsOf.set(form, new Set());
			idsOf.get(form)!.add(id);
		}),
	);
	for (const id of Object.keys(words)) idsOf.set(formKey(id), new Set([id]));

	/** The word at a known place in one of our passages. */
	function lookAt(p: number, i: number): Look | null {
		const P = passages[p];
		const w = P?.k[i];
		const entry = own(w?.[3]);
		if (!w || !entry) return null;
		const head = P.pa.slice(w[0], w[1]);
		return {
			id: w[3]!,
			head,
			form: formKey(head),
			entry,
			p,
			i,
			sense: w[4],
			note: w[7]?.h,
		};
	}

	/** An entry on its own, with no passage. */
	function lookId(id: string, head = id): Look | null {
		const entry = own(id);
		if (!entry) return null;
		return { id, head, form: formKey(head), entry, p: -1, i: -1, sense: -1 };
	}

	/**
	 * Which of our passages a word on the page stands in, read off its
	 * neighbours: four words in a row, or a whole short passage, settle it.
	 */
	function recognize(
		around: string[],
		at: number,
	): { place: Place; whole: boolean } | null {
		const L = around.map(formKey);
		let best: Place | null = null;
		let run = 0;
		let from = 0;
		let to = 0;
		for (const [p, i] of where.get(L[at]) ?? []) {
			const W = lines[p];
			let a = 0;
			let b = 0;
			while (at - a > 0 && i - a > 0 && L[at - a - 1] === W[i - a - 1]) a++;
			while (
				at + b < L.length - 1 &&
				i + b < W.length - 1 &&
				L[at + b + 1] === W[i + b + 1]
			)
				b++;
			if (a + b + 1 > run) {
				run = a + b + 1;
				best = [p, i];
				from = i - a;
				to = i + b;
			}
		}
		if (!best || run < Math.min(4, lines[best[0]].length)) return null;
		const words = passages[best[0]].k;
		const clause = words[best[1]][2];
		return {
			place: best,
			whole: words.every((w, i) => w[2] !== clause || (i >= from && i <= to)),
		};
	}

	/**
	 * Our entry for a tapped word, or null to leave it to the dictionaries.
	 * A recognized passage gives the sense used there; otherwise the form
	 * alone decides, and only when it belongs to a single entry.
	 */
	function find(word: string, around: string[] = [], at = -1): Look | null {
		const row = around.map(splitAtQuotes);
		const known =
			at >= 0
				? recognize(row.flat(), row.slice(0, at).flat().length)
				: null;
		if (known) {
			const look = lookAt(...known.place);
			return look && { ...look, head: word, elsewhere: !known.whole };
		}
		const ids =
			idsOf.get(formKey(word)) ?? idsOf.get(formKey(splitAtQuotes(word)[0]));
		return ids?.size === 1 ? lookId([...ids][0], word) : null;
	}

	/** Our entry for a form that DPD traces to one dictionary word only. */
	function findByLemma(
		word: string,
		definitions: { lemma?: string }[],
	): Look | null {
		const bases = new Set(
			definitions.map((d) =>
				formKey((d.lemma ?? "").replace(/ \d+(\.\d+)*$/, "")),
			),
		);
		if (bases.size !== 1) return null;
		const id = Object.keys(words).find((x) => bases.has(formKey(x)));
		return id ? lookId(id, word) : null;
	}

	/** A reading made for this sense or this place wins over the form's own. */
	function about(look: Look, set: Record<string, string>): string {
		if (look.p < 0) return "";
		return (
			set[`${look.id}|${look.sense}`] ||
			set[`${passages[look.p].id}.${look.i}`] ||
			set[look.form] ||
			""
		);
	}

	return {
		data,
		find,
		findByLemma,
		lookAt,
		lookId,
		grammarOf: (look: Look) => about(look, grammar),
		nameOf: (look: Look) => about(look, names),
		/** Every form of each of our words that the passages hold. */
		forms(): Map<string, Set<string>> {
			const out = new Map<string, Set<string>>();
			for (const id of Object.keys(words)) if (own(id)) out.set(id, new Set());
			for (const [form, ids] of idsOf)
				for (const id of ids)
					if (form !== formKey(id)) out.get(id)?.add(form);
			return out;
		},
	};
}

export type Entries = ReturnType<typeof createEntries>;

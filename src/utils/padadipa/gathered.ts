/**
 * The encyclopedia's gathered words as Padadīpa entries, so the drawer shows
 * them the way it shows the written ones. An entry holds what the glosses in
 * the site's translations say about a word: each meaning, most used first,
 * with the sentence one of its glosses stands in.
 *
 * A quote is kept only when its Pāli holds the word itself. Pure functions;
 * generatePadadipaEntries.ts reads the texts and writes the files.
 */
import type { EncyclopediaEntry } from "../../types/encyclopedia";
import {
	entrySenses,
	paliTermsInTooltip,
	normalizePaliSurface,
	paliSurfaceTokens,
	paliTextHasLemma,
	paliTextHasStandaloneLemma,
	personPageOfGloss,
	senseGroups,
	type EncyclopediaSenseGroup,
} from "../encyclopedia";
import { automationKeyForText } from "../encyclopediaKey";
import { buildTermPassage, type DiscourseBlock } from "../encyclopediaPassages";
import { stripPersonPrefixes } from "../personIdentity";
import { transformId } from "../transformId";
import { wordHref } from "../wordAddress";
import { formKey, type Entry, type PadadipaData, type Passage } from "./entries";
import type { PageAbout } from "./wordFiles";

/** A discourse's paragraphs, or null when the site hasn't translated it. */
export type Blocks = (id: string) => ReadonlyMap<number, DiscourseBlock> | null;

/** English longer than this is cut to the sentence the gloss stands in. */
const WHOLE = 420;
/** Without a sure sentence, a paragraph up to this long is quoted whole. */
const LONGEST = 800;
const MAX_QUOTES = 6;
const MAX_ALSO = 3;
const MAX_PLACES = 6;

const tidy = (text: string) => text.trim().replace(/[\s,;:]+$/, "");

type Quote = {
	id: string;
	title: string;
	paragraph: number;
	english: string;
	mark: [number, number];
	pali: string;
	whole: boolean;
};

/** Start and end of each sentence. */
function sentences(text: string): [number, number][] {
	const out: [number, number][] = [];
	let from = 0;
	for (const m of text.matchAll(/[.?!…]+[”’"')\]]*(?=\s|$)|\n{2,}/g)) {
		const to = m.index + m[0].length;
		// "1.) " and "pe…" don't end a sentence.
		if (/(^|\s)\d+\.$/.test(text.slice(from, to))) continue;
		out.push([from, to]);
		from = to;
	}
	if (text.slice(from).trim()) out.push([from, text.length]);
	return out.map(([a, b]) => [a + (text.slice(a, b).length - text.slice(a, b).trimStart().length), b]);
}

/** English that some glosses put in the brackets where the Pāli goes. */
const SLIPS = new Set(
	"attention contact devas hearing intending sensation sight smell sound suttas than touch".split(" "),
);
export const isSlip = (pali: string) =>
	SLIPS.has(pali.toLowerCase()) || /(?:^|\s)(?:of|the|a)\s/.test(pali);

/** Every way the glosses spell this word in brackets. */
export function writtenForms(entry: EncyclopediaEntry): string[] {
	const forms = [entry.pali, ...(entry.forms ?? [])];
	const norms = new Set(forms.map(automationKeyForText));
	for (const sense of entrySenses(entry)) {
		for (const term of paliTermsInTooltip(sense.gloss ?? "")) {
			if (norms.has(automationKeyForText(term))) forms.push(term);
		}
	}
	const seen = new Set<string>();
	return forms.filter((form) => {
		const key = normalizePaliSurface(form);
		return !seen.has(key) && !!seen.add(key);
	});
}

/**
 * The gloss itself says this word is in the paragraph, so a stem is enough to
 * find it: `pihayati` in `pihayanti`, `ūna` in `ūno`, `inda` in `saindā`.
 */
function hasStem(pali: string, form: string): boolean {
	const tokens = paliSurfaceTokens(pali);
	return normalizePaliSurface(form)
		.split(/[\s+]+/)
		.filter(Boolean)
		.every((part) => {
			const stem = part.replace(/(?:[aāeo]ti|[aāiīuūeo]?ṁ|[aāiīuūeo])$/u, "");
			// `anvāgameti` in `nānvāgameyya`: a first short a melts away.
			const inner = stem.replace(/^a/u, "");
			return tokens.some(
				(token) =>
					(stem.length >= 2 && token.startsWith(stem) && token.length <= stem.length + 5) ||
					(inner.length >= 3 && token.includes(inner) && token.length <= inner.length + 6) ||
					(inner.length >= 6 && token.includes(inner)),
			);
		});
}

/** Finds the word in Pāli text, by its endings first and by its stem after. */
export const finder = (forms: string[]) => (pali: string) =>
	forms.some((form) => paliTextHasLemma(pali, form)) ||
	forms.some((form) => hasStem(pali, form));

/**
 * The sentence a gloss stands in, with its Pāli. The two are paired only when
 * the word's place in the Pāli settles which sentence it is.
 */
export function cutQuote(
	quote: Omit<Quote, "whole">,
	hasWord: (pali: string) => boolean,
): Quote | null {
	const { english, mark, pali } = quote;
	if (!hasWord(pali)) return null;
	if (english.length <= WHOLE) return { ...quote, whole: true };
	const en = sentences(english);
	const pi = sentences(pali);
	const at = en.findIndex(([a, b]) => mark[0] >= a && mark[1] <= b);
	const holds = pi.flatMap(([a, b], i) => (hasWord(pali.slice(a, b)) ? [i] : []));
	const same =
		holds.length === 1 ? holds[0] : en.length === pi.length && holds.includes(at) ? at : -1;
	if (at >= 0 && same >= 0) {
		const [a, b] = en[at];
		const [c, d] = pi[same];
		const ratio = (d - c) / (b - a);
		// Texts that cut their sentences differently show in the lengths.
		if (b - a <= WHOLE && ratio > 0.35 && ratio < 1.6) {
			return {
				...quote,
				english: english.slice(a, b),
				mark: [mark[0] - a, mark[1] - a],
				pali: pali.slice(c, d),
				whole: false,
			};
		}
	}
	return english.length <= LONGEST ? { ...quote, whole: true } : null;
}

/** The quote for one meaning: the shortest that says enough. */
function bestQuote(
	entry: EncyclopediaEntry,
	keys: ReadonlySet<string>,
	blocks: Blocks,
	taken: ReadonlySet<string>,
): Quote | null {
	const found: Quote[] = [];
	for (const sense of entrySenses(entry)) {
		if (!keys.has(sense.automationKey)) continue;
		const gloss = sense.gloss ?? "";
		const named = paliTermsInTooltip(gloss).filter(
			(term) => automationKeyForText(term) === entry.norm,
		);
		const forms = [...new Set([...named, entry.pali])];
		const hasWord = finder(forms);
		for (const { id, title } of sense.occurrences ?? []) {
			for (const block of blocks(id)?.values() ?? []) {
				if (!block.pali || !block.english.includes("::")) continue;
				const { passage } =
					buildTermPassage(block, { gloss }, { id, title }, { clip: false, allowPaliOnly: false }) ?? {};
				if (!passage?.mark || !passage.pali) continue;
				const cut = cutQuote(
					{
						id,
						title,
						paragraph: block.paragraph,
						english: passage.english,
						mark: passage.mark,
						pali: passage.pali,
					},
					hasWord,
				);
				if (cut && !taken.has(`${id}~${block.paragraph}`)) found.push(cut);
			}
			if (found.length >= 12) break;
		}
	}
	const cost = (q: Quote) =>
		Math.abs(q.english.length - 160) + (q.english.length < 50 ? 200 : 0) + (/[…]/.test(q.english + q.pali) ? 80 : 0);
	return found.sort((a, b) => cost(a) - cost(b))[0] ?? null;
}

/** One quoted passage in the shape the written entries use. */
function passageOf(quote: Quote, id: string, forms: string[]): Passage {
	const { pali, english, mark } = quote;
	const at = [...pali.matchAll(/[\p{L}\p{M}]+(?:[’'][\p{L}\p{M}]+)*/gu)].map(
		(m) => [m.index, m.index + m[0].length] as const,
	);
	// The word on its own first, then inside a compound or by a part of its name.
	const parts = [...new Set(forms.flatMap((form) => form.split(/[\s+]+/)))]
		.filter((x) => x.length > 2)
		.sort((a, b) => b.length - a.length);
	const tests = [
		(x: string) => forms.some((form) => paliTextHasStandaloneLemma(x, form)),
		(x: string) => forms.some((form) => paliTextHasLemma(x, form)),
		(x: string) => forms.some((form) => hasStem(x, form)),
		...parts.map((part) => (x: string) => paliTextHasStandaloneLemma(x, part)),
		...parts.map((part) => (x: string) => paliTextHasLemma(x, part) || hasStem(x, part)),
	];
	const own =
		tests
			.map((test) => at.findIndex(([a, b]) => test(pali.slice(a, b))))
			.find((i) => i >= 0) ?? -1;
	return {
		id: `${quote.id}~${quote.paragraph}`,
		ref: transformId(quote.id),
		title: quote.title,
		cut: [0, 0],
		pa: pali,
		en: english,
		c: [[0, pali.length, 0, english.length]],
		k: at.map(([a, b], i) => [
			a,
			b,
			0,
			i === own ? id : null,
			i === own ? 0 : -1,
			i === own ? mark[0] : 0,
			i === own ? mark[1] : 0,
		]),
	};
}

/** `pisuṇāya + vācā`, as the glosses write a phrase, without its plus signs. */
export const wordName = (pali: string) =>
	pali.normalize("NFC").replace(/ṃ/g, "ṁ").replace(/\s*\+\s*/g, " ").trim();

/** A spelling with its ending off: `rāja` and `rājā` are one word, `raja` isn't. */
export const spelling = (form: string) =>
	normalizePaliSurface(wordName(form)).replace(/(?:[aāo]ṁ?|[iī]ṁ?|[uū]ṁ?|e)$/u, "");

/**
 * The encyclopedia files words by their letters without accents, so `rāja`, a
 * king, and `raja`, dust, share an entry. Each spelling the discourses use is
 * a word of its own here; one they never use is a slip in a gloss.
 */
export function wordsOf(
	entry: EncyclopediaEntry,
	inDiscourses: (stem: string) => boolean,
): EncyclopediaEntry[] {
	const senses = entrySenses(entry);
	const main = spelling(entry.pali);
	if (/[\s+]/.test(entry.pali)) return [entry];
	const groups = new Map<string, { pali: string; items: typeof senses }>([
		[main, { pali: entry.pali, items: [] }],
	]);
	for (const sense of senses) {
		const forms = paliTermsInTooltip(sense.gloss ?? "").filter(
			(term) => automationKeyForText(term) === entry.norm,
		);
		const form = forms.find((x) => spelling(x) === main) ?? forms[0] ?? entry.pali;
		let key = spelling(form);
		if (automationKeyForText(key) !== automationKeyForText(main) || !inDiscourses(key)) key = main;
		if (!groups.has(key)) groups.set(key, { pali: form, items: [] });
		groups.get(key)!.items.push(sense);
	}
	// `anīgha` and `anigha`, both "untroubled", are one word spelled two ways.
	const heads = (key: string) =>
		groups.get(key)!.items.map((item) => automationKeyForText(item.label ?? ""));
	const mine = new Set(heads(main));
	for (const [key, group] of groups) {
		if (key === main || !heads(key).some((head) => mine.has(head))) continue;
		groups.get(main)!.items.push(...group.items);
		groups.delete(key);
	}
	const used = [...groups.values()].filter((group) => group.items.length);
	return used.length < 2
		? [entry]
		: used.map(({ pali, items }, i) => ({
				...entry,
				pali,
				forms: undefined,
				items,
				family: i ? undefined : entry.family,
			}));
}

/** `rūpa` in `rūpakkhandha`, and not `vatthu` in `dunnivattha`. */
function isRelated(word: string, other: string): boolean {
	const [short, long] = [word, other]
		.map((x) => normalizePaliSurface(wordName(x)).replace(/\s/g, ""))
		.sort((a, b) => a.length - b.length);
	if (spelling(short) === spelling(long)) return false;
	const stem = spelling(short);
	const vowel = short.slice(stem.length, stem.length + 1);
	const kin = "iī".includes(vowel) ? "iī" : "uū".includes(vowel) ? "uū" : "aāoe";
	for (let at = long.indexOf(stem); at >= 0; at = long.indexOf(stem, at + 1)) {
		const next = long[at + stem.length] ?? "";
		// What's left over has to be a part of its own, not an ending.
		if ((!next || !vowel || kin.includes(next)) && long.length >= stem.length + 3) return true;
	}
	return false;
}

/** "sense base" and "sense bases", "arise" and "arises", are one meaning. */
const headKey = (head: string) =>
	automationKeyForText(head).replace(/[^\p{L}\s-]/gu, "").replace(/(?<=\p{L}{3})s\b/gu, "");

/** Leaves out a wording that says no more than one before it. */
function newWordings(first: string, others: string[]): string[] {
	const wordsIn = (text: string) =>
		new Set(automationKeyForText(text).match(/[a-z]{3,}/g)?.map((x) => x.replace(/s$/, "")) ?? []);
	const said = wordsIn(first);
	return others.filter((text) => {
		const mine = [...wordsIn(text)];
		const fresh = mine.filter((x) => !said.has(x));
		mine.forEach((x) => said.add(x));
		return fresh.length > mine.length / 3;
	});
}

/**
 * The entry page keeps two spellings of a word apart ([kalyāṇamitta] and
 * [kalyāṇamittā]). Here one English word is one meaning.
 */
function oneRowPerHead(groups: EncyclopediaSenseGroup[]): EncyclopediaSenseGroup[] {
	const rows = new Map<string, EncyclopediaSenseGroup>();
	for (const group of groups) {
		const key = headKey(group.head);
		const row = rows.get(key);
		if (!row) {
			rows.set(key, { ...group });
			continue;
		}
		const lines = [row.definition, ...row.variants, group.definition, ...group.variants];
		const [definition = "", ...variants] = [...new Set(lines.filter(Boolean))];
		const seen = new Set(row.occurrences.map(({ id }) => id));
		Object.assign(row, {
			definition,
			variants,
			keys: [...row.keys, ...group.keys],
			occurrences: [...row.occurrences, ...group.occurrences.filter(({ id }) => !seen.has(id))],
		});
	}
	return [...rows.values()].sort(
		(a, b) => b.occurrences.length - a.occurrences.length,
	);
}

/** The telling words of a wording, so "harshly" meets "harsh" and "parks" "park". */
const wordsOfMeaning = (text: string) =>
	new Set(
		(automationKeyForText(text).replace(/\[[^\]]*\]/g, " ").match(/[a-z]{3,}/g) ?? [])
			.filter((x) => !/^(?:the|and|for|its|are|who|one|ones|lit|with|from|into|that|this|which|what|being|having)$/.test(x))
			.map((x) => x.replace(/(?:ness|ing|ly|es|ed|s|e)$/, "")),
	);

/**
 * "monastery: … a garden park" and "park: monastery" are one meaning worded
 * from either end: each definition names the other. The first stays, and with
 * it every head, since the other's is among its words.
 */
function joinSwapped(groups: EncyclopediaSenseGroup[]): EncyclopediaSenseGroup[] {
	const out: EncyclopediaSenseGroup[] = [];
	for (const group of groups) {
		const names = (a: EncyclopediaSenseGroup, b: EncyclopediaSenseGroup) => {
			const head = [...wordsOfMeaning(a.head)];
			const said = wordsOfMeaning(`${b.head} ${b.definition}`);
			return head.length > 0 && head.every((x) => said.has(x));
		};
		const at = out.findIndex((other) => names(group, other) && names(other, group));
		if (at < 0) {
			out.push(group);
			continue;
		}
		const other = out[at];
		const seen = new Set(other.occurrences.map(({ id }) => id));
		out[at] = {
			...other,
			variants: [...other.variants, group.definition, ...group.variants].filter(Boolean),
			keys: [...other.keys, ...group.keys],
			occurrences: [...other.occurrences, ...group.occurrences.filter(({ id }) => !seen.has(id))],
		};
	}
	return out.sort((a, b) => b.occurrences.length - a.occurrences.length);
}

/** Words whose page is on something else: an aeon, a city in a simile, the Bodhi tree. */
const ELSEWHERE = new Set(["kappa", "rājagaha", "bodhi"]);

const nameOf = (title: string) => formKey(stripPersonPrefixes(title).split(/,| the /)[0]);

/** Names that more than one person's page has, such as Mahānāma. */
export function sharedNames(all: EncyclopediaEntry[]): Set<string> {
	const pages = new Map<string, string>();
	for (const { related } of all)
		for (const { kind, slug, title } of related)
			if (kind === "person") pages.set(slug, nameOf(title));
	const names = [...pages.values()];
	return new Set(names.filter((name, i) => names.indexOf(name) !== i));
}

/**
 * The quality, topic, simile or person page that tells of this word. A person
 * counts only when the word is their name, and theirs alone: Kāsi is not King
 * Kikī of Kāsi.
 */
export function pageAbout(entry: EncyclopediaEntry, shared: Set<string>): PageAbout | undefined {
	const word = formKey(wordName(entry.pali));
	if (ELSEWHERE.has(word)) return undefined;
	const found =
		entry.related.find(({ kind }) => kind === "quality" || kind === "topic") ??
		entry.related.find(({ kind }) => kind === "simile");
	if (found) return [found.slug, found.title];
	const person = entry.related.find(({ kind, title }) => kind === "person" && nameOf(title) === word);
	return person && !shared.has(word) ? [person.slug, person.title, "person"] : undefined;
}

/** A gathered word's meanings, as many and in the order its entry has them. */
export function meaningsOf(
	entry: EncyclopediaEntry,
): (EncyclopediaSenseGroup & { name: string })[] {
	const id = formKey(wordName(entry.pali));
	return joinSwapped(oneRowPerHead(senseGroups(entry))).flatMap((group) => {
		const name = group.head.replace(/^[\s“‘"']+|[\s,.;:”’"']+$/g, "");
		const bare = formKey(name) === id;
		return bare && !group.definition ? [] : [{ ...group, name: bare ? "" : name }];
	});
}

/** Whether one word of a text is this word, by its endings or else its stem. */
export function isWord(forms: string[]) {
	return {
		surely: (token: string) => forms.some((form) => paliTextHasStandaloneLemma(token, form)),
		inside: (token: string) => forms.some((form) => paliTextHasLemma(token, form)),
		byStem: (token: string) => forms.some((form) => hasStem(token, form)),
	};
}

/**
 * The drawer's file for one gathered word, or null when it has no meaning to
 * show: a person with a page of their own, or a word that only names a page.
 */
export function gatheredEntry(
	entry: EncyclopediaEntry,
	blocks: Blocks,
	isGathered: (norm: string) => boolean = () => false,
	/** The word's page on the site. */
	pageOf: (norm: string) => string = wordHref,
): PadadipaData | null {
	if (personPageOfGloss(entry) || !entrySenses(entry).length) return null;
	const id = wordName(entry.pali);
	const forms = writtenForms(entry);
	const passages: Passage[] = [];
	const taken = new Set<string>();

	const senses: NonNullable<Entry["s"]> = [];
	const places = new Map<string, string>();
	for (const group of meaningsOf(entry)) {
		for (const row of group.occurrences) places.set(row.id, row.title);
		const quote =
			passages.length < MAX_QUOTES
				? bestQuote(entry, new Set(group.keys), blocks, taken)
				: null;
		let place: [number, number] | undefined;
		if (quote) {
			const passage = passageOf(quote, id, forms);
			const word = passage.k.findIndex((w) => w[3]);
			if (word >= 0) {
				taken.add(passage.id);
				place = [passages.push(passage) - 1, word];
				passage.k[word][4] = senses.length;
			}
		}
		const { name: title, definition: gloss } = group;
		const also = newWordings(`${title} ${gloss}`, group.variants).map(tidy).slice(0, MAX_ALSO);
		senses.push([title, tidy(gloss), place, ...(also.length ? [also] : [])] as (typeof senses)[number]);
	}
	if (!senses.length) return null;

	const [name, gloss] = senses[0];
	const word: Entry = {
		kind: "",
		from: "glosses",
		page: pageOf(entry.norm),
		n: 0,
		d: places.size,
		sum: [name, gloss].filter(Boolean).join(": "),
		s: senses,
		at: [],
	};
	const related = (entry.family ?? [])
		.filter((member) => isGathered(member.norm) && isRelated(id, member.pali))
		.map((member): [string, string] => [wordName(member.pali), member.label ?? ""]);
	if (related.length) word.r = related;
	if (places.size) {
		word.k = [...places]
			.slice(0, MAX_PLACES)
			.map(([at, title]) => [transformId(at), title, ""]);
	}
	return { passages, words: { [id]: word }, grammar: {}, names: {} };
}

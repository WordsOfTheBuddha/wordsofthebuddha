/**
 * An English gloss as the drawer shows it. The reader's own gloss always leads,
 * and the Pāli word's entry adds what it can: its other senses, related words,
 * and the page that tells more. Pure functions only, so tests need no browser.
 */
import { formKey, type Entry, type Gloss } from "./entries";

/** Rules in gloss-senses.json: sense name, the gloss's English, a pattern. */
export type GlossRule = [string, string, string?];

const squeeze = (text: string) => text.replace(/\s+/g, " ").trim();
const untagged = (html: string) =>
	squeeze(html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&"));

/** The Pāli a gloss names in the brackets at its end, apart from what it says. */
export function readGloss(
	/** The gloss as the page holds it, its links already in HTML. */
	content: string,
	/** The English words it stands under. */
	shown: string,
): { head: string; terms: string[]; gloss: Gloss } {
	const name = squeeze(shown).replace(/^[\s,;:.]+|[\s,;:]+$/g, "");
	const end = /\s*\[([^\]]+)\]\s*$/.exec(content);
	const html = (end ? content.slice(0, end.index) : content).trim();
	const head = squeeze(end?.[1] ?? "");
	return {
		head: head || name,
		terms: head.split(",").map(squeeze).filter(Boolean),
		gloss: { name: head ? name : "", text: untagged(html), html },
	};
}

/** The words a term can be: a few have an ending, as `abhiññāya`, or an English plural. */
export function wordsOfTerm(term: string): string[] {
	const stem = /^(\S+?)(?:assa|āya|āni|ena|esu|ā|a?s)$/.exec(formKey(term))?.[1];
	return stem ? [term, `${stem}a`, `${stem}ā`] : [term];
}

/** The sense a gloss plainly means in a written entry, or -1. */
export function senseOfGloss(
	entry: Entry,
	rules: GlossRule[] | undefined,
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

const letters = (text: string) => formKey(text.replace(/\[[^\]]*\]/g, ""));

/** Which of the entry's senses a gloss is, or -1 where nothing says so. */
export function glossSense(
	entry: Entry,
	rules: GlossRule[] | undefined,
	{ name, text }: Gloss,
): number {
	const senses = entry.s ?? [];
	if (!entry.from) {
		const ruled = senseOfGloss(entry, rules, name, text);
		if (ruled >= 0) return ruled;
		return senses.length === 1
			? 0
			: senses.findIndex(([head]) => letters(head) === letters(name));
	}
	const says = letters(text);
	const same = senses.flatMap(([, gloss, , others = []], i) =>
		[gloss, ...others].some((x) => letters(x) === says) ? [i] : [],
	);
	const named = senses.findIndex(([head]) => letters(head) === letters(name));
	return same.includes(named) ? named : (same[0] ?? named);
}

const SMALL = new Set(
	"a an the of and or in on to by for with as is it its are that which one be being been having have has from at who those they not lit etc".split(" "),
);
/** The telling words of a meaning, so that "abandoning" meets "abandoned". */
const telling = (text: string) =>
	new Set(
		(text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z]{2,}/g) ?? [])
			.filter((x) => !SMALL.has(x))
			.map((x) => x.replace(/(?:ings|ing|ities|ity|ies|ed|es|s|e|y)$/, "")),
	);

/** The names of the senses that say something the gloss doesn't. */
export function otherSenses(entry: Entry, gloss: Gloss, sense: number): string[] {
	const known = [telling(`${gloss.name} ${gloss.text}`)];
	const names: string[] = [];
	(entry.s ?? []).forEach(([name, text], i) => {
		if (i === sense || !name) return;
		const words = telling(`${name} ${text}`);
		const head = [...telling(name)];
		const isKnown = known.some((seen) => {
			const shared = [...words].filter((x) => seen.has(x)).length / Math.max(1, words.size);
			return shared >= 0.6 || (shared >= 0.4 && head.length > 0 && head.every((x) => seen.has(x)));
		});
		if (isKnown) return;
		known.push(words);
		names.push(name);
	});
	return names;
}

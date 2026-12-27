/**
 * Rules that choose what an `/on/<slug>` page shows first: the passages it
 * quotes, the discourses under "Where to start", and the paragraph a simile
 * sits in. Pure helpers; generateEntryPages.ts does the file IO.
 *
 * A hand-made choice always wins, in this order: `src/data/entryPages.yaml`,
 * the topic YAML, the discourses a curated person bio cites, then ranking.
 */

import { automationKeyForText } from "./encyclopedia";
import {
	countTermMentions,
	definitionalSignalsForTarget,
	passageRelevanceScore,
	passageScore,
	termPassage,
	type DiscourseBlock,
	type PassageCandidate,
	type PassageTermTarget,
} from "./encyclopediaPassages";
import { replaceGlossMarkup } from "./glossDisplay";
import type { EncyclopediaPassage } from "../types/encyclopedia";
import type { EntryPageOverride, EntryStartItem } from "../types/entryPage";

/** Passages kept for a page. The first two show; the rest wait behind a button. */
export const ENTRY_PASSAGE_LIMIT = 4;
/**
 * A passage scoring under this only mentions the word in passing. Showing one
 * passage, or none, is better than quoting it.
 */
export const PASSAGE_FLOOR = 130;
/** Discourses a ranked "Where to start" offers. */
export const RANKED_START_LIMIT = 5;

export interface EntryDiscourse {
	id: string;
	title: string;
	description?: string;
	note?: string;
	isFeatured?: boolean;
	priority?: number;
	/** How many quality and topic pages list this discourse. */
	breadth?: number;
}

/** Words for a page without notes in brackets: "lit. thirst", "(comm) …". */
export function entryLabels(
	title: string,
	synonyms: readonly string[] = [],
	extra: readonly string[] = [],
): string[] {
	const labels: string[] = [];
	const seen = new Set<string>();
	for (const raw of [title, ...synonyms, ...extra]) {
		if (/^\s*(?:lit\.|\()/i.test(raw)) continue;
		const label = raw.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
		const key = automationKeyForText(label);
		if (key.length < 3 || seen.has(key)) continue;
		seen.add(key);
		labels.push(label);
	}
	return labels;
}

/** Shared beginning of related words: craving/craves, diligence/diligent. */
export function wordStem(word: string): string {
	const folded = automationKeyForText(word);
	const cut = folded.replace(
		/(?:fulness|lessness|iness|ness|ation|ition|ence|ance|ment|ing|ion|ent|ant|ful|ity|ed|es|s|e|y)$/,
		"",
	);
	return cut.length >= 4 ? cut : folded;
}

/** True when the text uses the page's own word, in any ending. */
export function namesEntry(text: string, title: string): boolean {
	const words = automationKeyForText(text).split(/[^a-z']+/);
	const wanted = automationKeyForText(title)
		.split(/[^a-z']+/)
		.filter((word) => word.length > 2)
		.map(wordStem);
	return (
		wanted.length > 0 &&
		wanted.every((stem) => words.some((word) => word.startsWith(stem)))
	);
}

/** Two-word ids such as `sn45` for `sn45.8`: discourses that share a chapter. */
function chapterOf(id: string): string {
	return id.replace(/[.\-].*$/, "");
}

/**
 * Order for pages with no hand picks. Priority from the discourse frontmatter
 * leads; a title that names the page counts most among the rest, then a
 * summary that does, then a quoted passage. A discourse tagged with dozens of
 * pages says little about any one of them, so breadth counts against it. No
 * chapter fills more than two places, so a run of near-identical discourses
 * cannot take the whole list.
 */
export function rankStart(
	discourses: readonly EntryDiscourse[],
	names: { title: string; synonyms?: readonly string[]; pali?: readonly string[] },
	quoted: ReadonlySet<string> = new Set(),
	limit = RANKED_START_LIMIT,
): EntryStartItem[] {
	const pali = (names.pali ?? [])
		.map((word) => wordStem(word.split(/[\s+]/)[0] ?? ""))
		.filter((stem) => stem.length >= 4);
	const synonyms = entryLabels("", names.synonyms);
	const scored = discourses.map((discourse, index) => {
		const title = automationKeyForText(discourse.title);
		const summary = discourse.description ?? "";
		let score = Math.min(3, discourse.priority ?? 0);
		if (namesEntry(discourse.title, names.title)) score += 3;
		else if (pali.some((stem) => title.includes(stem))) score += 2;
		if (namesEntry(summary, names.title)) score += 2;
		else if (countTermMentions(summary, { labels: synonyms }) > 0) score += 1;
		if (quoted.has(discourse.id)) score += 1;
		score -= Math.min(2, Math.max(0, (discourse.breadth ?? 0) - 10) / 8);
		return { id: discourse.id, score, index };
	});
	scored.sort((a, b) => b.score - a.score || a.index - b.index);
	const picked: EntryStartItem[] = [];
	const chapters = new Map<string, number>();
	for (const { id } of scored) {
		if (picked.length >= limit) break;
		const chapter = chapterOf(id);
		const used = chapters.get(chapter) ?? 0;
		if (used >= 2) continue;
		chapters.set(chapter, used + 1);
		picked.push({ id });
	}
	return picked;
}

/** Long lists only: a short one is quicker to read than to narrow. */
export const NARROW_LIST_MIN = 20;
const NARROW_LIMIT = 6;

/**
 * Subjects that share discourses with this list. A subject taught nearly
 * everywhere shares many with every page, so its size counts against it.
 */
export function narrowingSubjects<
	T extends { slug: string; title: string; ids: ReadonlySet<string> },
>(
	slug: string,
	ids: readonly string[],
	subjects: readonly T[],
): Array<{ slug: string; title: string; ids: string[] }> {
	if (ids.length <= NARROW_LIST_MIN) return [];
	return subjects
		.filter((subject) => subject.slug !== slug)
		.map((subject) => ({
			subject,
			shared: ids.filter((id) => subject.ids.has(id)),
		}))
		.filter(({ shared }) => shared.length >= 3 && shared.length <= ids.length * 0.8)
		.map((row) => ({
			...row,
			weight: row.shared.length / Math.sqrt(row.subject.ids.size + 10),
		}))
		.sort(
			(a, b) =>
				b.weight - a.weight || a.subject.title.localeCompare(b.subject.title),
		)
		.slice(0, NARROW_LIMIT)
		.map(({ subject, shared }) => ({
			slug: subject.slug,
			title: subject.title,
			ids: shared,
		}));
}

/** Discourses a bio links to, in the order it mentions them. */
export function discoursesCitedIn(
	text: string | undefined,
	known: ReadonlySet<string>,
): string[] {
	const ids = [...(text ?? "").matchAll(/\]\(\/([a-z]+[\d.\-]+)(?:[#?][^)]*)?\)/g)]
		.map((match) => match[1]!)
		.filter((id) => known.has(id));
	return [...new Set(ids)];
}

export interface EntryPassageSource {
	discourse: EntryDiscourse;
	blocks: ReadonlyMap<number, DiscourseBlock>;
	/** The paragraph is in a hand-picked Word of the Buddha selection. */
	isCurated?: (paragraph: number) => boolean;
}

/**
 * Passages from the page's own discourses that say what the subject is.
 * Hand-picked discourses count like the Word of the Buddha selections do.
 */
export function entryPassageCandidates(
	sources: readonly EntryPassageSource[],
	title: string,
	target: PassageTermTarget,
): PassageCandidate[] {
	const labels = target.labels ?? [];
	const quick = labels.map((label) => label.toLowerCase());
	const found: PassageCandidate[] = [];
	for (const { discourse, blocks, isCurated } of sources) {
		const source = { id: discourse.id, title: discourse.title };
		for (const block of blocks.values()) {
			const lower = block.english.toLowerCase();
			if (!quick.some((label) => lower.includes(label))) continue;
			const passage = termPassage(block, target, source, {
				allowPaliOnly: false,
			});
			if (!passage?.mark) continue;
			const definition = definitionalSignalsForTarget(
				passage.english,
				block.pali,
				target,
			);
			const text = passage.english.trim();
			const picked =
				Boolean(discourse.isFeatured) || Boolean(isCurated?.(block.paragraph));
			const relevance = passageRelevanceScore({
				containsTerm: true,
				curated: picked,
				definitional: definition.definitional,
				directDefinitional: definition.directDefinitional,
				primaryTerm: namesEntry(passage.english, title),
				tagged: true,
				title: namesEntry(discourse.title, title),
				contextDependent:
					text.split(/\s+/).length <= 12 &&
					/^(?:this|these|that|those|it)\b/iu.test(text),
				termHits: countTermMentions(passage.english, { labels }),
				paliHits: 0,
				wordCount: text.split(/\s+/).length,
			});
			found.push({
				passage,
				relevance:
					relevance -
					teachingPenalty(text) -
					Math.min(200, passageScore(passage) * 0.35) -
					Math.min(100, Math.max(0, (discourse.breadth ?? 0) - 10) * 5),
				...(discourse.priority != null ? { priority: discourse.priority } : {}),
				...(definition.definitional ? { definitional: true } : {}),
			});
		}
	}
	return found.filter(({ relevance = 0 }) => relevance >= PASSAGE_FLOOR);
}

/**
 * Lines that use the word without teaching anything: scene setting, "I will
 * teach you about…", what rivals say, and outlines that are mostly elisions.
 */
export function teachingPenalty(text: string): number {
	const line = text.replace(/^[“"‘'… ]+/u, "");
	let penalty = 0;
	if (
		/^(?:thus have i heard|(?:now )?at (?:one|that) time|when this was said|(?:then|when) (?:the |a )?(?:\p{L}+ ){0,2}(?:venerable|blessed|brahmin|householder|king|deity|parents|bhikkhus|wanderer))/iu.test(
			line,
		)
	) {
		penalty += 220;
	}
	if (
		/\b(?:listen to this|pay close attention|listen and pay|i will (?:teach|explain|speak|describe))\b/iu.test(
			text,
		)
	) {
		penalty += 260;
	}
	if (/\b(?:ascetic|sir|master) gotama (?:teaches|describes|declares|would)\b/iu.test(text)) {
		penalty += 200;
	}
	const gaps = (text.match(/\.\.\.|…/g) ?? []).length;
	if (gaps > 2) penalty += Math.min(160, (gaps - 2) * 40);
	if (/^…/u.test(text)) penalty += 50;
	if (/\band so on\b|\bhe repl(?:ies|ied)\b|venerable sir\.[’”]/iu.test(text)) penalty += 160;
	// "And what is dispassion? ..." leaves the answer out.
	if (/\?[”’"']?\s*(?:\.\.\.|…)/u.test(text)) penalty += 260;
	// "5.) They give with discernment," is one item of a list.
	if (/^\d+\.\)/.test(line) && line.length < 140) penalty += 160;
	return penalty;
}

/** "The foremost of my bhikkhu disciples among those … is Bāhiya": who a person was. */
export function foremostPassage(
	blocks: ReadonlyMap<number, DiscourseBlock>,
	target: PassageTermTarget,
	source: { id: string; title: string },
): EncyclopediaPassage | null {
	for (const block of blocks.values()) {
		if (!/\bforemost\b/iu.test(block.english)) continue;
		const passage = termPassage(block, target, source, { allowPaliOnly: false });
		if (passage?.mark && /\bforemost\b/iu.test(passage.english)) return passage;
	}
	return null;
}

const SIMILE_STOP = new Set(
	"a an the of in on to its it with from and or by at for into up that which who than is are be his her their not no".split(
		" ",
	),
);

function simileStem(word: string): string {
	return word
		.replace(/'s$/, "")
		.replace(/(?:ing|ies|es|ed|s|er|y)$/, "")
		.slice(0, 7);
}

function simileTokens(text: string): string[] {
	return automationKeyForText(text)
		.replace(/[‘’]/g, "'")
		.split(/[^a-z']+/)
		.filter((word) => word && !SIMILE_STOP.has(word))
		.map(simileStem);
}

const SIMILE_CUE =
	/\b(?:just as|just like|suppose|like|as if|as though|simile|compar\w+|imagine|similar|as\b[^.]*\bso)\b/iu;

export interface SimilePlace {
	block: DiscourseBlock;
	/** Share of the simile's words found in the paragraph. */
	coverage: number;
	/** Said as a comparison rather than only mentioning the thing. */
	cue: boolean;
}

/** The paragraph where a named simile is told. */
export function locateSimile(
	name: string,
	blocks: ReadonlyMap<number, DiscourseBlock>,
): SimilePlace | null {
	const wanted = [...new Set(simileTokens(name))];
	if (wanted.length === 0) return null;
	let best: (SimilePlace & { score: number }) | null = null;
	for (const block of blocks.values()) {
		const text = replaceGlossMarkup(block.english, (term) => term);
		const have = simileTokens(text);
		const words = new Set(have);
		const joined = have.join("");
		const hits = wanted.filter(
			(word) => words.has(word) || (word.length >= 5 && joined.includes(word)),
		).length;
		const coverage = hits / wanted.length;
		// Half of a two-word name finds the wrong heap or the wrong pot.
		if (coverage < 0.6) continue;
		const cue = SIMILE_CUE.test(text);
		const score =
			coverage + (cue ? 0.25 : 0) - Math.min(text.length, 2000) / 20000;
		if (!best || score > best.score) best = { block, coverage, cue, score };
	}
	return best && { block: best.block, coverage: best.coverage, cue: best.cue };
}

/** The simile in the Buddha's words, clipped around the image when long. */
export function similePassage(
	name: string,
	place: SimilePlace,
	source: { id: string; title: string },
): EncyclopediaPassage | null {
	const words = automationKeyForText(name)
		.split(/[^a-z']+/)
		.filter((word) => word && !SIMILE_STOP.has(word));
	const text = replaceGlossMarkup(place.block.english, (term) => term);
	const stems = new Set(words.map(simileStem));
	const labels = [
		name,
		...new Set(
			(text.match(/[\p{L}’'-]+/gu) ?? []).filter((word) =>
				simileTokens(word).some((stem) => stems.has(stem)),
			),
		),
	];
	return termPassage(place.block, { labels }, source, { allowPaliOnly: false });
}

/** Parse the choices for one page; unknown or broken rows are dropped. */
export function entryOverrideFromDocument(doc: unknown): EntryPageOverride | null {
	if (!doc || typeof doc !== "object") return null;
	const record = doc as Record<string, unknown>;
	const rows = (value: unknown) =>
		(Array.isArray(value) ? value : []).filter(
			(row): row is Record<string, unknown> => !!row && typeof row === "object",
		);
	const passages = rows(record.passages).flatMap((row) => {
		const id = String(row.id ?? "").trim();
		const paragraph = Number(row.paragraph);
		const end = Number(row.end);
		const mark = typeof row.mark === "string" ? row.mark.trim() : "";
		if (!id || !Number.isInteger(paragraph) || paragraph < 1) return [];
		return [
			{
				id,
				paragraph,
				...(Number.isInteger(end) && end > paragraph ? { end } : {}),
				...(mark ? { mark } : {}),
			},
		];
	});
	const start = rows(record.start).flatMap((row) => {
		const id = String(row.id ?? "").trim();
		const note = typeof row.note === "string" ? row.note.trim() : "";
		return id ? [{ id, ...(note ? { note } : {}) }] : [];
	});
	if (passages.length === 0 && start.length === 0) return null;
	return {
		...(passages.length > 0 ? { passages } : {}),
		...(start.length > 0 ? { start } : {}),
	};
}

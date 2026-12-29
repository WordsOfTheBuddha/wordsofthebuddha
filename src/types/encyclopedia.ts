/** Where an encyclopedia item came from. Automation may replace its own items only. */
export type EncyclopediaOrigin = "automation" | "human";

/** Which corpus produced the item. `dictionary` and `editor` are reserved slots. */
export type EncyclopediaSource =
	| "tooltip"
	| "topic"
	| "quality"
	| "person"
	| "simile"
	| "dictionary"
	| "editor";

/**
 * `term` is the default for a tooltip-only headword.
 * `place` is set only by a human item; there is no place list in v1.
 */
export type EncyclopediaKind =
	| "term"
	| "topic"
	| "quality"
	| "person"
	| "simile"
	| "place";

/** Completion: gloss cluster, curated-map match, or a human item on the entry. */
export type EncyclopediaStatus = "raw" | "seeded" | "reviewed";

export interface EncyclopediaOccurrence {
	id: string;
	title: string;
	/** Numbered paragraphs containing this gloss, absent for map-only links. */
	paragraphs?: number[];
}

/**
 * One provenance-bearing fact on an entry.
 * A gloss sense keeps its occurrences here. A person map link also carries
 * the discourses recorded for that person. A quality or topic map link carries
 * discourses where that Pāli headword occurs. Other map links point at `/on/:slug`.
 */
export interface EncyclopediaItem {
	id: string;
	origin: EncyclopediaOrigin;
	source: EncyclopediaSource;
	/**
	 * Regen identity. Gloss senses use the normalized gloss text.
	 * Map links use the `/on/` slug.
	 */
	automationKey: string;
	/** Tooltip string the discourse drawer shows. Absent on map-link items. */
	gloss?: string;
	/** Visible English head seen with this gloss. */
	label?: string;
	occurrences?: EncyclopediaOccurrence[];
	/** Curated `/on/` slug for a map-link item. */
	onSlug?: string;
	/** Human override of the entry kind (`place` has no automated list). */
	kind?: EncyclopediaKind;
	note?: string;
}

export interface EncyclopediaRelated {
	slug: string;
	kind: "topic" | "quality" | "person" | "simile";
	title: string;
}

/** A paragraph that shows the headword in use. */
export interface EncyclopediaPassage {
	id: string;
	title: string;
	/** Paragraph anchor on the discourse page. */
	paragraph: number;
	/** Last paragraph when one passage spans a question and its answer. */
	endParagraph?: number;
	english: string;
	/** Start and end of the headword's translation in `english`. */
	mark?: [number, number];
	/** Every highlighted occurrence when the passage spans paragraphs. */
	marks?: Array<[number, number]>;
	/** True when the English is an excerpt of the full source paragraph(s). */
	clipped?: boolean;
	/** Corresponding source paragraph(s) or aligned clauses only. */
	pali?: string;
}

/** Another headword that contains this one, or that it contains. */
export interface EncyclopediaFamilyMember {
	norm: string;
	pali: string;
	label?: string;
}

export interface EncyclopediaEntry {
	norm: string;
	/** Most common written form of the bracketed Pāli. */
	pali: string;
	/** Other written forms of this headword in the glosses, most used first. */
	forms?: string[];
	/** English heads seen in glosses, most frequent first. */
	labels: string[];
	kind: EncyclopediaKind;
	status: EncyclopediaStatus;
	related: EncyclopediaRelated[];
	/** Reserved for a later PED/DPD pass. Empty in v1. */
	dictionary: null;
	items: EncyclopediaItem[];
	passages?: EncyclopediaPassage[];
	family?: EncyclopediaFamilyMember[];
}

/** A passage chosen by hand in an encyclopedia overlay YAML. */
export interface EncyclopediaManualPassage {
	id: string;
	paragraph: number;
	/** Last paragraph when the override spans more than one. */
	end?: number;
}

export interface EncyclopediaIndexFile {
	version: 1;
	entries: Record<string, EncyclopediaEntry>;
}

export interface EncyclopediaMeta {
	version: 1;
	entries: number;
	byStatus: Record<EncyclopediaStatus, number>;
	byKind: Record<EncyclopediaKind, number>;
}

export interface EncyclopediaListItem {
	norm: string;
	pali: string;
	kind: EncyclopediaKind;
	status: EncyclopediaStatus;
	label: string | null;
	senseCount: number;
	discourseCount: number;
}

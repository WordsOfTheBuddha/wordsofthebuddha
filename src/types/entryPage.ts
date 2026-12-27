import type { EncyclopediaPassage } from "./encyclopedia";

/** One discourse under "Where to start". */
export interface EntryStartItem {
	id: string;
	/** Set when a hand-made list names a discourse the page does not list. */
	title?: string;
	/** A hand-written line. Without one the page shows the discourse summary. */
	note?: string;
}

/** Who chose the "Where to start" list. */
export type EntryStartSource =
	/** Hand-picked discourses in the topic YAML. */
	| "topic"
	/** Discourses the curated person bio cites. */
	| "bio"
	/** `start` in `src/data/entryPages.yaml`. */
	| "override"
	/** Ranked by priority and by how directly the discourse names the page. */
	| "ranked";

export interface EntryLink {
	slug: string;
	title: string;
}

/** Everything `/on/<slug>` shows that is not already in the discourse maps. */
export interface EntryPage {
	passages: EncyclopediaPassage[];
	start: EntryStartItem[];
	startSource?: EntryStartSource;
	/**
	 * Quality and topic pages: similes told about the subject. Simile pages:
	 * other similes in the same discourses.
	 */
	similes?: EntryLink[];
	/** Subjects taught in many of the same discourses, to narrow a long list. */
	narrow?: Array<EntryLink & { ids: string[] }>;
	/** Where a person and a simile share an address (`moon`, `sun`): the simile. */
	simile?: Pick<EntryPage, "passages" | "about">;
	/** Pages a simile is said of, by discourse id. */
	about?: Record<string, EntryLink[]>;
	/** Glosses for the Pāli words on this page: word to encyclopedia norm. */
	words?: Record<string, string>;
}

export interface EntryPagesFile {
	version: 1;
	pages: Record<string, EntryPage>;
}

export interface EntryPassageOverride {
	id: string;
	/** Paragraph number, as in the `#5` of a discourse link. */
	paragraph: number;
	end?: number;
	/** Words to highlight. A long paragraph is shortened around them. */
	mark?: string;
}

/** Hand-made choices for one page, read from `src/data/entryPages.yaml`. */
export interface EntryPageOverride {
	passages?: EntryPassageOverride[];
	start?: EntryStartItem[];
}

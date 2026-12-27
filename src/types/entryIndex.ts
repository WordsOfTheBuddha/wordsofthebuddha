/** Curated pages and gloss texts behind the encyclopedia index. */
export type EntryIndexKind = "topic" | "quality" | "person" | "simile";

export interface EntryIndexPage {
	slug: string;
	title: string;
	kind: EntryIndexKind;
	/** Synonyms and Pāli words, for the filter. */
	names: string[];
	discourses: number;
	about: string;
}

export interface EntryIndexFile {
	version: 1;
	pages: EntryIndexPage[];
	/** First sense of each gloss, by norm. */
	glossTexts: Record<string, string>;
}

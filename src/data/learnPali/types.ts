export type LearnPaliSkill =
	| "meaning"
	| "form"
	| "function"
	| "context"
	| "production";

export type ChoiceOption = {
	id: string;
	text: string;
};

type BaseItem = {
	id: string;
	skill: LearnPaliSkill;
	prompt: string;
	/** Hints escalate from a conceptual nudge to a stronger cue. */
	hints: string[];
	explanation: string;
	/** Grammar rules relevant to this question, used for gentle review tracking. */
	grammarRuleIds: string[];
	/** Words to highlight when the answer is shown in its line. */
	focus?: string[];
};

export type SingleChoiceItem = BaseItem & {
	kind: "single";
	options: ChoiceOption[];
	correct: string;
};

export type MultiSelectItem = BaseItem & {
	kind: "multi";
	options: ChoiceOption[];
	correct: string[];
};

export type ClozeItem = BaseItem & {
	kind: "cloze";
	before: string;
	after: string;
	/** Accepted answers. Diacritics are optional unless strict spelling is on. */
	answers: string[];
	/** The canonical display form of the missing word or phrase. */
	display: string;
	wordBank?: string[];
};

/** Put the pieces of a line back in order. */
export type OrderItem = BaseItem & { kind: "order"; chunks: string[] };

export type MatchItem = BaseItem & {
	kind: "match";
	pairs: Array<[pali: string, meaning: string]>;
};

/** Type a whole line from memory. */
/** Typed from memory. `passage` is the whole text that the line belongs to. */
export type RecallItem = BaseItem & { kind: "recall"; line: string; passage: string };

/** Answered freely and never marked. The explanation is one way to say it. */
export type OwnWordsItem = BaseItem & { kind: "own" };

export type LearnPaliItem =
	| SingleChoiceItem
	| MultiSelectItem
	| ClozeItem
	| OrderItem
	| MatchItem
	| RecallItem
	| OwnWordsItem;

/** One day's share of a longer passage. */
export type LearnPaliPart = {
	id: string;
	title: string;
	pali: string;
	english: string;
	words: Array<[pali: string, meaning: string]>;
	items: LearnPaliItem[];
};

/** A line the learner has not met, built from words or grammar they know. */
export type NewLine = {
	pali: string;
	english: string;
	suttaId: string;
	passageLabel: string;
	/** Paragraph on the sutta's page. */
	paragraph: number;
	items: LearnPaliItem[];
};

/** What a learner goes on to do with a passage they can recall. */
export type NextSteps = {
	newLine?: NewLine;
	ownWords?: OwnWordsItem;
	/** The teaching in an ordinary situation. */
	dailyLife?: LearnPaliItem[];
};

export type PaliKey = {
	/** Plain-language vocabulary explanation. */
	plain: string;
	examples: string[];
};

export type LearnPaliSeed = NextSteps & {
	id: string;
	title: string;
	/** The sutta file slug used for the canonical source link. */
	suttaId: string;
	suttaTitle: string;
	/** Display label for the discourse passage, e.g. "Dhp 277". */
	passageLabel: string;
	/** Curated from the Buddha's words. One or more verbatim lines. */
	pali: string;
	/** English from the site's existing translation, with gloss markup removed. */
	english: string;
	contextNote: string;
	paliKey: PaliKey;
	/** Core grammar rules introduced before this seed's questions. */
	grammarRuleIds: string[];
	items: LearnPaliItem[];
	/** Set when the passage is long enough to learn a part at a time. */
	parts?: LearnPaliPart[];
	/** Interest themes this seed belongs to. */
	themeIds: string[];
};

export type LearnPaliField = {
	id: string;
	order: number;
	title: string;
	paliTitle: string;
	tagline: string;
	description: string;
	seedIds: string[];
};

export type LearnPaliTheme = {
	id: string;
	title: string;
	paliTitle: string;
	kind: "list" | "quality" | "verses";
	description: string;
	seedIds: string[];
};

export type LearnPaliBadge = {
	id: string;
	title: string;
	description: string;
};

export type GrammarPhraseSegment = {
	text: string;
	/** Taught form(s) are rendered bold. */
	focus?: boolean;
};

export type GrammarPhrase = {
	/** Short verbatim Pali phrase from the linked discourse. */
	segments: GrammarPhraseSegment[];
	/** Short English gloss of the phrase. */
	gloss: string;
	/** Discourse slug containing the phrase. */
	suttaId: string;
	/** Display label for the source, e.g. "SN 56.11". */
	passageLabel: string;
	/** Specific English paragraph number containing the phrase. */
	paragraph: number;
};

export type GrammarRule = {
	id: string;
	/** Ending, prefix, or pattern, e.g. "-o", "-ā", "sammā-" */
	pattern: string;
	/** Plain-language role in the sentence */
	role: string;
	/** One canonical phrase reused everywhere this rule is shown. */
	phrase: GrammarPhrase;
};

export type GuideQuestion = {
	/** Unique within its guide. */
	id: string;
	prompt: string;
	options: ChoiceOption[];
	correct: string;
	explanation: string;
};

export type LearnPaliGrammarGuide = {
	id: string;
	order: number;
	title: string;
	paliTerm?: string;
	summary: string;
	rules: GrammarRule[];
	seedIds: string[];
	/** Asked after the patterns. The guide is finished once they are all right in one round. */
	checks: GuideQuestion[];
};

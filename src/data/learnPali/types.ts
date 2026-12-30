export type LearnPaliSkill =
	| "meaning"
	| "form"
	| "function"
	| "context"
	| "production";

export type ChoiceOption = {
	id: string;
	text: string;
	/** Why it is not the answer. Only someone who picked it sees this. */
	why?: string;
};

/** A line from outside the passage, shown under the one a question is about so that the two can be compared. */
export type BesideLine = {
	pali: string;
	english: string;
	/** The sutta that has it. */
	from: string;
	/** Its number, and where it stands from the passage, such as “Dhp 189 · Just before your passage”. */
	label: string;
};

type BaseItem = {
	id: string;
	skill: LearnPaliSkill;
	prompt: string;
	/** For a question that leans on a line the learner may never have seen. */
	beside?: BesideLine;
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

/** Put the pieces of a line back in order, in Pāli or in English. */
export type OrderItem = BaseItem & {
	kind: "order";
	chunks: string[];
	/** The language of the pieces. Left out, it is Pāli. */
	lang?: "pi" | "en";
	/** Pieces that do not belong in the line. */
	extra?: string[];
};

/** Tap the word or words in a line that the question asks for. */
export type TapItem = BaseItem & {
	kind: "tap";
	words: string[];
	/** Positions in `words`, from 0. */
	correct: number[];
	/** The language of the words. Left out, it is Pāli. */
	lang?: "pi" | "en";
};

/** Put each card in its group. */
export type SortItem = BaseItem & {
	kind: "sort";
	groups: string[];
	cards: Array<[text: string, group: number]>;
};

export type MatchItem = BaseItem & {
	kind: "match";
	pairs: Array<[pali: string, meaning: string]>;
};

/** Typed from memory. `passage` is the whole text that the line belongs to. */
export type RecallItem = BaseItem & { kind: "recall"; line: string; passage: string };

/** Answered freely and never marked. The explanation is one way to say it. */
export type OwnWordsItem = BaseItem & {
	kind: "own";
	/** What the learner can look for in their own answer, before seeing the example. */
	points?: string[];
};

export type LearnPaliItem =
	| SingleChoiceItem
	| MultiSelectItem
	| ClozeItem
	| OrderItem
	| TapItem
	| SortItem
	| MatchItem
	| RecallItem
	| OwnWordsItem;

/** What a question about reading a whole line asks for. */
export type ReadingSkill =
	/** Who does what, to whom or to what. */
	| "who-what-whom"
	/** Which of its jobs an ending has here. */
	| "same-ending"
	/** Which words go together, even when they stand apart. */
	| "belongs-together"
	/** What the words so far tell you to expect. */
	| "what-comes"
	/** Where speech or thought ends, and whose it is. */
	| "where-speech-ends"
	/** What “this”, “that” or “here” points to. */
	| "points-to"
	/** Which of a word's meanings fits. */
	| "dictionary-sense"
	/** What one changed ending or piece does. */
	| "one-change"
	/** What a line says that the learner has not met. */
	| "new-line";

/** A question about reading a whole line. Reviews ask it, lessons don't. */
export type ReadingQuestion = LearnPaliItem & {
	asks: ReadingSkill;
	/** The line it reads, word for word, and the sutta that has it. */
	line: string;
	from: string;
};

/** One day's share of a longer passage. */
export type LearnPaliPart = {
	id: string;
	title: string;
	pali: string;
	english: string;
	words: Array<[pali: string, meaning: string]>;
	/** A guide that prepares for this part. Its opening comes first, in place of the passage's own. */
	guide?: string;
	items: LearnPaliItem[];
};

/** How a passage opens a grammar guide: one of its own lines, and what the grammar does there. */
export type GuideOpening = {
	guide: string;
	title: string;
	/** Word for word from the passage. */
	line: string;
	/** The words of the line to light up. */
	focus: string[];
	text: string;
	/** One question on the line. A miss holds nothing up. */
	ask: LearnPaliItem;
};

/** A line the learner has not met, built from words or grammar they know. */
export type NewLine = {
	pali: string;
	english: string;
	suttaId: string;
	passageLabel: string;
	/** Paragraph on the sutta's page. */
	paragraph: number;
	/** The guide that prepares for this line. It is shown first until it is finished. */
	guide?: string;
	items: LearnPaliItem[];
};

/** What a learner goes on to do with a passage they can recall. */
export type NextSteps = {
	newLine?: NewLine;
	ownWords?: OwnWordsItem;
	/** The teaching in an ordinary situation. */
	dailyLife?: LearnPaliItem[];
};

/** One line of a longer reading. */
export type ReadingLine = {
	pali: string;
	english: string;
	/** Paragraph on the sutta's page. */
	paragraph: number;
	/** Shown once the line's questions are answered. */
	note: string;
	items: LearnPaliItem[];
};

/** A longer passage to read line by line, with what several guides have taught. */
export type LongReading = {
	id: string;
	/** The grove it belongs to. */
	place: string;
	title: string;
	suttaId: string;
	passageLabel: string;
	intro: string;
	/** The guides to finish first. */
	needs: string[];
	/** Questions to ask of any line. */
	method: Array<{ step: string; how: string }>;
	lines: ReadingLine[];
};

/** What connects a grove's core passages, once each is in the learner's own words. */
export type Quest = {
	title: string;
	/** The passages it connects. */
	needs: string[];
	/** What those passages are called together, such as “The four truths”, and where they are from. */
	core: { title: string; from: string };
	/** What it is about and what it brings, for the learner who can begin it. */
	about: string;
	/** A shorter quest for the gate: what to do about each truth. It opens once `needs` are learned and the wall is finished. */
	tasks: {
		title: string;
		about: string;
		/** Read above the passages, before its questions. */
		intro: string;
		/** On the opening in the wall: what brings the gate, and what is left once it can begin. */
		closed: string;
		ready: string;
		/** What is counted until it can begin, and then until it is done. */
		learned: string;
		done: string;
		items: LearnPaliItem[];
	};
	items: LearnPaliItem[];
	/** A line to read at the end. Its questions come after `items`. */
	newLine?: NewLine;
};

export type PaliKey = {
	/** Plain-language vocabulary explanation. */
	plain: string;
	examples: string[];
};

export type LearnPaliSeed = NextSteps & {
	/** Asked now and then when the passage is recalled. */
	reading?: ReadingQuestion[];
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

type InGuide<T extends BaseItem> = Omit<T, "skill" | "hints" | "grammarRuleIds"> &
	Partial<Pick<T, "skill" | "hints" | "grammarRuleIds">>;

/** A question in a guide. Its id is unique within the guide. Without a kind, it is a choice of one. */
export type GuideQuestion =
	| (Omit<InGuide<SingleChoiceItem>, "kind"> & { kind?: "single" })
	| InGuide<MultiSelectItem>
	| InGuide<ClozeItem>
	| InGuide<OrderItem>
	| InGuide<MatchItem>
	| InGuide<TapItem>
	| InGuide<SortItem>;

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

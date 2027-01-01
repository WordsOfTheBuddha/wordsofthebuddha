/** A paragraph of a passage: the id of its file in src/content/vinaya, and its number from 0. */
export type ParagraphRef = [passage: string, paragraph: number];

export type ReadStep = {
	kind: "read";
	heading: string;
	picture?: { story: number; alt: string };
	caption?: string;
	lead?: string;
	from?: [passage: string, paragraphs: number[]];
	list?: [name: string, text: string][];
	tail?: string;
};

type Asked = { heading?: string; ask: string; why?: string; see?: ParagraphRef };

export type PickQuestion = Asked & { kind: "pick"; answer: string; others: string[] };
export type MultiQuestion = Asked & { kind: "multi"; options: [text: string, right: boolean][] };
/** `items` are in the right order. */
export type OrderQuestion = Asked & { kind: "order"; items: string[] };
export type OwnWordsQuestion = Asked & { kind: "own"; points: string[]; example: string };

export type Question = PickQuestion | MultiQuestion | OrderQuestion | OwnWordsQuestion;

/** How a question is asked of someone who skipped a lesson that it leans on. */
export type Without = { lesson: string; ask?: string; items?: string[]; options?: [string, boolean][]; why?: string };

export type Step = (ReadStep | Question) & { without?: Without };

export type Lesson = {
	id: string;
	title: string;
	/** The ruling, in one or two sentences. */
	rule: string;
	/** What led to it. */
	cause: string;
	/** What the picture gains. */
	gain: string;
	/** Where its number stands in the picture, in percent from the left and the top. */
	at: [x: number, y: number];
	/** A later lesson that changes this ruling. */
	later?: { lesson: string; text: string };
	/** Said before a lesson with a hard subject. */
	care?: string;
	/** Whether the lesson can be skipped. */
	optional?: true;
	steps: Step[];
	/** New cases for later days. */
	reviews: Question[];
};

export type LookBack = { id: string; title: string; steps: Step[] };

export type Essay = {
	id: string;
	title: string;
	ask: string;
	/** `about` names an optional lesson: without it, the point isn't asked for. */
	points: { hint: string; point: string; see: ParagraphRef; about?: string }[];
};

export type Section = {
	id: string;
	title: string;
	about: string;
	/** What the picture shows before the first lesson. */
	start: string;
	/** `place` and 6: place-6.webp before the first lesson, place-7.webp after it, and so on. */
	picture: [name: string, first: number];
	lessons: Lesson[];
	lookBack: LookBack;
	essay: Essay;
};

export type MixedQuestion = Question & { id: string; needs: string[] };

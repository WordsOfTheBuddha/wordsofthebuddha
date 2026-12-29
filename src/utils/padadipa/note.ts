/**
 * A reader's note to Padadīpa: an error in an entry, or a word that is
 * missing. Shared by the drawer's forms and /api/report-issue, so both sides
 * agree on what a note needs. Notes are filed as public GitHub issues.
 */

export const NOTE_KIND = "padadipa";
export const NOTE_LICENSE = "CC BY 4.0";
export const NOTE_LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";
export const NOTE_MAX_TEXT = 2000;
export const NOTE_MAX_LINE = 300;
export const NOTE_MAX_TICKED = 40;

/** What a report can be about, with the question its form asks. */
export const REPORT_ABOUT = [
	[
		"wrong",
		"Something is wrong",
		"What is conveyed wrongly, and what would be right?",
	],
	[
		"example",
		"A better example",
		"Which passage shows the meaning better?",
	],
	["sense", "A missing meaning", "What else does it mean, and where?"],
	[
		"related",
		"A missing related word",
		"Which word belongs here, and why?",
	],
] as const;

export type PadadipaNote = {
	type: "report" | "word";
	word: string;
	/** Optional, only for credit. */
	name: string;
	/** The reader agreed to publish their own wording under NOTE_LICENSE. */
	agreed: boolean;
	/** Which offline copy sent the reader here, from its link. */
	copy: string;
	// A report on an entry
	about: string;
	passage: string;
	line: string;
	shown: string;
	/** Set when the entry was gathered from the glosses, not written. */
	from: string;
	ticked: string[];
	text: string;
	// A word that is missing
	where: string;
	meaning: string;
	example: string;
	related: string;
};

function clean(value: unknown, max: number): string {
	if (typeof value !== "string") return "";
	return value
		.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
		.trim()
		.slice(0, max);
}

/** Wording of the reader's own, which needs their agreement to publish. */
export function hasOwnWording(
	note: Partial<Pick<PadadipaNote, "text" | "meaning" | "example" | "related">>,
): boolean {
	return [note.text, note.meaning, note.example, note.related].some(
		(value) => !!value?.trim(),
	);
}

export type ParsedNote =
	| { ok: true; value: PadadipaNote }
	| { ok: false; error: string };

export function parsePadadipaNote(raw: unknown): ParsedNote {
	const r = (raw && typeof raw === "object" ? raw : {}) as Record<
		string,
		unknown
	>;
	const line = (key: string) =>
		clean(r[key], NOTE_MAX_LINE).replace(/\s+/g, " ");
	const text = (key: string) => clean(r[key], NOTE_MAX_TEXT);
	const type = r.type === "word" ? "word" : "report";
	const report = type === "report";
	const about = REPORT_ABOUT.find(([key]) => key === r.about) ?? REPORT_ABOUT[0];
	const value: PadadipaNote = {
		type,
		word: clean(r.word, 80).replace(/\s+/g, " "),
		name: clean(r.name, 80).replace(/\s+/g, " "),
		agreed: r.agreed === true,
		copy: clean(r.copy, 60).replace(/\s+/g, " "),
		about: report ? about[1] : "",
		passage: report ? line("passage") : "",
		line: report ? line("line") : "",
		shown: report ? line("shown") : "",
		from: report ? line("from") : "",
		ticked:
			report && Array.isArray(r.ticked)
				? r.ticked
						.slice(0, NOTE_MAX_TICKED)
						.map((x) => clean(x, 160).replace(/\s+/g, " "))
						.filter(Boolean)
				: [],
		text: report ? text("text") : "",
		where: report ? "" : line("where"),
		meaning: report ? "" : text("meaning"),
		example: report ? "" : text("example"),
		related: report ? "" : line("related"),
	};

	if (!value.word) return { ok: false, error: "Please add the word first." };
	if (report && !value.text && !value.ticked.length) {
		return {
			ok: false,
			error: "Please tick what it’s about, or add a few words.",
		};
	}
	const typed = [
		value.word,
		value.name,
		value.text,
		value.where,
		value.meaning,
		value.example,
		value.related,
		value.copy,
	].join("\n");
	if (/https?:\/\/|\bwww\./i.test(typed)) {
		return {
			ok: false,
			error: "Please leave out web links. A reference such as MN 22 is enough.",
		};
	}
	if (hasOwnWording(value) && !value.agreed) {
		return {
			ok: false,
			error: `Please agree to publish your words under ${NOTE_LICENSE}, or leave them out.`,
		};
	}
	return { ok: true, value };
}

/** Fenced, so nothing a reader types can mention, link or format on GitHub. */
function fence(text: string): string {
	return "```\n" + text.replace(/```/g, "'''") + "\n```";
}

export function padadipaNoteTitle(note: PadadipaNote): string {
	const word = note.word.replace(/[@#`<>]/g, "").trim() || "a word";
	if (note.type === "report") {
		return `Padadīpa: ${word} (${note.about.toLowerCase()})`;
	}
	return hasOwnWording(note)
		? `Padadīpa: a suggested entry for ${word}`
		: `Padadīpa: please add ${word}`;
}

export function padadipaNoteBody(note: PadadipaNote, pageUrl: string): string {
	const rows: [string, string][] = [
		["Word", note.word],
		["About", note.about],
		["Passage", note.passage],
		["Line", note.line],
		["Shown to the reader", note.shown],
		["Entry made from", note.from],
		["Read in the offline copy", note.copy],
		["Ticked", note.ticked.join("\n")],
		["Their note", note.text],
		["Met in", note.where],
		["Suggested meaning", note.meaning],
		["Passage that shows it", note.example],
		["Related words", note.related],
		["Name, which may be used for credit", note.name],
	];
	const out = [
		note.type === "report"
			? "A reader’s report on a Padadīpa entry."
			: "A reader’s request for a word that Padadīpa doesn’t have.",
		"",
		`**Page:** ${pageUrl}`,
	];
	for (const [name, value] of rows) {
		if (value) out.push("", `**${name}**`, "", fence(value));
	}
	out.push(
		"",
		hasOwnWording(note)
			? `**License:** the reader confirmed that they wrote this and agreed to publish it under [${NOTE_LICENSE}](${NOTE_LICENSE_URL}).`
			: "**License:** no wording of the reader’s own, so no agreement was needed.",
	);
	return out.join("\n");
}

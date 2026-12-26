import type { ContentPair } from "./contentParser";

/**
 * Read the chanting guide as titled sections. Each verse block is exactly two
 * lines (Pāli, then English); a standalone italic block is an editorial note.
 * The preamble and an untitled gap in the source are not chant text.
 */
export function parseChantingVerses(source: string): ContentPair[] {
	const [, ...sections] = source.replace(/\r\n/g, "\n").split(/^## /m);
	if (!sections.length) throw new Error("No chanting sections found");
	let paliOrdinal = 0;

	return sections.flatMap((section) => {
		const [heading, ...lines] = section.split("\n");
		const title = heading.trim();
		const blocks = lines
			.join("\n")
			.trim()
			.split(/\n[ \t]*\n/)
			.map((block) => block.trim())
			.filter((block) => block && block !== "---");
		const isNote = (block: string) => /^\*[^*\n]+\*$/.test(block);

		if (/^\d+\.$/.test(title) && blocks.length === 1 && isNote(blocks[0])) {
			return [];
		}
		if (!title || !blocks.some((block) => !isNote(block))) {
			throw new Error(`Missing title or verses in chanting section "${title}"`);
		}

		const verses = blocks.map<ContentPair>((block) => {
			if (isNote(block)) return { type: "other", english: block };
			const [pali, english, ...rest] = block
				.split("\n")
				.map((line) => line.trim());
			if (!pali || !english || rest.length) {
				throw new Error(
					`Expected a Pāli–English pair in chanting section "${title}": ${pali}`,
				);
			}
			return { type: "paragraph", pali, english, paliOrdinal: ++paliOrdinal };
		});
		return [{ type: "other", english: `## ${title}` }, ...verses];
	});
}

/** A passage as the lessons and the text pages show it: each paragraph in English, with its Pāli. */
export type Passage = {
	id: string;
	/** Such as "Kd 1:28". */
	ref: string;
	title: string;
	/** The page of this site that the words are quoted from. Without one, the passage is a draft. */
	site?: string;
	source?: string;
	note?: string;
	english: string[];
	pali: string[];
};

const FRONT = /^---\n([\s\S]*?)\n---\n/;

/**
 * Reads a file of src/content/vinaya: English paragraphs, each followed by its
 * Pāli as a quote (`> …`). Throws when a paragraph lacks its other half, so that
 * a slip in a file stops the build and not a learner.
 */
export function parsePassage(id: string, text: string): Passage {
	const clean = text.replace(/\r\n/g, "\n");
	const front = clean.match(FRONT);
	if (!front) throw new Error(`${id}: no frontmatter`);
	const fields: Record<string, string> = {};
	for (const line of front[1].split("\n")) {
		const at = line.indexOf(":");
		if (at < 0) continue;
		const value = line.slice(at + 1).trim();
		fields[line.slice(0, at).trim()] = value.startsWith('"') ? JSON.parse(value) : value;
	}
	const blocks = clean
		.slice(front[0].length)
		.split(/\n\s*\n/)
		.map((block) => block.trim())
		.filter(Boolean);
	const english: string[] = [];
	const pali: string[] = [];
	for (const block of blocks) {
		if (block.startsWith(">")) pali.push(block.replace(/^>\s?/gm, "").trim());
		else english.push(block);
		if (pali.length > english.length || english.length > pali.length + 1) {
			throw new Error(`${id}: a paragraph has no Pāli, or no English, near “${block.slice(0, 40)}”`);
		}
	}
	if (!english.length || english.length !== pali.length) throw new Error(`${id}: the last paragraph has no Pāli`);
	if (!fields.ref || !fields.title) throw new Error(`${id}: ref and title are needed`);
	return {
		id,
		ref: fields.ref,
		title: fields.title,
		...(fields.site ? { site: fields.site } : {}),
		...(fields.source ? { source: fields.source } : {}),
		...(fields.note ? { note: fields.note } : {}),
		english,
		pali,
	};
}

/** Kd 1:6 before Kd 1:28, chapters before rules. */
const order = ({ ref }: Passage): (string | number)[] =>
	[["Kd", "Pm", "Pj", "Ss", "Ay", "Np", "Pc", "Pd", "Sk", "As"].indexOf(ref.split(" ")[0]), ...(ref.match(/\d+/g) ?? []).map(Number)];

export function byReference(a: Passage, b: Passage): number {
	const [x, y] = [order(a), order(b)];
	for (let i = 0; i < Math.max(x.length, y.length); i++) {
		const difference = Number(x[i] ?? 0) - Number(y[i] ?? 0);
		if (difference) return difference;
	}
	return a.id.localeCompare(b.id, "en", { numeric: true });
}

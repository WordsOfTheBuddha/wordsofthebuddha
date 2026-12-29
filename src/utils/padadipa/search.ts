/**
 * Free typing over Padadīpa's entries. Accents aren't needed, any form finds
 * its word, common English spellings (sankhara, dharma, nirvana) are folded
 * together, and an English meaning finds the word it belongs to.
 */
import { formKey, type Entries, type Entry } from "./entries";

export type Hit = {
	id: string;
	/** The form that matched, when it isn't the headword. */
	form?: string;
	/** What the entry says, with the matched part between \u0001 and \u0002. */
	text: string;
	score: number;
};

export type Found = {
	hits: Hit[];
	/** The top hit is the word that was typed, not only something close. */
	exact: boolean;
	/** Nothing matched; these are only spelled almost the same. */
	near: boolean;
};

const bare = (s: string) =>
	s
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z]/g, "");

/** One spelling for the many ways people write the same sound. */
const loose = (s: string) =>
	bare(s)
		.replace(/ee/g, "i")
		.replace(/oo/g, "u")
		.replace(/w/g, "v")
		.replace(/ksh?|x/g, "k")
		.replace(/(.)h+/g, "$1")
		.replace(/([a-z])m(?=[^aeioumpbhy])/g, "$1n")
		.replace(/ny|jn/g, "n")
		.replace(/r(?=[^aeiou])/g, "")
		.replace(/([ktpdbgs])r/g, "$1")
		.replace(/v/g, "b")
		.replace(/(.)\1+/g, "$1");

const ENDINGS =
	/^(o|a|am|ena|assa|aya|amha|asma|amhi|asmim|e|ehi|anam|esu|i|ino|im|inam|ihi|isu|u|uno|um|unam|usu|uhi|ani|ayo|asu|ati|anti|ami|atha|eti|enti)$/;

function distance(a: string, b: string, max: number): number {
	if (Math.abs(a.length - b.length) > max) return max + 1;
	let row = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			next[j] = Math.min(
				row[j] + 1,
				next[j - 1] + 1,
				row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
			);
		}
		row = next;
	}
	return row[b.length];
}

export function createSearch(entries: Entries) {
	const { words } = entries.data;
	const shelf = [...entries.forms()].map(([id, forms]) => ({
		id,
		entry: words[id] as Entry,
		bare: bare(id),
		loose: loose(id),
		stem: bare(id).replace(/[aiu]m?$/, ""),
		forms: [...forms].map((form) => ({
			form,
			bare: bare(form),
			loose: loose(form),
		})),
	}));

	return function search(typed: string): Found {
		const t = typed.trim().toLowerCase();
		const b = bare(t);
		const l = loose(t);
		if (!b) return { hits: [], exact: false, near: false };

		const re =
			t.length > 2
				? new RegExp(
						`(^|[^\\p{L}])(${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
						"iu",
					)
				: null;
		const mark = (s: string) =>
			re ? s.replace(re, "$1\u0001$2\u0002") : s;
		/** 8 for the whole word, 1 for the start of one, 0 for no match. */
		const says = (s: string) => {
			const m = re?.exec(s);
			if (!m) return 0;
			const after = s[m.index + m[0].length];
			return !after || !/\p{L}/u.test(after) ? 8 : 1;
		};

		const found: (Hit & { english: boolean })[] = [];
		for (const x of shelf) {
			let score = 0;
			let form: string | undefined;
			let line = "";
			let english = false;
			const put = (
				s: number,
				via?: { form?: string; line?: string; english?: boolean },
			) => {
				if (s <= score) return;
				score = s;
				form = via?.form;
				line = via?.line ?? "";
				english = !!via?.english;
			};
			if (x.bare === b) put(formKey(x.id) === formKey(t) ? 103 : 100);
			else if (x.loose === l) put(90);
			else if (x.bare.startsWith(b)) put(70);
			else if (b.length > 2 && x.loose.startsWith(l)) put(40);
			for (const f of x.forms) {
				if (f.bare === b)
					put(f.form === formKey(t) ? 98 : 95, { form: f.form });
				else if (f.loose === l) put(85, { form: f.form });
				else if (b.length > 2 && f.bare.startsWith(b))
					put(48, { form: f.form });
			}
			if (
				score < 85 &&
				x.stem.length > 2 &&
				b.startsWith(x.stem) &&
				ENDINGS.test(b.slice(x.stem.length))
			) {
				put(84, { form: t });
			}
			for (const [name, gloss] of x.entry.s ?? []) {
				const whole = name + (gloss ? `: ${gloss}` : "");
				const inName = says(name);
				const inGloss = says(gloss ?? "");
				if (inName) put(64 + inName, { line: whole, english: true });
				if (inGloss) put(36 + inGloss, { line: whole, english: true });
			}
			const inSum = says(x.entry.one || x.entry.sum || "");
			if (inSum) put(46 + inSum, { english: true });
			if (score) {
				found.push({
					id: x.id,
					form,
					text: mark(line || x.entry.one || x.entry.sum || ""),
					// Between equals, the commoner word first.
					score: score + Math.min(1.9, Math.log10(x.entry.n || 1) / 3),
					english,
				});
			}
		}

		let near = false;
		if (!found.length && l.length > 4) {
			const max = l.length > 7 ? 2 : 1;
			near = true;
			for (const x of shelf) {
				const far = distance(l, x.loose, max);
				if (far > max) continue;
				found.push({
					id: x.id,
					text: x.entry.one || x.entry.sum || "",
					score: 12 - far,
					english: false,
				});
			}
		}
		found.sort((a, c) => c.score - a.score);
		const exact = !!found[0] && found[0].score >= 84;
		return {
			hits: found
				.filter((x) => !exact || !x.english)
				.slice(0, 6)
				.map(({ english: _english, ...hit }) => hit),
			exact,
			near: near && found.length > 0,
		};
	};
}

export type Search = ReturnType<typeof createSearch>;

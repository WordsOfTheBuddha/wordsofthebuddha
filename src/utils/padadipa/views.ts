/**
 * What the drawer draws for one of Padadīpa's words: the short view a tap
 * opens, and the full entry behind View more. Strings only; drawer.ts puts
 * them on the page and answers the taps.
 */
import {
	formKey,
	type Entries,
	type Entry,
	type Look,
	type Place,
} from "./entries";

export const DPD_CREDIT = "Digital Pāḷi Dictionary, CC BY-NC-SA 4.0";
export const ASK_REPORT = "Spot an error?";
export const ASK_WORD = "Add this word?";

export function esc(value: unknown): string {
	return String(value).replace(
		/[&<>"']/g,
		(c) => `&#${c.charCodeAt(0)};`,
	);
}

const icon = (d: string) =>
	`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const DOWN = icon("M3 6l5 5 5-5");
const UP = icon("M3 10l5-5 5 5");
const PREVIOUS = icon("M10 3L5 8l5 5");

export function backButton(label: string | null): string {
	return label == null
		? ""
		: `<button type="button" class="pd-back" data-pd="back" aria-label="Back to ${esc(label)}" title="Back to ${esc(label)}">${PREVIOUS}</button>`;
}

export function titleRow(
	back: string | null,
	head: string,
	after = "",
): string {
	return `<div class="pd-title">${backButton(back)}<div class="pd-head">${head}</div>${after}</div>`;
}

const flag = (what: "report" | "ask", text: string) =>
	`<button type="button" class="pd-flag" data-pd="${what}">${text}</button>`;

const EARLY = `<span class="pd-tag" title="Written for Padadīpa, and still being reviewed">Early entry</span>`;
const GATHERED = `<span class="pd-tag" title="Gathered from the glosses in this site’s translations, and not yet written as an entry">From the glosses</span>`;
const tagOf = (entry: Entry) => (entry.from ? GATHERED : EARLY);

/** What a stretch of our own markup says, without the markup. */
const plain = (html: string) =>
	html
		.replace(/<[^>]+>/g, "")
		.replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
		.replace(/\s+/g, " ")
		.trim();

/** What a reader can point at in a report: the parts of the full entry. */
type Sense = NonNullable<Entry["s"]>[number];

export type EntryPart = {
	title: string;
	items: { name: string; tag: string; quote?: string }[];
};

const count = (n: number, one: string) =>
	`${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const senseLine = ([name, gloss]: Sense) => [name, gloss].filter(Boolean).join(": ");
/** A gathered meaning can be a gloss alone, where the text keeps the Pāli word. */
const senseHtml = (name: string, gloss: string) =>
	[name && `<strong>${esc(name)}</strong>`, esc(gloss)].filter(Boolean).join(" ");

/**
 * The last row of a word's view. "Spot an error?", or "Add this word?" where
 * we have no entry, always ends it, so the link never moves.
 */
const lastRow = (start: string, link: string) =>
	`<div class="pd-more">${start}${link}</div>`;

/** Text and a tag that stays on the line of the word before it. */
function tagged(text: string, tag: string, bold: boolean): string {
	const wrap = (s: string) => (bold && s ? `<strong>${esc(s)}</strong>` : esc(s));
	const cut = text.lastIndexOf(" ") + 1;
	return `${wrap(text.slice(0, cut))}<span class="pd-stay">${wrap(text.slice(cut))} ${tag}</span>`;
}

export function createViews(
	entries: Entries,
	/** The discourse the reader is in, such as `mn22`. */
	discourse: () => string = () => "",
) {
	const { passages } = entries.data;

	/** A stretch of a passage with every Pāli word tappable. */
	function pali(p: number, from: number, to: number, current: number): string {
		const P = passages[p];
		let out = "";
		let at = from;
		P.k.forEach((w, i) => {
			if (w[0] < from || w[1] > to) return;
			const cls = `pd-w${w[3] ? " is-ours" : ""}${i === current ? " is-current" : ""}`;
			out += `${esc(P.pa.slice(at, w[0]))}<span class="${cls}" role="button" tabindex="0" data-pd-at="${p}.${i}">${esc(P.pa.slice(w[0], w[1]))}</span>`;
			at = w[1];
		});
		return out + esc(P.pa.slice(at, to));
	}

	/**
	 * Says where a quote is from before it starts, so that nobody takes it for
	 * the passage they are reading.
	 */
	function source(p: number): string {
		const { id, ref } = passages[p];
		const slug = id.split("~")[0];
		return `For example, in ${slug === discourse() ? "this discourse, " : ""}<a href="/${esc(slug)}">${esc(ref)}</a>`;
	}
	const example = ([p, i]: Place) =>
		`<p class="pd-same">${source(p)}:</p>${pair(p, i)}`;

	/** The phrase around one word, with the site's English for it. */
	function pair(p: number, i: number): string {
		const P = passages[p];
		const w = P.k[i];
		const clause = P.c[w[2]];
		const over = w[7]?.e;
		let en: string;
		if (over) {
			const [phrase, part] = over;
			const x = phrase.indexOf(part);
			en = `${esc(phrase.slice(0, x))}<mark>${esc(part)}</mark>${esc(phrase.slice(x + part.length))}`;
		} else if (!P.en) {
			en = `<em>This discourse has no English here yet, so only the Pāli is shown.</em>`;
		} else {
			const [start, end] = [clause[2], clause[3]];
			const [a, b] = w[6] > w[5] ? [w[5], w[6]] : [end, end];
			// The site's own list numbers, like "3.)", mean nothing in a short quote.
			const say = (x: number, y: number) =>
				esc(
					P.en.slice(x, y).replace(/(^|\s)\(?\d{1,2}\.\)\s+/g, "$1"),
				);
			en = `${say(start, a)}${b > a ? `<mark>${say(a, b)}</mark>` : ""}${say(b, end)}`;
		}
		return `<p class="pd-pali" lang="pi">${pali(p, clause[0], clause[1], i).trim()}</p><p class="pd-english">${en.trim()}</p>`;
	}

	/** What the tapped form is, and what it does in the sentence. */
	function formLine(look: Look): string {
		const { entry, id } = look;
		const does = entries.grammarOf(look);
		if (does[0] === "=") return `<p class="pd-form">${esc(does.slice(1))}</p>`;
		const same = look.form === formKey(id);
		if (same && !does) return "";
		const kind = entry.one ? "" : entry.kind.replace(", compound", "");
		const what = same
			? kind.charAt(0).toUpperCase() + kind.slice(1)
			: `From <b lang="pi">${esc(id)}</b>${kind ? `, ${esc(kind)}` : ""}`;
		return `<p class="pd-form">${what}${does ? `: ${esc(does)}` : ""}</p>`;
	}

	/** Short enough to stand in the first view, where space is precious. */
	const isShort = (p: number) => passages[p].en.length <= 220;

	const relatedRow = ([word, en]: [string, string]) =>
		`<button type="button" class="pd-related" data-pd-word="${esc(word)}"><b lang="pi">${esc(word)}</b> <span>${esc(en)}</span></button>`;

	const entryRow = (entry: Entry, isFull: boolean) =>
		lastRow(
			`<button type="button" class="pd-pill" data-pd="${isFull ? "less" : "more"}" aria-expanded="${isFull}">${isFull ? `View less${UP}` : `View more${DOWN}`}</button><span class="pd-count">${entry.from ? `Glossed in ${count(entry.d, "discourse")}` : `${count(entry.n, "use")}<span class="pd-in">, ${count(entry.d, "discourse")}</span>`}</span>`,
			flag("report", ASK_REPORT),
		);

	/** How we know which meaning this is, when we don't have the passage. */
	/** Whether the reader met it somewhere that doesn't say which meaning it has. */
	const isOpen = ({ entry, p, open, sense }: Look) =>
		(p >= 0 || !!open) && (entry.s?.length ?? 0) > 1 && !entry.s?.[sense];
	/** What a reader is told about the one sense that's marked. */
	const hereLabel = ({ usual, nearby }: Look) =>
		usual ? "Usual meaning" : nearby ? "Meaning in this discourse" : "Meaning here";
	const settledBy = ({ entry, nearby, usual }: Look) =>
		usual
			? "This is its usual meaning. The words around it don’t settle the meaning here."
			: nearby
				? "Meaning here, as glossed elsewhere in this discourse."
				: entry.from
					? "Meaning here, as glossed in this paragraph."
					: "Meaning here, by the words around it.";

	/** The tapped word where it stands: its meaning, the phrase, what's near it. */
	function short(look: Look, back: string | null): string {
		const { entry, p, i, sense, note } = look;
		const use =
			p >= 0
				? `<div class="pd-use">${look.elsewhere ? example([p, i]) : pair(p, i)}</div>`
				: "";
		const head = `<b lang="pi">${esc(look.head)}</b>`;
		const nested = back == null ? "" : " is-nested";

		if (entry.one) {
			return `<div class="pd pd-short is-alone${nested}"><div>
				${titleRow(back, head, tagOf(entry))}
				<p class="pd-meaning">${esc(note || entry.one)}</p>
				${note ? `<p class="pd-form">In general: ${esc(entry.one)}</p>` : ""}
				${use}${look.form === formKey(look.id) ? "" : formLine(look)}
			</div>
			${lastRow(`<span class="pd-count">${count(entry.n, "use")} in the discourses</span>`, flag("report", ASK_REPORT))}</div>`;
		}

		const senses = entry.s ?? [];
		const known = senses.length > 1 && !!senses[sense];
		const unsure = isOpen(look);
		const meaning = note || (senses[sense] ? senseLine(senses[sense]) : entry.sum);
		// A gathered entry leads with its most used meaning, so that isn't listed again.
		const first = known ? sense : entry.from ? 0 : -1;
		const others = senses.filter((_, k) => k !== first).slice(0, 3);
		const quoted =
			p >= 0 ? undefined : known ? senses[sense][2] : entry.from && senses.length === 1 ? senses[0][2] : undefined;
		return `<div class="pd pd-short${nested}"><div>
			${titleRow(back, head, tagOf(entry))}
			<p class="pd-meaning">${esc(meaning ?? "")}</p>
			${unsure && !note && !entry.from ? `<p class="pd-form">The words around it don’t settle the meaning here, so this is the overall sense.</p>` : ""}
			${known && (p < 0 || look.elsewhere) ? `<p class="pd-form">${settledBy(look)}</p>` : ""}
			${entry.from && !known && senses.length > 1 ? `<p class="pd-form">This is the meaning glossed most often, of ${senses.length}.${look.open ? " The words around it don’t settle the meaning here." : ""}</p>` : ""}
			${use}${formLine(look)}
		</div>
		<div class="pd-extra">
			${senses.length > 1 ? `<section><h4>${first < 0 ? "Senses" : "Other senses"}</h4><ul>${others.map(([name, gloss]) => `<li>${senseHtml(name, gloss)}</li>`).join("")}</ul></section>` : ""}
			${quoted && isShort(quoted[0]) ? `<section><h4>${source(quoted[0])}</h4>${pair(...quoted)}</section>` : ""}
			${entry.r?.length ? `<section><h4>Related words</h4>${entry.r.slice(0, 3).map(relatedRow).join("")}</section>` : ""}
		</div>
		${entryRow(entry, false)}</div>`;
	}

	/** The whole entry. */
	function full(look: Look, back: string | null): string {
		const { entry, p, sense, note, id } = look;
		const senses = entry.s ?? [];
		const does = entries.grammarOf(look);
		const name = entries.nameOf(look);
		const here = `<span class="pd-here">${hereLabel(look)}</span>`;
		const row = (
			title: string,
			gloss: string,
			at: Place | undefined,
			isHere: boolean,
			also: string[] = [],
		) =>
			`<div class="pd-sense"><p>${isHere ? (title ? `${tagged(title, here, true)} ${esc(gloss)}` : `${here} ${esc(gloss)}`) : senseHtml(title, gloss)}</p>${also.length ? `<p class="pd-also">Also glossed as ${also.map((x) => `“${esc(x)}”`).join(" and ")}</p>` : ""}${at ? example(at) : ""}</div>`;
		return `<div class="pd pd-full${entry.from ? " is-gathered" : ""}">
			${titleRow(back, `<h2 class="pd-headword" tabindex="-1" lang="pi">${esc(id)}</h2>`, tagOf(entry))}
			<article class="pd-entry">
				${entry.from ? "" : `<p class="pd-kind">${esc(entry.kind)}<span class="pd-uses">, ${count(entry.n, "use")} in ${count(entry.d, "discourse")}</span></p>
				<p class="pd-sum">${esc(entry.sum ?? "")}</p>`}
				${note ? `<p class="pd-now">${here} ${esc(note)}</p>` : ""}
				${entry.parts ? `<p class="pd-form">Parts: ${esc(entry.parts)}</p>` : ""}
				${does ? `<p class="pd-form">This form: <b lang="pi">${esc(look.head.toLowerCase())}</b>, ${does[0] === "=" ? esc(does[1].toLowerCase() + does.slice(2)) : esc(does)}.${name ? ` In grammar books: ${esc(name)}.` : ""}</p>` : ""}
				<div class="pd-columns">
					<section>
						<h3>${senses.length > 1 ? "Senses" : entry.from ? "Meaning" : "In the discourses"}</h3>
						${isOpen(look) && !note ? `<p class="pd-form">The words around it don’t settle which one is the meaning here.</p>` : ""}
						${senses.map(([title, gloss, at, also], k) => row(title, gloss, at, k === sense && senses.length > 1, also)).join("")}
						${(entry.m ?? []).map(([title, at]) => row(title, "", at, false)).join("")}
					</section>
					<div class="pd-side">
						${entry.r?.length ? `<section><h3>Related words</h3>${entry.r.map(relatedRow).join("")}</section>` : ""}
						${entry.k?.length ? `<section class="pd-key"><h3>${entry.from ? "Glossed in" : "Key discourses"}</h3>${entry.k.map(([ref, title, why]) => `<a href="/${esc(ref.toLowerCase().replace(/\s/g, "").replace(/–/g, "-"))}">${esc(ref)} ${esc(title)}${why ? `<span>${esc(why)}</span>` : ""}</a>`).join("")}</section>` : ""}
						<section><h3>More on this word</h3>${entry.page ? `<a class="pd-related" href="${esc(entry.page)}">Its own page${entry.d > (entry.k?.length ?? 0) ? `, with all ${entry.d} discourses` : ""}</a>` : "<div data-pd-encyclopedia></div>"}<button type="button" class="pd-related" data-pd="dictionaries">What DPD and PED say</button></section>
					</div>
				</div>
				<p class="pd-credit">${entry.from ? `Gathered from the glosses in this site’s translations, and free to use (CC0). It hasn’t been written or checked as an entry yet, so please tell us what’s wrong. Word forms are matched with the ${DPD_CREDIT}.` : `<a href="/padadipa">Padadīpa</a>, a lamp on the Buddha’s words. This is an early entry, still being reviewed. Its meanings are written from the discourses; word forms are matched with the ${DPD_CREDIT}.`}</p>
			</article>
			${entryRow(entry, true)}
		</div>`;
	}

	/** The entry's parts, in the order the full view has them. */
	function parts(look: Look): EntryPart[] {
		const { entry, note } = look;
		if (entry.one) return [];
		const shown = (title: string, gloss: string, at?: Place) => ({
			name: senseLine([title, gloss]),
			tag: `${title || gloss.slice(0, 60)}${at ? `, ${passages[at[0]].ref}` : ""}`,
			quote: at
				? `${plain(source(at[0]))}: ${plain(pair(...at).replace(/^<p class="pd-pali".*?<\/p>/s, ""))}`
				: undefined,
		});
		const all: EntryPart[] = [
			{
				title: "The short meaning",
				items: [{ name: note || entry.sum || "", tag: "The short meaning" }],
			},
			{
				title: "Senses and examples",
				items: [
					...(entry.s ?? []).map(([title, gloss, at], k, all) => {
						const part = shown(title, gloss, at);
						return k === look.sense && all.length > 1
							? { ...part, name: `${part.name} (${hereLabel(look).toLowerCase()})` }
							: part;
					}),
					...(entry.m ?? []).map(([title, at]) => shown(title, "", at)),
				],
			},
			{
				title: "Related words",
				items: (entry.r ?? []).map(([word, en]) => ({
					name: en ? `${word}: ${en}` : word,
					tag: `Related word: ${word}`,
				})),
			},
			{
				title: entry.from ? "Glossed in" : "Key discourses",
				items: (entry.k ?? []).map(([ref, title, why]) => ({
					name: `${ref}: ${title}`,
					tag: `${entry.from ? "Glossed in" : "Key discourse:"} ${ref}`,
					quote: why,
				})),
			},
		];
		return all.filter((part) => part.items.length);
	}

	return { short, full, pair, parts };
}

/** A word that no dictionary here knows. */
export function nothingFound(word: string, back: string | null): string {
	return `<div class="pd pd-short is-alone${back == null ? "" : " is-nested"}"><div>
		${titleRow(back, `<b lang="pi">${esc(word)}</b>`)}
		<p class="pd-meaning">No meaning found for this form.</p>
		<p class="pd-form">It may be two or more words run together.</p>
		<p class="pd-actions"><button type="button" class="pd-big" data-pd="ask">Ask for this word</button></p>
	</div></div>`;
}

/** The last row under DPD's and PED's meanings, for a word we haven't written. */
export function askLine(): string {
	return lastRow(
		`<span class="pd-count">Not in Padadīpa yet</span>`,
		flag("ask", ASK_WORD),
	);
}

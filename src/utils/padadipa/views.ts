/**
 * What the drawer draws for one of Padadīpa's words: the short view a tap
 * opens, and the full entry behind View more. Strings only; drawer.ts puts
 * them on the page and answers the taps.
 */
import {
	formKey,
	type Entries,
	type Entry,
	type Gloss,
	type Look,
	type Place,
} from "./entries";
import { otherSenses } from "./gloss";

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

type Sense = NonNullable<Entry["s"]>[number];

/** What a reader can point at in a report: the parts of the full entry. */
export type EntryPart = {
	title: string;
	items: { name: string; tag: string; quote?: string }[];
};

const count = (n: number, one: string) =>
	`${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const senseLine = ([name, gloss]: Sense) => [name, gloss].filter(Boolean).join(": ");
const capital = (s: string) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

/** A meaning in the order it is read: the key word, what it says, anything more. */
type Said = {
	lead: string;
	gist: string;
	rest: string;
	/** The gist with a gloss's own links. */
	html?: string;
};

/** Our meanings open with a word or a short phrase, then a colon or a full stop. */
export function said(text: string): Said {
	const first = /^.+?[.!?]”?(?=\s+[\p{Lu}“])/su.exec(text)?.[0] ?? text;
	const rest = text.slice(first.length).trim();
	const cut = /^([^:]{1,45}):\s+(.+)$/su.exec(first);
	if (cut) return { lead: cut[1], gist: cut[2], rest };
	return first.length <= 60
		? { lead: first.replace(/\.$/, ""), gist: "", rest }
		: { lead: "", gist: first, rest };
}
/** A gathered meaning can be a gloss alone, where the text keeps the Pāli word. */
const saidBySense = ([name, gloss]: Sense): Said =>
	name ? { lead: name, gist: gloss, rest: "" } : said(gloss);

/** The key word large, and under it what it means. */
const meaning = ({ lead, gist, html }: Said) =>
	(lead ? `<p class="pd-lead${lead.length > 40 ? " is-long" : ""}">${esc(capital(lead))}</p>` : "") +
	(gist ? `<p class="pd-gist">${html ? capital(html) : esc(capital(gist))}</p>` : "");

/** A gloss that names no Pāli keeps its English as the headword. */
const saidByGloss = ({ name, text, html }: Gloss): Said =>
	name || /<|&/.test(html) ? { lead: name, gist: text, rest: "", html } : said(text);

/** At most this many of each beside a gloss; the rest waits under View more. */
const BESIDE = 3;

/**
 * The last row of a word's view. "Spot an error?", or "Add this word?" where
 * we have no entry, always ends it, so the link never moves.
 */
const lastRow = (start: string, link: string) =>
	`<div class="pd-more">${start}${link}</div>`;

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
	/** The reader's own line, which can stand word for word in another discourse. */
	function inThisLine(p: number): string {
		const { id, ref } = passages[p];
		const slug = id.split("~")[0];
		return slug === discourse()
			? "In this line:"
			: `In this line, as in <a href="/${esc(slug)}">${esc(ref)}</a>:`;
	}
	const example = (at: Place) => quote(`${source(at[0])}:`, at);
	/** A passage set apart from our own words, under a line that says whose it is. */
	const quote = (from: string, at: Place) =>
		`<div class="pd-quote"><p class="pd-from">${from}</p>${pair(...at)}</div>`;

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
		if (look.gloss) return "";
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

	const relatedRow = ([word, en]: [string, string]) =>
		`<button type="button" class="pd-related" data-pd-word="${esc(word)}"><b lang="pi">${esc(word)}</b> <span>${esc(en)}</span></button>`;

	const entryRow = (entry: Entry, isFull: boolean) =>
		lastRow(
			`<button type="button" class="pd-pill" data-pd="${isFull ? "less" : "more"}" aria-expanded="${isFull}">${isFull ? `View less${UP}` : `View more${DOWN}`}</button><span class="pd-count">${entry.from ? `Glossed in ${entry.d.toLocaleString("en-US")}<span class="pd-in"> discourse${entry.d === 1 ? "" : "s"}</span>` : count(entry.n, "use")}</span>`,
			flag("report", ASK_REPORT),
		);

	/** Whether the reader met it somewhere that doesn't say which meaning it has. */
	const isOpen = ({ entry, p, open, sense }: Look) =>
		(p >= 0 || !!open) && (entry.s?.length ?? 0) > 1 && !entry.s?.[sense];
	const isKnown = ({ entry, sense }: Look) =>
		(entry.s?.length ?? 0) > 1 && !!entry.s?.[sense];
	/** What a reader is told about the one sense that's marked. */
	const hereLabel = ({ usual, nearby }: Look) =>
		usual ? "Usual meaning" : nearby ? "Meaning in this discourse" : "Meaning here";
	/** The same, with how we know it. */
	const settledBy = (look: Look) => {
		const { entry, nearby, usual, p, elsewhere, note } = look;
		if (look.gloss) return "Meaning here";
		if (usual) return "Usual meaning. The words around it don’t settle the meaning here";
		if (nearby) return "Meaning here, as glossed elsewhere in this discourse";
		if (note || (p >= 0 && !elsewhere)) return hereLabel(look);
		return entry.from
			? "Meaning here, as glossed in this paragraph"
			: "Meaning here, by the words around it";
	};

	/**
	 * Said only when the meaning on show may not be the one meant here. A few
	 * senses are named, so that the reader can choose, unless they are listed
	 * right below.
	 */
	function doubt(look: Look, listed = false): string {
		const { entry, note, usual } = look;
		const senses = entry.s ?? [];
		if (look.gloss || note || senses.length < 2) return "";
		if (isKnown(look)) return usual ? "This is its usual meaning." : "";
		// A gathered entry leads with its most used meaning.
		const names = senses.slice(entry.from ? 1 : 0).map(([name, gloss]) => name || said(gloss).lead);
		const few = names.length < 4 && names.every(Boolean) && names.join("").length <= 90;
		const list = names.map((name) => `<b>${esc(name)}</b>`);
		const joined = (by: string) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} ${by} ${list.at(-1)}` : list[0]);
		if (entry.from)
			return few && !listed
				? `It can also mean ${joined("or")}.`
				: `This is the most common of its ${senses.length} meanings.`;
		// Not settled means only that we couldn't tell, never that any sense would fit.
		const overall = "This is its overall meaning.";
		if (few && !listed) return `${overall} Its senses are ${joined("and")}.`;
		return isOpen(look)
			? `${overall} We can’t tell yet which of its ${senses.length} senses is meant here.`
			: `${overall} It has ${senses.length} senses.`;
	}

	/** The meaning to lead with, and which sense it is, if it is one. */
	function leading(look: Look): Said & { sense: number } {
		const { entry, note, sense } = look;
		const senses = entry.s ?? [];
		if (look.gloss) return { ...saidByGloss(look.gloss), sense };
		if (note) return { ...said(note), sense: -1 };
		// A written word with one sense is better told by its summary.
		if (senses[sense] && (senses.length > 1 || entry.from))
			return { ...saidBySense(senses[sense]), sense };
		if (entry.from && senses[0]) return { ...saidBySense(senses[0]), sense: 0 };
		return { ...said(entry.one ?? entry.sum ?? ""), sense: -1 };
	}

	/** What an English word's view adds to its gloss, each on a quiet line. */
	function beside({ entry, gloss, sense, about }: Look): string {
		const senses = otherSenses(entry, gloss!, sense);
		const names = senses.slice(0, BESIDE).map((name) => `<b>${esc(capital(name))}</b>`);
		const more = senses.length - names.length;
		const related = (entry.r ?? []).slice(0, BESIDE);
		const rows = [
			names.length ? `<p>Other senses: ${names.join("; ")}${more > 0 ? `; and ${more} more` : ""}</p>` : "",
			related.length ? `<div><p>Related words</p>${related.map(relatedRow).join("")}</div>` : "",
			about ? `<p>Read about <a href="/on/${esc(about[0])}">${esc(about[1])}</a></p>` : "",
		];
		return rows.some(Boolean) ? `<div class="pd-beside">${rows.join("")}</div>` : "";
	}

	/** What a tap opens: the meaning, what form this is, and the way to the rest. */
	function short(look: Look, back: string | null): string {
		const { entry, note } = look;
		const head = `<b lang="pi">${esc(look.head)}</b>`;
		const nested = back == null ? "" : " is-nested";
		const lead = leading(look);

		if (entry.one) {
			// Nothing waits behind a little word, so all of it is here.
			const all = { ...lead, gist: [lead.gist, lead.rest].filter(Boolean).join(" ") };
			return `<div class="pd pd-short${nested}"><div>
				${titleRow(back, head)}
				${meaning(all)}
				${note || look.gloss ? `<p class="pd-form">In general: ${esc(entry.one)}</p>` : ""}
				${look.form === formKey(look.id) ? "" : formLine(look)}
			</div>
			${lastRow(`<span class="pd-count">Early entry, ${count(entry.n, "use")}</span>`, flag("report", ASK_REPORT))}</div>`;
		}

		const unsure = doubt(look);
		return `<div class="pd pd-short${nested}"><div>
			${titleRow(back, head)}
			<div>${meaning(lead)}
			${unsure ? `<p class="pd-form">${unsure}</p>` : ""}
			${formLine(look)}</div>
			${look.gloss ? beside(look) : ""}
		</div>
		${entryRow(entry, false)}</div>`;
	}

	/**
	 * The whole entry: the meaning here, then the word in general, its other
	 * senses, and beside them what's near it. Grammar comes last.
	 */
	function full(look: Look, back: string | null): string {
		const { entry, p, i, note, id } = look;
		const senses = entry.s ?? [];
		const lead = leading(look);
		const settled = !!note || !!look.gloss || isKnown(look);
		const at = lead.sense >= 0 ? senses[lead.sense] : undefined;
		const also = (words: string[] = []) =>
			words.length
				? `<p class="pd-also">Also glossed as ${words.map((x) => `“${esc(x)}”`).join(" and ")}</p>`
				: "";
		const row = ([name, gloss, place, others]: Sense) => {
			const { lead, gist } = saidBySense([name, gloss]);
			return `<div class="pd-sense">${lead ? `<h4>${esc(capital(lead))}</h4>` : ""}${gist ? `<p>${esc(capital(gist))}</p>` : ""}${also(others)}${place ? example(place) : ""}</div>`;
		};
		// The reader's own line first, then the entry's example of the same sense.
		const own = p >= 0 ? (look.elsewhere ? example([p, i]) : quote(inThisLine(p), [p, i])) : "";
		const shown = at?.[2];
		const top = `<section class="pd-top">
			${settled ? `<p class="pd-label">${settledBy(look)}</p>` : ""}
			${meaning(lead)}
			${lead.rest ? `<p class="pd-rest">${esc(lead.rest)}</p>` : ""}
			${settled ? "" : ((unsure) => (unsure ? `<p class="pd-form">${unsure}</p>` : ""))(doubt(look, true))}
			${also(at?.[3])}
			${own}${shown && !(shown[0] === p && shown[1] === i) ? example(shown) : ""}
		</section>`;
		// An only sense that says what the summary has just said keeps its example.
		const bare = (text: string) => text.replace(/\.$/, "").toLowerCase();
		const twice = ([name, gloss]: Sense) =>
			lead.sense < 0 &&
			!note &&
			senses.length === 1 &&
			bare(name) === bare(lead.lead) &&
			bare(gloss) === bare(lead.gist);
		const others = senses
			.filter((_, k) => k !== lead.sense)
			.map((x): Sense => (twice(x) ? ["", "", x[2], x[3]] : x));
		// What a discourse says of the word is not one more sense of it.
		const context = (entry.m ?? []).map(([title, place]): Sense => [title, "", place]);
		const does = entries.grammarOf(look);
		const name = entries.nameOf(look);
		const about: [string, string][] = [
			["Kind", esc(entry.kind)],
			["Parts", esc(entry.parts ?? "")],
			[
				"This form",
				does
					? `<b lang="pi">${esc(look.head.toLowerCase())}</b>, ${does[0] === "=" ? esc(does[1].toLowerCase() + does.slice(2)) : esc(does)}`
					: look.form === formKey(id)
						? ""
						: `<b lang="pi">${esc(look.head.toLowerCase())}</b>`,
			],
			["In grammar books", esc(name)],
			entry.from
				? ["Glossed in", count(entry.d, "discourse")]
				: ["Used", `${count(entry.n, "time")} in ${count(entry.d, "discourse")}`],
		];
		return `<div class="pd pd-full${entry.from ? " is-gathered" : ""}">
			${titleRow(back, `<h2 class="pd-headword" tabindex="-1" lang="pi">${esc(id)}</h2>`, tagOf(entry))}
			<article class="pd-entry">
				<div class="pd-columns">
					<div class="pd-main">
						${top}
						${settled && entry.sum && !entry.from ? `<section><h3>In general</h3><p>${esc(entry.sum)}</p></section>` : ""}
						${others.length ? `<section><h3>${lead.sense >= 0 ? "Other senses" : senses.length > 1 ? "Senses" : "In the discourses"}</h3>${others.map(row).join("")}</section>` : ""}
						${context.length ? `<section><h3>In context</h3>${context.map(row).join("")}</section>` : ""}
					</div>
					<div class="pd-side">
						${entry.r?.length ? `<section><h3>Related words</h3>${entry.r.map(relatedRow).join("")}</section>` : ""}
						${entry.k?.length ? `<section class="pd-key"><h3>${entry.from ? "Glossed in" : "Key discourses"}</h3>${entry.k.map(([ref, title, why]) => `<a href="/${esc(ref.toLowerCase().replace(/\s/g, "").replace(/–/g, "-"))}">${esc(ref)} ${esc(title)}${why ? `<span>${esc(why)}</span>` : ""}</a>`).join("")}</section>` : ""}
						<section><h3>About this word</h3><dl class="pd-facts">${about
							.filter(([, value]) => value)
							.map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`)
							.join("")}</dl>${look.about ? `<a class="pd-related" href="/on/${esc(look.about[0])}">Read about ${esc(look.about[1])}</a>` : ""}${entry.page ? `<a class="pd-related" href="${esc(entry.page)}">Its own page${entry.d > (entry.k?.length ?? 0) ? `, with all ${entry.d} discourses` : ""}</a>` : "<div data-pd-encyclopedia></div>"}<button type="button" class="pd-related" data-pd="dictionaries">What DPD and PED say</button></section>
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
				items: (entry.s ?? []).map(([title, gloss, at], k, all) => {
					const part = shown(title, gloss, at);
					return k === look.sense && all.length > 1
						? { ...part, name: `${part.name} (${hereLabel(look).toLowerCase()})` }
						: part;
				}),
			},
			{
				title: "In context",
				items: (entry.m ?? []).map(([title, at]) => shown(title, "", at)),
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
	return `<div class="pd pd-short${back == null ? "" : " is-nested"}"><div>
		${titleRow(back, `<b lang="pi">${esc(word)}</b>`)}
		<p class="pd-lead">No meaning found for this form</p>
		<p class="pd-form">It may be two or more words run together.</p>
		<p class="pd-actions"><button type="button" class="pd-big" data-pd="ask">Ask for this word</button></p>
	</div></div>`;
}

/** A gloss on its own, until its word's entry arrives or where it has none. */
export function glossAlone(head: string, gloss: Gloss, more: boolean): string {
	return `<div class="pd pd-short"><div>
		${titleRow(null, gloss.name ? `<b lang="pi">${esc(head)}</b>` : `<b>${esc(head)}</b>`)}
		<div>${meaning(saidByGloss(gloss))}</div>
	</div>
	${more ? lastRow("", "") : ""}</div>`;
}

/** The last row under DPD's and PED's meanings, for a word we haven't written. */
export function askLine(): string {
	return lastRow(
		`<span class="pd-count">Not in Padadīpa yet</span>`,
		flag("ask", ASK_WORD),
	);
}

/**
 * The drawer's two forms as pages of their own: /padadipa/report, for an error
 * in an entry, and /padadipa/ask, for a word that is missing. The GoldenDict
 * and Kobo copies send readers here, so each page is one small document that
 * needs no scripts, no fonts and no color, and works in an old browser. /pd is
 * a short way in to both.
 *
 * A sent form is filed by /api/report-issue, with every check that has.
 */
import { createEntries, formKey, type Look, type PadadipaData } from "./entries";
import {
	NOTE_KIND,
	NOTE_LICENSE,
	NOTE_LICENSE_URL,
	REPORT_ABOUT,
	parsePadadipaNote,
} from "./note";
import { REPORT_ISSUE_REPO } from "../reportIssue";
import { createSearch } from "./search";
import { createViews, esc } from "./views";
import type { WordIndex, WordRow } from "./wordFiles";

export type PlainKind = "report" | "ask";

/** Files a note as the drawer does, and answers with the API's own JSON. */
export type FileNote = (request: Request) => Response | Promise<Response>;

/** What the reader typed, kept when a page comes back with a question. */
type Typed = {
	word: string;
	copy: string;
	fields: Record<string, string>;
	ticked: string[];
	agreed: boolean;
};

const ASK_FIELDS = ["where", "meaning", "example", "related"] as const;
const PATH = { report: "/padadipa/report", ask: "/padadipa/ask" } as const;

const unaccented = (word: string) =>
	formKey(word.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));

function shelf(data: PadadipaData, index?: WordIndex) {
	const entries = createEntries(data);
	const search = createSearch(entries);
	const views = createViews(entries);
	/** The words with a file of their own: this page shows their one line. */
	const more = new Map<string, WordRow>();
	for (const key of [formKey, unaccented])
		for (const row of index?.words ?? [])
			for (const form of [row[1], ...row.slice(4)])
				if (!more.has(key(String(form)))) more.set(key(String(form)), row);
	const lineOf = (word: string): Look | null => {
		const row = more.get(formKey(word)) ?? more.get(unaccented(word));
		return row
			? {
					id: row[1],
					head: word,
					form: formKey(word),
					entry: { kind: "", n: 0, d: 0, one: row[2], at: [] },
					p: -1,
					i: -1,
					sense: -1,
				}
			: null;
	};
	return {
		views,
		/** The entry a typed word means, and what else it could be. */
		look(word: string): { look: Look | null; close: string[] } {
			const own = word ? entries.find(word) : null;
			if (own) return { look: own, close: [] };
			const line = word ? lineOf(word) : null;
			if (line && formKey(word) === formKey(line.id)) return { look: line, close: [] };
			const { hits, exact } = search(word);
			if (exact) return { look: entries.lookId(hits[0].id), close: [] };
			return { look: line, close: line ? [] : hits.slice(0, 4).map((hit) => hit.id) };
		},
	};
}
type Shelf = ReturnType<typeof shelf>;
const shelves = new WeakMap<PadadipaData, Shelf>();
function shelfOf(data: PadadipaData, index?: WordIndex): Shelf {
	if (!shelves.has(data)) shelves.set(data, shelf(data, index));
	return shelves.get(data)!;
}

const STYLE = `
body{margin:0 auto;max-width:34em;padding:1em;background:#fff;color:#000;font-family:Spectral,Georgia,"Times New Roman",serif;font-size:1.1em;line-height:1.5}
h1{font-size:1.5em;line-height:1.25;margin:.4em 0}
h2,legend{font-size:1em;font-weight:bold;margin:1em 0 .3em;padding:0}
p{margin:.6em 0}
a{color:#000}
fieldset{border:0;margin:1em 0;padding:0}
label{display:block;margin:1em 0}
label.pick{margin:0;padding:.35em 0 .35em 1.9em;text-indent:-1.9em}
label.pick input{font-size:1em;width:1.2em;height:1.2em;margin:0 .7em 0 0;vertical-align:middle}
label.pick small{display:block;text-indent:0}
input[type=text],textarea{display:block;box-sizing:border-box;width:100%;margin:.3em 0 0;padding:.5em;border:1px solid #000;border-radius:0;background:#fff;color:#000;font:inherit}
button{padding:.6em 1.2em;border:2px solid #000;border-radius:0;background:#000;color:#fff;font:inherit;font-weight:bold}
summary{margin:1em 0;font-weight:bold;cursor:pointer}
small{font-size:.9em}
.said{border:2px solid #000;padding:.6em .8em}
.trap{position:absolute;left:-9999px}
.foot{margin-top:2em;border-top:1px solid #000;padding-top:.6em}
@media (prefers-color-scheme:dark) and (color){body{background:#1b1917;color:#eee6d8}a{color:#eee6d8}input[type=text],textarea{background:#1b1917;color:#eee6d8;border-color:#eee6d8}button{background:#eee6d8;color:#1b1917;border-color:#eee6d8}.said,.foot{border-color:#eee6d8}}
`;

function page(title: string, body: string, status = 200): Response {
	return new Response(
		`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} | Padadīpa</title>
<style>${STYLE}</style>
</head>
<body>
${body}
<p class="foot"><a href="/padadipa">Padadīpa</a>, a lamp on the Buddha’s words</p>
</body>
</html>`,
		{
			status,
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "no-store",
			},
		},
	);
}

const address = (kind: PlainKind, word: string, copy: string) => {
	const pairs = [word && `word=${encodeURIComponent(word)}`, copy && `from=${encodeURIComponent(copy)}`];
	const said = pairs.filter(Boolean).join("&");
	return PATH[kind] + (said ? `?${said}` : "");
};
const query = (kind: PlainKind, word: string, copy: string) =>
	esc(address(kind, word, copy));

const complaint = (html: string) =>
	html ? `<p class="said" role="alert">${html}</p>` : "";

function field(
	typed: Typed,
	name: string,
	label: string,
	{ rows = 0, max = 300, hint = "" } = {},
): string {
	const value = esc(name === "word" ? typed.word : (typed.fields[name] ?? ""));
	return `<label>${label}${hint ? `<br><small>${hint}</small>` : ""}${
		rows
			? `<textarea name="${name}" rows="${rows}" maxlength="${max}">${value}</textarea>`
			: `<input type="text" name="${name}" maxlength="${max}" value="${value}"${name === "word" ? ` autocapitalize="off" autocorrect="off" spellcheck="false"` : ""}>`
	}</label>`;
}

/** Without scripts the agreement can't come and go, so it says when it counts. */
const ending = (typed: Typed, button: string) => `
<h2>Only if you wrote something in your own words</h2>
<label class="pick"><input type="checkbox" name="agreed" value="yes"${typed.agreed ? " checked" : ""}>I wrote this myself, and I agree to publish it under <a href="${NOTE_LICENSE_URL}" target="_blank" rel="noopener license">${NOTE_LICENSE}</a>.</label>
${field(typed, "name", "Your name (optional)", { max: 80, hint: "We may use it to credit you." })}
<div class="trap" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
<input type="hidden" name="from" value="${esc(typed.copy)}">
<p>Your note will be public on GitHub, so please leave out anything private. You don’t need an account.</p>
<p><button type="submit">${button}</button></p>`;

/** Asked for before anything else, so the entry can be shown to tick from. */
function whichWord(typed: Typed): Response {
	return page(
		"Spot an error",
		`<h1>Spot an error</h1>
<form method="get" action="${PATH.report}">
${field(typed, "word", "Which word is it about?", { max: 80, hint: "Accents aren’t needed." })}
${typed.copy ? `<input type="hidden" name="from" value="${esc(typed.copy)}">` : ""}
<p><button type="submit">Continue</button></p>
</form>
<p>Is a word missing? <a href="${query("ask", "", typed.copy)}">Ask for it</a>.</p>`,
	);
}

/**
 * /pd, the one address a Kobo copy prints, for readers who type it by hand.
 * The word is typed once, and the button says which form it goes to.
 */
export function shortAddress(request: Request): Response {
	const { searchParams } = new URL(request.url);
	const { word, copy } = read(searchParams);
	const to = searchParams.get("to");
	if (to === "report" || to === "ask") {
		return new Response(null, {
			status: 303,
			headers: { Location: address(to, word, copy), "Cache-Control": "no-store" },
		});
	}
	const typed = { word, copy, fields: {}, ticked: [], agreed: false };
	return page(
		"Spot an error, or ask for a word",
		`<h1>Spot an error, or ask for a word</h1>
<form method="get" action="/pd">
${field(typed, "word", "The word", { max: 80, hint: "Accents aren’t needed." })}
${copy ? `<input type="hidden" name="from" value="${esc(copy)}">` : ""}
<p><button type="submit" name="to" value="report">Spot an error</button></p>
<p>For a word whose entry has something wrong or missing.</p>
<p><button type="submit" name="to" value="ask">Ask for this word</button></p>
<p>For a word that has no entry yet.</p>
</form>`,
	);
}

function reportPage(
	books: Shelf,
	typed: Typed,
	error = "",
	status = 200,
): Response {
	const { look, close } = books.look(typed.word);
	const word = look && look.p < 0 ? look.id : typed.word;
	const about = typed.fields.about || REPORT_ABOUT[0][0];
	const pick = (type: string, name: string, value: string, on: boolean) =>
		`<input type="${type}" name="${name}" value="${esc(value)}"${on ? " checked" : ""}>`;
	const parts = look ? books.views.parts(look) : [];
	const intro = look
		? `<p>${esc(look.entry.one || look.entry.sum || "")}</p>`
		: `<p>There’s no entry for this word on the site yet. You can still send your note, or <a href="${query("ask", typed.word, typed.copy)}">ask for the word</a>.</p>${
				close.length
					? `<p>Did you mean ${close.map((id) => `<a href="${query("report", id, typed.copy)}" lang="pi">${esc(id)}</a>`).join(", ")}?</p>`
					: ""
			}`;
	return page(
		`Improve ${word}`,
		`<h1>Improve <span lang="pi">${esc(word)}</span></h1>
${intro}
${complaint(error)}
<form method="post" action="${PATH.report}" accept-charset="utf-8">
<input type="hidden" name="word" value="${esc(word)}">
${
	parts.length
		? `<details${typed.ticked.length ? " open" : ""}><summary>Show more of this entry</summary>
<p>Tick anything your note is about.</p>
${parts
	.map(
		(part) =>
			`<h2>${esc(part.title)}</h2>\n${part.items
				.map(
					(item) =>
						`<label class="pick">${pick("checkbox", "ticked", item.tag, typed.ticked.includes(item.tag))}${esc(item.name)}${item.quote ? `<small>${esc(item.quote)}</small>` : ""}</label>`,
				)
				.join("\n")}`,
	)
	.join("\n")}</details>`
		: ""
}
<fieldset><legend>What should change?</legend>
${REPORT_ABOUT.map(([key, name]) => `<label class="pick">${pick("radio", "about", key, key === about)}${name}</label>`).join("\n")}
</fieldset>
${field(typed, "text", "What would be right?", { rows: 4, max: 2000, hint: parts.length ? "A few words are enough. You can leave this empty if you ticked something above." : "A few words are enough." })}
${ending(typed, "Send report")}
</form>
<p><a href="${query("report", "", typed.copy)}">Choose another word</a></p>`,
		status,
	);
}

function askPage(
	books: Shelf,
	typed: Typed,
	error = "",
	status = 200,
): Response {
	const { look } = typed.word ? books.look(typed.word) : { look: null };
	const open = ["meaning", "example", "related"].some((x) => typed.fields[x]);
	return page(
		"Ask for a word",
		`<h1>Ask for a word</h1>
<p>For a word that has no entry yet. Only the word is needed.</p>
${look ? `<p>There is an entry for <b lang="pi">${esc(look.id)}</b>: ${esc(look.entry.one || look.entry.sum || "")} <a href="${query("report", look.id, typed.copy)}">Spot an error in it?</a></p>` : ""}
${complaint(error)}
<form method="post" action="${PATH.ask}" accept-charset="utf-8">
${field(typed, "word", "The word", { max: 80, hint: "As you saw it, accents or not." })}
${field(typed, "where", "Where did you meet it? (optional)", { hint: "A discourse, or a few words around it." })}
<details${open ? " open" : ""}><summary>Suggest its entry (optional)</summary>
<p>Fill in any of these. What you know is enough.</p>
${field(typed, "meaning", "What does it mean?", { rows: 3, max: 2000 })}
${field(typed, "example", "A passage that shows it", { hint: "Such as MN 22." })}
${field(typed, "related", "Related words", { hint: "Separate them with commas." })}
</details>
${ending(typed, "Send request")}
</form>
<p>Is something wrong in an entry? <a href="${query("report", "", typed.copy)}">Spot an error</a>.</p>`,
		status,
	);
}

function thanks(kind: PlainKind, issue: string): Response {
	const link = `https://github.com/${REPORT_ISSUE_REPO}/issues/${issue}`;
	return page(
		"Thank you",
		`<h1>Thank you. Your note is with us.</h1>
${issue ? `<p>You can follow it on GitHub. Keep this link if you’d like to see what comes of it:<br><a href="${link}">${link.replace("https://", "")}</a></p>` : ""}
<p><a href="${PATH[kind]}">${kind === "report" ? "Report something else" : "Ask for another word"}</a></p>`,
	);
}

function read(form: URLSearchParams | FormData): Typed {
	const one = (name: string, max: number) => {
		const value = form.get(name);
		return typeof value === "string" ? value.trim().slice(0, max) : "";
	};
	return {
		word: one("word", 80),
		copy: one("from", 60),
		fields: Object.fromEntries(
			["about", "text", ...ASK_FIELDS, "name"].map((x) => [x, one(x, 2000)]),
		),
		ticked: form
			.getAll("ticked")
			.filter((x): x is string => typeof x === "string"),
		agreed: form.get("agreed") === "yes",
	};
}

/** Answers a GET or a POST of either page. */
export async function plainForm(
	kind: PlainKind,
	request: Request,
	data: PadadipaData,
	file: FileNote,
	index?: WordIndex,
): Promise<Response> {
	const books = shelfOf(data, index);
	const url = new URL(request.url);
	const again = kind === "report" ? reportPage : askPage;

	if (request.method !== "POST") {
		const sent = url.searchParams.get("sent");
		if (sent !== null) return thanks(kind, /^\d{1,9}$/.test(sent) ? sent : "");
		// Only the word and the copy come from an address, never a filled form.
		const { word, copy } = read(url.searchParams);
		const typed = { word, copy, fields: {}, ticked: [], agreed: false };
		if (kind === "report" && !word) return whichWord(typed);
		return again(books, typed);
	}

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return page(
			"Nothing was sent",
			`<h1>Nothing was sent</h1><p>Your note didn’t arrive whole. Please go back and try again.</p>`,
			400,
		);
	}
	const typed = read(form);
	if (kind === "report" && !typed.word) return whichWord(typed);

	const shown = kind === "report" ? books.look(typed.word).look?.entry : null;
	const note = {
		type: kind === "report" ? "report" : "word",
		word: typed.word,
		...typed.fields,
		copy: typed.copy,
		shown: shown?.one || shown?.sum || "",
		ticked: typed.ticked,
		agreed: typed.agreed,
	};
	const checked = parsePadadipaNote(note);
	if (!checked.ok) return again(books, typed, esc(checked.error), 400);

	const headers = new Headers({ "Content-Type": "application/json" });
	for (const name of ["host", "x-forwarded-for", "x-real-ip"]) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	const answer = await file(
		new Request(new URL("/api/report-issue", url), {
			method: "POST",
			headers,
			body: JSON.stringify({
				kind: NOTE_KIND,
				note,
				pageUrl: url.origin + url.pathname,
				website: form.get("website") ?? "",
			}),
		}),
	);
	const result = (await answer.json()) as {
		success?: boolean;
		error?: string;
		issueNumber?: number;
	};
	if (!answer.ok || !result.success) {
		return again(
			books,
			typed,
			`<b>Nothing was sent.</b> ${esc(result.error || "Please try again later.")} What you wrote is still here.`,
			answer.ok ? 503 : answer.status,
		);
	}
	// A page of its own, so loading it again doesn't send the note twice.
	return new Response(null, {
		status: 303,
		headers: {
			Location: `${PATH[kind]}?sent=${result.issueNumber ?? ""}`,
			"Cache-Control": "no-store",
		},
	});
}

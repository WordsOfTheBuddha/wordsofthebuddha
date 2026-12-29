import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { PadadipaData } from "./entries";
import {
	plainForm,
	shortAddress,
	type FileNote,
	type PlainKind,
} from "./plainForms";

const data = JSON.parse(
	readFileSync(
		new URL("../../data/padadipa/pilot.json", import.meta.url),
		"utf8",
	),
) as PadadipaData;
const SITE = "https://www.wordsofthebuddha.org";

const never: FileNote = () => assert.fail("nothing should be filed");

async function get(kind: PlainKind, query = "") {
	const res = await plainForm(
		kind,
		new Request(`${SITE}/padadipa/${kind}${query}`),
		data,
		never,
	);
	return { status: res.status, html: await res.text() };
}

async function post(
	kind: PlainKind,
	fields: [string, string][],
	file: FileNote = never,
) {
	const res = await plainForm(
		kind,
		new Request(`${SITE}/padadipa/${kind}`, {
			method: "POST",
			headers: {
				host: "www.wordsofthebuddha.org",
				"x-forwarded-for": "203.0.113.7",
			},
			body: new URLSearchParams(fields),
		}),
		data,
		file,
	);
	return {
		status: res.status,
		location: res.headers.get("location"),
		html: await res.text(),
	};
}

describe("the plain pages", () => {
	it("know the words that have a file of their own", async () => {
		const own = structuredClone(data);
		const ask = async (word: string) =>
			(
				await plainForm(
					"report",
					new Request(`${SITE}/padadipa/report?word=${encodeURIComponent(word)}`),
					own,
					never,
					{ version: 1, words: [["saraga", "sarāga", "passion", 0, "sarāgaṁ"]] },
				)
			).text();
		for (const word of ["sarāga", "saraga", "sarāgaṁ"]) {
			const html = await ask(word);
			assert.match(html, /Improve <span lang="pi">sarāga</);
			assert.match(html, /<p>passion<\/p>/);
			assert.doesNotMatch(html, /no entry for this word/);
		}
		assert.match(await ask("qqq"), /no entry for this word/);
	});
	it("answer the links the offline copies carry", async () => {
		for (const [id, entry] of Object.entries(data.words)) {
			if (entry.dpd) continue;
			const { status, html } = await get(
				"report",
				`?word=${encodeURIComponent(id)}&from=test%202026-12-29`,
			);
			assert.equal(status, 200);
			assert.ok(html.includes(`<h1>Improve <span lang="pi">${id}</span>`), id);
			assert.ok(html.includes(`name="from" value="test 2026-12-29"`));
		}
	});

	it("need no scripts and nothing else to load", async () => {
		for (const { html } of [
			await get("report"),
			await get("report", "?word=dhamma"),
			await get("ask"),
		]) {
			assert.doesNotMatch(html, /<script|<link|<img|\son\w+=|url\(/);
		}
	});

	it("ask for the word first when the address has none", async () => {
		const { html } = await get("report");
		assert.match(html, /<form method="get" action="\/padadipa\/report">/);
		assert.match(html, /name="word"/);
		assert.match((await get("ask")).html, /name="word"[^>]* value=""/);
	});

	it("find a word typed without accents, or offer what's close", async () => {
		assert.match(
			(await get("report", "?word=sankhara")).html,
			/Improve <span lang="pi">saṅkhāra</,
		);
		const none = await get("report", "?word=zzz");
		assert.match(none.html, /no entry for this word/);
		assert.match(none.html, /href="\/padadipa\/ask\?word=zzz"/);
	});

	it("have one short address that leads to both", async () => {
		const pd = (query = "") =>
			shortAddress(new Request(`${SITE}/pd${query}`));
		const html = await pd().text();
		assert.match(html, /name="to" value="report"/);
		assert.match(html, /name="to" value="ask"/);
		assert.doesNotMatch(html, /<script/);
		const to = (query: string) => pd(query).headers.get("location");
		assert.equal(
			to("?word=jh%C4%81na&to=ask"),
			"/padadipa/ask?word=jh%C4%81na",
		);
		assert.equal(
			to("?word=dhamma&from=test+1&to=report"),
			"/padadipa/report?word=dhamma&from=test%201",
		);
		assert.equal(to("?word=&to=report"), "/padadipa/report");
		assert.equal(to("?word=x&to=https://example.com"), null);
	});

	it("write out what an address carries as text", async () => {
		const bad = encodeURIComponent('"><script>alert(1)</script>');
		for (const kind of ["report", "ask"] as const) {
			const { html } = await get(kind, `?word=${bad}&from=${bad}`);
			assert.doesNotMatch(html, /<script/);
		}
		assert.doesNotMatch(
			(await get("ask", `?sent=${bad}`)).html,
			/issues\/|script/,
		);
	});

	it("need the agreement only for the reader's own wording", async () => {
		const own: [string, string][] = [
			["word", "dhamma"],
			["about", "sense"],
			["text", "It also means law."],
		];
		const back = await post("report", own);
		assert.equal(back.status, 400);
		assert.match(back.html, /Please agree to publish/);
		assert.match(back.html, /It also means law\.<\/textarea>/);
		assert.match(back.html, /value="sense" checked/);

		const filed: Request[] = [];
		const file: FileNote = (request) => {
			filed.push(request);
			return Response.json({ success: true, issueNumber: 42 });
		};
		const ticks = await post(
			"report",
			[
				["word", "dhamma"],
				["ticked", "The short meaning"],
				["ticked", "Related word: vinaya"],
				["from", "test 2026-12-29"],
			],
			file,
		);
		assert.equal(ticks.status, 303);
		assert.equal(ticks.location, "/padadipa/report?sent=42");
		await post("report", [...own, ["agreed", "yes"]], file);

		const [first, second] = await Promise.all(filed.map((r) => r.json()));
		assert.equal(first.kind, "padadipa");
		assert.equal(first.pageUrl, `${SITE}/padadipa/report`);
		assert.equal(first.note.copy, "test 2026-12-29");
		assert.deepEqual(first.note.ticked, [
			"The short meaning",
			"Related word: vinaya",
		]);
		assert.equal(first.note.agreed, false);
		assert.equal(second.note.agreed, true);
	});

	it("hand the API what its checks read", async () => {
		await post(
			"ask",
			[
				["word", "jhāna"],
				["website", "spam"],
			],
			async (request) => {
				assert.equal(request.headers.get("x-forwarded-for"), "203.0.113.7");
				assert.equal(request.headers.get("host"), "www.wordsofthebuddha.org");
				assert.equal((await request.json()).website, "spam");
				return Response.json({ success: true });
			},
		);
	});

	it("say so when nothing was sent, and keep what was typed", async () => {
		const res = await post(
			"ask",
			[
				["word", "jhāna"],
				["where", "MN 119"],
			],
			() =>
				Response.json(
					{ success: false, error: "Reporting is not available just now." },
					{ status: 503 },
				),
		);
		assert.equal(res.status, 503);
		assert.match(res.html, /Nothing was sent\./);
		assert.match(res.html, /value="jhāna"/);
		assert.match(res.html, /value="MN 119"/);
	});
});

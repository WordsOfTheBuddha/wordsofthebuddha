import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { JSDOM } from "jsdom";
import { parseChantingVerses } from "./chantingVerses";
import { createCombinedMarkdown } from "./contentParser";
import { parseMarkdown } from "./mdParser";

test("the guide renders one heading per chant and aligned Pāli–English rows", async () => {
	const source = readFileSync(
		new URL("../../docs/chanting-verses.md", import.meta.url),
		"utf8",
	);
	const pairs = parseChantingVerses(source);
	const markdown = createCombinedMarkdown(pairs, true, "interleaved");
	assert.ok(typeof markdown === "string");
	const { document } = new JSDOM(await parseMarkdown(markdown)).window;

	const headings = Array.from(document.querySelectorAll("h2"));
	assert.equal(headings.length, 17);
	assert.deepEqual(
		headings.slice(0, 3).map((heading) => heading.textContent),
		["Offerings", "1. The Buddha’s knowledges", "2. Bodhi Vandanā"],
	);
	assert.deepEqual(
		headings.slice(-4).map(({ id }) => id),
		[
			"13-merit-sharing-and-well-wishing",
			"14-ti-lakkhana",
			"15-dasa-dhamma-sutta",
			"16-patti-dana",
		],
	);
	assert.equal(new Set(headings.map(({ id }) => id)).size, headings.length);

	const paliRows = Array.from(document.querySelectorAll("p.pali-paragraph"));
	assert.ok(paliRows.length > 250);
	const recoveredLine = paliRows.find((row) => row.textContent?.includes("asaññi saññino"));
	assert.ok(recoveredLine);
	assert.match(
		recoveredLine.nextElementSibling?.textContent?.trim() ?? "",
		/without or with perception, be freed from suffering and reach peace\.$/,
	);
	const pattiDanaRows: string[] = [];
	for (
		let row = headings.at(-1)?.nextElementSibling;
		row;
		row = row.nextElementSibling
	) {
		if (row.classList.contains("pali-paragraph")) {
			pattiDanaRows.push(row.textContent ?? "");
		}
	}
	assert.match(pattiDanaRows[0], /Idaṁ vo ñātīnaṁ hotu/);
	assert.deepEqual(
		pattiDanaRows.filter((row) => row.includes("sabba-sampatti-siddhiyā"))
			.map((row) => row.match(/Sabbe (devā|bhūtā|sattā)/)?.[1]),
		["devā", "bhūtā", "sattā"],
	);
	assert.deepEqual(
		pattiDanaRows.filter((row) => row.includes("ciraṁ rakkhantu"))
			.map((row) => row.split("ciraṁ rakkhantu ")[1]),
		["sāsanaṁ.", "desanaṁ.", "maṁ paraṁ."],
	);
	assert.match(pattiDanaRows.at(-1) ?? "", /ciraṁ rakkhantu maṁ paraṁ\.$/);
	assert.equal(document.querySelectorAll("p.english-paragraph").length, paliRows.length);
	for (const row of paliRows) {
		const english = row.nextElementSibling;
		assert.ok(english?.classList.contains("english-paragraph"));
		assert.equal(english?.getAttribute("data-pair-id"), row.getAttribute("data-pair-id"));
	}
});

test("a missing or extra translation line fails instead of shifting pairs", () => {
	for (const body of ["Pāli only", "Pāli\nEnglish\nAnother line"]) {
		assert.throws(
			() => parseChantingVerses(`## Test\r\n\r\n${body}`),
			/Expected a Pāli–English pair in chanting section "Test"/,
		);
	}
});

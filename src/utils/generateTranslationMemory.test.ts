import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { extractPaliParagraphsForTm } from "./contentParser";
import { extractEntriesForFile } from "./generateTranslationMemory";

it("pairs the DN 18 ¶61 phrase with the English for DN 1 ¶102–104", async () => {
	const phrase =
		"‘idaṁ kusalan’ti yathābhūtaṁ nappajānāti, ‘idaṁ akusalan’ti yathābhūtaṁ nappajānāti";
	const dn18 = await extractEntriesForFile(
		fileURLToPath(new URL("../content/en/dn/dn18.mdx", import.meta.url)),
	);
	const source = dn18?.entries.find((entry) => entry.source.paragraphNum === 61);
	assert.ok(source?.paliOriginal.includes(phrase));

	const dn1 = await extractEntriesForFile(
		fileURLToPath(new URL("../content/en/dn/dn1.mdx", import.meta.url)),
	);
	assert.ok(dn1);
	const matches = dn1.entries.filter((entry) =>
		entry.paliOriginal.replace(/\s+/g, " ").includes(phrase),
	);
	assert.deepEqual(
		matches.map((entry) => entry.source.paragraphNum),
		[102, 103, 104],
	);

	const paliFile = await readFile(
		new URL("../content/pli/dn/dn1.md", import.meta.url),
		"utf-8",
	);
	const discourseParagraphs = extractPaliParagraphsForTm(matter(paliFile).content);
	const expectedGrounds = ["first", "second", "third"];
	for (const [i, match] of matches.entries()) {
		assert.ok(match.englishOriginal.includes("‘This is wholesome,’"));
		assert.ok(
			match.englishOriginal.includes(`This is the ${expectedGrounds[i]} ground`),
		);
		assert.deepEqual(discourseParagraphs[match.source.paragraphNum - 1], {
			num: match.source.paragraphNum,
			text: match.paliOriginal.replace(/\s+/g, " "),
		});
	}
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	englishParagraphNumbers,
	paliAlignedParagraphNumbers,
} from "./discourseParagraphIndex";

const FIXTURE = `import img from "./x"

# Heading

First paragraph.

{/* toc: Name */}

Second paragraph.

<Image src={img} />

Third paragraph.

\`\`\`
code
\`\`\`

Fourth.

---

Trailing rule is ignored.`;

describe("englishParagraphNumbers", () => {
	it("numbers plain paragraphs and skips headings, imports, and chrome", () => {
		const numbers = englishParagraphNumbers(FIXTURE).filter(
			(n): n is number => n != null,
		);
		assert.deepEqual(numbers, [1, 2, 3, 4, 5]);
	});

	it("aligns a Pāli block to the English paragraph shown beside it", () => {
		const pali = `# Heading

Paṭhama.

Dutiya.

Tatiya.

Catuttha.`;
		assert.deepEqual(paliAlignedParagraphNumbers(FIXTURE, pali), [
			null,
			1,
			2,
			3,
			null,
		]);
	});
});

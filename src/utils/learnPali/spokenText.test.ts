import assert from "node:assert/strict";
import { test } from "node:test";
import { SEEDS, recallItems } from "../../data/learnPali";
import { SEEDS as WRITTEN_SEEDS } from "../../data/learnPali/seeds";
import { compareLine, isItemCorrect, judgeLine } from "./normalize";
import { spokenText } from "./spokenText";

const NOT_SELF = "Rūpaṁ, bhikkhave, anattā. Vedanā anattā. Saññā anattā. Saṅkhārā anattā. Viññāṇaṁ anattā.";
const PATH =
	"Ayameva ariyo aṭṭhaṅgiko maggo, seyyathidaṁ— sammādiṭṭhi sammāsaṅkappo sammāvācā sammākammanto sammāājīvo sammāvāyāmo sammāsati sammāsamādhi.";

test("words that sound like the passage are spelt as it has them", () => {
	const plain = "rūpaṁ bhikkhave anattā vedanā anattā saññā anattā saṅkhārā anattā viññāṇaṁ anattā";
	assert.equal(spokenText(NOT_SELF, "Rupam bhikkhave anatta vedana anatta sanya anatta sankhara anatta vinyanam anatta."), plain);
	assert.equal(spokenText(NOT_SELF, "रूपं भिक्खवे अनत्ता"), "rūpaṁ bhikkhave anattā");
	assert.equal(spokenText(PATH, "aya meva ariyo atangiko mago"), "ayameva ariyo aṭṭhaṅgiko maggo");
	assert.equal(spokenText(PATH, "samma ditthi sammasankappo"), "sammādiṭṭhi sammāsaṅkappo");
	assert.equal(spokenText("saṅkhittena pañcupādānakkhandhā dukkhā.", "sankhittena pañca upādāna khandhā dukkhā"), "saṅkhittena pañcupādānakkhandhā dukkhā");
});

test("a word that was not said is not written", () => {
	assert.equal(spokenText(NOT_SELF, "rupam anatta"), "rūpaṁ anattā");
	assert.equal(spokenText(NOT_SELF, ""), "");
	assert.equal(spokenText(NOT_SELF, "..."), "");
});

test("anything else stays as it was heard", () => {
	assert.equal(spokenText(NOT_SELF, "rūpaṁ bhikkhave aniccaṁ"), "rūpaṁ bhikkhave aniccaṁ");
	assert.equal(spokenText("saṅkhittena pañcupādānakkhandhā dukkhā.", "saṅkhittena pañcupādānakkhandhā dukkho"), "saṅkhittena pañcupādānakkhandhā dukkho");
	assert.equal(spokenText(NOT_SELF, "Is this on?"), "is this on");
});

test("beginning again is written once, and what the passage repeats is kept", () => {
	assert.equal(spokenText(PATH, "ayameva ariyo ayameva ariyo ayameva ariyo aṭṭhaṅgiko maggo"), "ayameva ariyo aṭṭhaṅgiko maggo");
	assert.equal(spokenText("dukkhaṁ dukkhaṁ vuccati", "dukkham dukkham vuccati"), "dukkhaṁ dukkhaṁ vuccati");
});

/** As a recogniser without Pāli letters may write it. */
const rough = (text: string) =>
	text.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC").toLowerCase().replace(/([kgcjtdpb])h/g, "$1").replace(/([^aeiou\W])\1/g, "$1");

// Drafts too, so that a grove's passages are tried before it opens. A learner who is asked for one part may say the whole.
test("every line of the course, said well, counts as recalled", () => {
	for (const seed of WRITTEN_SEEDS) {
		for (const item of recallItems(seed)) {
			for (const heard of [item.line, rough(item.line), seed.pali, rough(seed.pali)]) {
				assert.ok(isItemCorrect(item, spokenText(item.passage, heard)), `${item.id}: ${spokenText(item.passage, heard)}`);
			}
		}
	}
});

test("every word left out of a line is still missing in the text", () => {
	for (const seed of SEEDS) {
		for (const item of recallItems(seed)) {
			const words = item.line.split(/\s+/);
			words.forEach((word, at) => {
				const heard = words.filter((_, index) => index !== at).join(" ");
				// Where the same word stands on both sides of a gap, the text can't show it, and a typed answer can't either.
				if (!judgeLine(compareLine(item.line, heard, item.passage)).slips) return;
				const text = spokenText(item.passage, heard);
				// A long line can still count as right, but never without showing the gap.
				assert.ok(!isItemCorrect(item, text) || isItemCorrect(item, heard), `${item.id} without ${word}: ${text}`);
				assert.ok(judgeLine(compareLine(item.line, text, item.passage)).slips, `${item.id} without ${word}`);
				assert.ok(compareLine(item.line, text, item.passage).some(({ status }) => status === "missed" || status === "wrong"), `${item.id} without ${word}`);
			});
		}
	}
});

test("a word left out where a part begins or ends is still missing when the whole passage is said", () => {
	for (const seed of WRITTEN_SEEDS) {
		for (const item of recallItems(seed)) {
			// A passage that is asked for whole has no other part beside it.
			if (item.line === seed.pali) continue;
			const start = seed.pali.indexOf(item.line);
			assert.ok(start >= 0, item.id);
			const words = item.line.split(/\s+/);
			for (const part of [words.slice(1), words.slice(0, -1)]) {
				const heard = `${seed.pali.slice(0, start)} ${part.join(" ")} ${seed.pali.slice(start + item.line.length)}`;
				const text = spokenText(item.passage, heard);
				assert.ok(judgeLine(compareLine(item.line, text, item.passage)).slips, `${item.id}: ${text}`);
				if (words.length <= 10) assert.ok(!isItemCorrect(item, text), `${item.id}: ${text}`);
			}
		}
	}
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { discourseBlocks } from "./encyclopediaPassages";
import {
	discoursesCitedIn,
	entryLabels,
	entryOverrideFromDocument,
	entryPassageCandidates,
	foremostPassage,
	locateSimile,
	namesEntry,
	narrowingSubjects,
	rankStart,
	similePassage,
	teachingPenalty,
} from "./entryPageSelection";
import { rowMatchesFilter } from "./onPageDiscourseFilter";
import { groupRows, plainSummary, splitStart } from "./entryStart";

describe("entryLabels", () => {
	it("drops notes about the word and repeats", () => {
		assert.deepEqual(
			entryLabels("Craving", ["wanting", "lit. thirst", "(comm) from inside", "Craving"]),
			["Craving", "wanting"],
		);
	});
});

describe("namesEntry", () => {
	it("follows a word through its endings", () => {
		assert.equal(namesEntry("With Diligent Effort", "Diligence"), true);
		assert.equal(namesEntry("On being unashamed", "Shamelessness"), false);
		assert.equal(namesEntry("Wrong view", "Right View"), false);
	});
});

describe("rankStart", () => {
	const row = (id: string, extra = {}) => ({ id, title: "Other", ...extra });

	it("puts a discourse named for the subject before a high priority alone", () => {
		const picked = rankStart(
			[row("mn1", { priority: 2.5 }), row("an10.62", { title: "Taṇhā sutta - Craving" })],
			{ title: "Craving", pali: ["taṇha"] },
		);
		assert.deepEqual(picked.map((item) => item.id), ["an10.62", "mn1"]);
	});

	it("takes at most two from one chapter", () => {
		const picked = rankStart(
			["sn45.1", "sn45.2", "sn45.3", "sn45.4", "mn10"].map((id) =>
				row(id, { title: id.startsWith("sn") ? "Craving" : "Other" }),
			),
			{ title: "Craving" },
		);
		assert.deepEqual(picked.map((item) => item.id), ["sn45.1", "sn45.2", "mn10"]);
	});

	it("counts breadth against a discourse listed under everything", () => {
		const picked = rankStart(
			[row("an10.76", { priority: 2, breadth: 40 }), row("iti15", { priority: 1 })],
			{ title: "Craving" },
		);
		assert.equal(picked[0]?.id, "iti15");
	});
});

describe("entryPassageCandidates", () => {
	const blocks = discourseBlocks(
		[
			"Thus have I heard—At one time, craving was spoken of at Sāvatthi.",
			"And what is craving? There are these six classes of craving: craving for forms, craving for sounds. This is called craving.",
			"I will teach you about craving. Listen to this and pay close attention.",
		].join("\n\n"),
		null,
	);

	it("quotes the definition, not the opening or the announcement", () => {
		const found = entryPassageCandidates(
			[{ discourse: { id: "sn12.2", title: "Analysis" }, blocks }],
			"Craving",
			{ labels: ["Craving"] },
		).sort((a, b) => (b.relevance ?? 0) - (a.relevance ?? 0));
		assert.equal(found[0]?.passage.paragraph, 2);
		assert.equal(
			found.some((item) => item.passage.paragraph === 3),
			false,
		);
	});

	it("marks down an answer left out with an ellipsis", () => {
		assert.ok(teachingPenalty("And what is dispassion? ...") >= 260);
		assert.equal(teachingPenalty("Overcome anger with non-anger."), 0);
	});
});

describe("persons", () => {
	it("starts with the discourses a bio cites, once each", () => {
		assert.deepEqual(
			discoursesCitedIn(
				"He asked ([SN 45.2](/sn45.2)) and ([MN 32](/mn32#4)), see [SN 45.2](/sn45.2) and [him](/on/ananda) and [DN 9](/dn9).",
				new Set(["sn45.2", "mn32"]),
			),
			["sn45.2", "mn32"],
		);
	});

	it("finds the line that names the foremost", () => {
		const blocks = discourseBlocks(
			"the foremost among those with great wisdom is Sāriputta.\n\nthe foremost among those with divine eye is Anuruddha.",
			null,
		);
		const passage = foremostPassage(blocks, { labels: ["Anuruddha"] }, { id: "an1.188-197", title: "T" });
		assert.equal(passage?.paragraph, 2);
	});
});

describe("similes", () => {
	const blocks = discourseBlocks(
		"Just as from a heap of flowers one could make many garlands.\n\nThe chariot stood there.\n\nJust as a skilled bath attendant might knead bathing powder in a bronze bowl.",
		null,
	);

	it("finds the paragraph that tells the simile and marks its words", () => {
		const place = locateSimile("bath attendant", blocks);
		assert.equal(place?.block.paragraph, 3);
		const passage = similePassage("bath attendant", place!, { id: "dn2", title: "T" });
		assert.equal(passage?.english.slice(...passage.mark!), "bath attendant");
	});

	it("does not settle for half the name", () => {
		assert.equal(locateSimile("heap of garbage", blocks), null);
	});
});

describe("narrowingSubjects", () => {
	it("offers nothing for a list short enough to read", () => {
		const ids = ["a", "b", "c", "d"];
		assert.deepEqual(
			narrowingSubjects("x", ids, [{ slug: "y", title: "Y", ids: new Set(ids) }]),
			[],
		);
	});

	it("prefers a close subject to one taught everywhere", () => {
		const ids = Array.from({ length: 30 }, (_, i) => `sn1.${i}`);
		const everywhere = new Set([
			...ids.slice(0, 12),
			...Array.from({ length: 300 }, (_, i) => `an1.${i}`),
		]);
		const found = narrowingSubjects("x", ids, [
			{ slug: "wide", title: "Wide", ids: everywhere },
			{ slug: "close", title: "Close", ids: new Set(ids.slice(0, 10)) },
		]);
		assert.deepEqual(found.map((item) => item.slug), ["close", "wide"]);
	});
});

describe("entryOverrideFromDocument", () => {
	it("keeps good rows and drops broken ones", () => {
		assert.deepEqual(
			entryOverrideFromDocument({
				passages: [{ id: "sn12.2", paragraph: 9, mark: "craving" }, { id: "mn1" }],
				start: [{ id: "mn38", note: "Why it arises" }, { note: "no id" }],
			}),
			{
				passages: [{ id: "sn12.2", paragraph: 9, mark: "craving" }],
				start: [{ id: "mn38", note: "Why it arises" }],
			},
		);
		assert.equal(entryOverrideFromDocument({ start: "mn38" }), null);
	});
});

describe("start rows", () => {
	it("never hides just one or two picks behind a button", () => {
		const picks = (n: number) => Array.from({ length: n }, (_, i) => i);
		assert.equal(splitStart(picks(8)).rest.length, 0);
		assert.equal(splitStart(picks(9)).shown.length, 6);
		assert.equal(splitStart(picks(29)).rest.length, 23);
	});

	it("groups the list in canon order and flattens links in summaries", () => {
		const groups = groupRows([
			{ id: "sn2.10", title: "b" },
			{ id: "sn2.9", title: "a" },
			{ id: "dn1", title: "c" },
		]);
		assert.deepEqual(groups.map((g) => [g.id, g.rows.map((r) => r.id)]), [
			["dn", ["dn1"]],
			["sn", ["sn2.9", "sn2.10"]],
		]);
		assert.equal(plainSummary("See [MN 1](/mn1) and _this_."), "See MN 1 and this.");
	});
});

describe("rowMatchesFilter", () => {
	const text = "SN 12.2 Vibhaṅga sutta - Analysis of Dependent Co-Arising";

	it("matches words without accents, and ids with or without the space", () => {
		assert.equal(rowMatchesFilter(text, "sn12.2", "vibhanga"), true);
		assert.equal(rowMatchesFilter(text, "sn12.2", "SN 12"), true);
		assert.equal(rowMatchesFilter(text, "sn12.2", "sn12.2"), true);
	});

	it("does not take SN 1 for SN 12", () => {
		assert.equal(rowMatchesFilter(text, "sn12.2", "sn1"), false);
	});
});

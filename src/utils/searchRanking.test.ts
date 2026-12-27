import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	applyMultiTermBoost,
	calculatePhraseProximityBoost,
	categoryMatchesAllNonStopwordTerms,
	countCategoryNonStopwordTermMatches,
	formatSearchResultsQueryLabel,
	getCategoryCombinedSearchText,
	getNonStopwordTerms,
	rankResultsWithDiversity,
	SCORE,
	slugMatchesQuery,
	sortPtsMatchResults,
	supplementCategoryFuseResults,
	textContainsStrictWord,
	tokenizeQuery,
	wordMatchesStrict,
	stripAnnotations,
	type ScoredResult,
} from "./searchRanking";

const cloudSimiles = [
	{
		slug: "rainless-cloud",
		title: "Rainless Cloud",
		type: "simile" as const,
	},
	{
		slug: "cloud-that-rains-everywhere",
		title: "Cloud That Rains Everywhere",
		type: "simile" as const,
	},
	{
		slug: "cloud-that-rains-in-a-certain-area",
		title: "Cloud That Rains in a Certain Area",
		type: "simile" as const,
	},
];

describe("category multi-term matching", () => {
	it("matches rain and cloud in each cloud simile title regardless of order", () => {
		for (const item of cloudSimiles) {
			assert.ok(
				categoryMatchesAllNonStopwordTerms(item, "rain cloud"),
				item.title,
			);
			assert.ok(
				categoryMatchesAllNonStopwordTerms(item, "cloud rain"),
				item.title,
			);
		}
	});

	it("counts prefix boundary matches (rain in rainless / rains)", () => {
		const text = getCategoryCombinedSearchText(cloudSimiles[0]);
		const rainCloud = countCategoryNonStopwordTermMatches(text, [
			"rain",
			"cloud",
		]);
		assert.equal(rainCloud.count, 2);

		const rainsText = getCategoryCombinedSearchText(cloudSimiles[1]);
		const cloudRain = countCategoryNonStopwordTermMatches(rainsText, [
			"cloud",
			"rain",
		]);
		assert.equal(cloudRain.count, 2);
	});

	it("supplements Fuse results with order-agnostic all-term hits", () => {
		const fuseOnlyRainless = supplementCategoryFuseResults(
			[
				{
					item: cloudSimiles[0],
					score: 0.27,
					refIndex: 0,
				},
			],
			cloudSimiles,
			"rain cloud",
		);
		assert.equal(fuseOnlyRainless.length, 3);
		assert.deepEqual(
			fuseOnlyRainless.map((r) => r.item.slug).sort(),
			cloudSimiles.map((s) => s.slug).sort(),
		);

		const fuseOnlyRaining = supplementCategoryFuseResults(
			[
				{
					item: cloudSimiles[1],
					score: 0.4,
					refIndex: 0,
				},
				{
					item: cloudSimiles[2],
					score: 0.5,
					refIndex: 1,
				},
			],
			cloudSimiles,
			"cloud rain",
		);
		assert.equal(fuseOnlyRaining.length, 3);
		assert.ok(
			fuseOnlyRaining.some((r) => r.item.slug === "rainless-cloud"),
		);
	});
});

describe("slugMatchesQuery numeric ID tokens", () => {
	it("treats MN 10 as exact mn10, not a prefix of mn100", () => {
		assert.equal(slugMatchesQuery("mn10", "MN 10"), "exact");
		assert.equal(slugMatchesQuery("mn10", "mn10"), "exact");
		assert.equal(slugMatchesQuery("mn100", "MN 10"), "none");
		assert.equal(slugMatchesQuery("mn101", "mn10"), "none");
		assert.equal(slugMatchesQuery("mn11", "mn1"), "none");
	});

	it("keeps collection+number prefixes at segment boundaries", () => {
		assert.equal(slugMatchesQuery("an6.1", "AN6"), "prefix");
		assert.equal(slugMatchesQuery("an6.12", "an6.1"), "prefix");
		assert.equal(slugMatchesQuery("an60", "an6"), "none");
		assert.equal(slugMatchesQuery("an6.2", "an6.1"), "none");
	});

	it("matches numeral-only IDs against the numeric tail", () => {
		assert.equal(slugMatchesQuery("sn36.3", "36.3"), "exact");
		assert.equal(slugMatchesQuery("sn36.31", "36.3"), "prefix");
		assert.equal(slugMatchesQuery("mn10", "10"), "exact");
		assert.equal(slugMatchesQuery("sn10.1", "10"), "prefix");
		assert.equal(slugMatchesQuery("mn100", "10"), "none");
		assert.equal(slugMatchesQuery("an4.41", "4.41"), "exact");
	});

	it("treats range discourse files as exact for values inside the span", () => {
		assert.equal(slugMatchesQuery("an1.1-10", "1.1"), "exact");
		assert.equal(slugMatchesQuery("an1.1-10", "1.8"), "exact");
		assert.equal(slugMatchesQuery("an1.1-10", "1.10"), "exact");
		assert.equal(slugMatchesQuery("an1.1-10", "an1.8"), "exact");
		assert.equal(slugMatchesQuery("an1.1-10", "1.11"), "none");
		assert.equal(slugMatchesQuery("an1.1-10", "sn1.8"), "none");
		assert.equal(slugMatchesQuery("an1.394-574", "an1.485"), "exact");
		assert.equal(slugMatchesQuery("an1.394-574", "an1.485-494"), "exact");
		assert.equal(slugMatchesQuery("an1.394-574", "AN 1.485–494"), "exact");
		assert.equal(slugMatchesQuery("an1.41-50", "an1.485"), "none");
	});
});

describe("tokenizeQuery discourse IDs", () => {
	it("collapses spaced IDs to a single token", () => {
		assert.deepEqual(tokenizeQuery("MN 10"), [
			{ term: "mn10", isStopword: false },
		]);
		assert.deepEqual(getNonStopwordTerms("mn 10"), ["mn10"]);
		assert.deepEqual(tokenizeQuery("36. 3"), [
			{ term: "36.3", isStopword: false },
		]);
	});

	it("does not collapse non-ID phrases", () => {
		assert.deepEqual(getNonStopwordTerms("radical attention"), [
			"radical",
			"attention",
		]);
	});
});

function ptsResult(
	slug: string,
	priority: number,
): ScoredResult {
	return {
		type: "discourse",
		score: 100,
		item: { slug, ptsMatch: true },
		priority,
		nonStopwordMatches: 1,
	};
}

describe("PTS citation ranking", () => {
	it("sorts ptsMatch hits by discourse ID, not lexicographic or priority", () => {
		const shuffled = [
			ptsResult("mn10", 5),
			ptsResult("mn1", 1),
			ptsResult("mn2", 9),
		];
		assert.deepEqual(
			sortPtsMatchResults(shuffled).map((r) => r.item.slug),
			["mn1", "mn2", "mn10"],
		);
	});

	it("skips diversity ranking so PTS volume listings stay in ID order", () => {
		const shuffled = [
			ptsResult("mn10", 5),
			ptsResult("mn1", 1),
			ptsResult("mn2", 9),
			{
				type: "topic-quality" as const,
				score: 90,
				item: { slug: "mindfulness", title: "Mindfulness" },
			},
		];
		const ranked = rankResultsWithDiversity(shuffled);
		assert.deepEqual(
			ranked.map((r) => r.item.slug),
			["mn1", "mn2", "mn10", "mindfulness"],
		);
	});
});

describe("reference-only penalty", () => {
	it("is less than a tier and more than a tiebreak", () => {
		assert.equal(SCORE.DISCOURSE_REFERENCE_ONLY_PENALTY, 8);
		const exactNative = SCORE.DISCOURSE_EXACT_TITLE;
		const exactRef =
			SCORE.DISCOURSE_EXACT_TITLE - SCORE.DISCOURSE_REFERENCE_ONLY_PENALTY;
		assert.ok(exactNative - exactRef < 20);
		assert.ok(exactRef > SCORE.DISCOURSE_CONTENT_WHOLE_WORD_BASE);
		assert.ok(exactRef > SCORE.MIN_SCORE);
	});

	it("keeps similar-match references below native category exacts", () => {
		const similarRef =
			SCORE.DISCOURSE_PREFIX_TITLE - SCORE.DISCOURSE_REFERENCE_ONLY_PENALTY;
		assert.ok(similarRef < SCORE.CATEGORY_EXACT_TITLE);
		assert.ok(similarRef < SCORE.CATEGORY_WORD_EXACT_TITLE);
	});
});

describe("exact quote matching (diacritic-exact, no suffix)", () => {
	it("requires matching Pāli diacritics", () => {
		assert.equal(textContainsStrictWord("sammāsati hoti", "sammāsati"), true);
		assert.equal(textContainsStrictWord("sammāsati hoti", "sammasati"), false);
		assert.equal(textContainsStrictWord("sammasati hoti", "sammāsati"), false);
		assert.equal(wordMatchesStrict("sammāsati", "sammasati"), false);
		assert.equal(wordMatchesStrict("sammāsati", "sammāsati"), true);
	});

	it("is case-insensitive but keeps diacritics", () => {
		assert.equal(textContainsStrictWord("Sammāsati hoti", "sammāsati"), true);
		assert.equal(textContainsStrictWord("SAMMĀSATI", "sammāsati"), true);
	});

	it("matches whole words only (no inflection suffix)", () => {
		assert.equal(textContainsStrictWord("sati paccupaṭṭhitā", "sati"), true);
		assert.equal(textContainsStrictWord("satimaṁ kalaṁ", "sati"), false);
		assert.equal(textContainsStrictWord("satisfaction", "sati"), false);
		assert.equal(wordMatchesStrict("satima", "sati"), false);
	});

	it("treats NFC and NFD forms of the same word as equal", () => {
		const nfd = "sammāsati".normalize("NFD");
		assert.equal(textContainsStrictWord(`here ${nfd} now`, "sammāsati"), true);
		assert.equal(wordMatchesStrict(nfd, "sammāsati"), true);
	});
});

describe("formatSearchResultsQueryLabel", () => {
	it("shows the query as typed without adding quotes", () => {
		assert.equal(formatSearchResultsQueryLabel("sammasati"), "sammasati");
		assert.equal(
			formatSearchResultsQueryLabel('"sammasati"'),
			'"sammasati"',
		);
		assert.equal(
			formatSearchResultsQueryLabel("'sammāsati"),
			"'sammāsati",
		);
		assert.equal(
			formatSearchResultsQueryLabel("  right view  "),
			"right view",
		);
	});
});

describe("stripAnnotations", () => {
	it("keeps the visible term for ordinary glosses", () => {
		assert.equal(
			stripAnnotations("|liberation::release, deliverance [vimutti]|"),
			"liberation",
		);
	});

	it("keeps the visible term for TTS-only :::: pronunciation glosses", () => {
		assert.equal(stripAnnotations("|jhānas::::jah-naas|"), "jhānas");
		assert.equal(
			stripAnnotations("through the |jhānas::::jah-naas|."),
			"through the jhānas.",
		);
	});
});

describe("words with diacritics", () => {
	it("counts jhāna as one word when measuring how close terms are", () => {
		const near = calculatePhraseProximityBoost(
			undefined,
			undefined,
			"Radical attention supports jhāna for a bhikkhu.",
			["attention", "jhana"],
		);
		assert.equal(near.hasAnyProximity, true);
		assert.equal(near.closestSpan, 3);
	});

	it("gives back part of the scattered penalty inside one passage", () => {
		const score = (closestSpan: number) =>
			applyMultiTermBoost({
				score: 75,
				matchType: "multi-term-content",
				nonStopwordTerms: ["right", "attention", "jhana"],
				nonStopwordMatches: 3,
				termMatchScore: 3,
				visibleAreaMatches: 0,
				visibleTermMatchScore: 0,
				closestSpan,
			});
		assert.ok(score(50) > score(200));
		assert.equal(score(250), score(Infinity));
		assert.ok(score(50) - score(Infinity) <= 5);
	});
});

describe("repeated passages", () => {
	const hit = (
		slug: string,
		score: number,
		matchType: string,
		contentSnippet: string,
	): ScoredResult => ({
		type: "discourse",
		score,
		matchType,
		item: { slug },
		priority: 1,
		nonStopwordMatches: 0,
		contentSnippet,
	});
	const passage =
		"samaye tathāgato sabbanimittānaṁ amanasikārā ekaccānaṁ vedanānaṁ nirodhā <mark>animittaṁ</mark> cetosamādhiṁ upasampajja viharati";

	it("stay above matches inside another word", () => {
		const ranked = rankResultsWithDiversity([
			hit("dn16", 76, "content-whole-word", passage),
			hit("sn47.9", 75, "content-whole-word", passage),
			hit("sn45.49", 57, "content-infix", "etaṁ pubbanimittaṁ yadidaṁ aruṇuggaṁ"),
		]);
		assert.deepEqual(
			ranked.map((r) => r.item.slug),
			["dn16", "sn47.9", "sn45.49"],
		);
	});

	it("are not judged by the highlight markup", () => {
		const mark = (word: string) =>
			`<mark class="bg-yellow-100 dark:bg-yellow-900 rounded box-decoration-clone">${word}</mark> ${word}`;
		const ranked = rankResultsWithDiversity([
			hit("a", 63, "content-prefix", mark("animitta")),
			hit("b", 62, "content-prefix", mark("kusala")),
			hit("c", 58, "content-infix", "etaṁ pubbaṅgamaṁ etaṁ aruṇuggaṁ yadidaṁ"),
		]);
		assert.deepEqual(
			ranked.map((r) => r.item.slug),
			["a", "b", "c"],
		);
	});
});

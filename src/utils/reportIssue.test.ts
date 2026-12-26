import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	isAllowedReportPageUrl,
	parseReportIssueBody,
	reportIssueBody,
	reportIssueHiddenForPath,
	reportIssuePageLabel,
	reportIssueTitle,
} from "./reportIssue";

describe("isAllowedReportPageUrl", () => {
	it("accepts the public site and local preview", () => {
		assert.equal(
			isAllowedReportPageUrl("https://www.wordsofthebuddha.org/sn11.4"),
			true,
		);
		assert.equal(
			isAllowedReportPageUrl("http://localhost:4321/on/sakka-lord-of-the-gods"),
			true,
		);
	});

	it("rejects other hosts", () => {
		assert.equal(isAllowedReportPageUrl("https://example.com/sn11.4"), false);
		assert.equal(isAllowedReportPageUrl("javascript:alert(1)"), false);
	});
});

describe("parseReportIssueBody", () => {
	it("accepts a complete report", () => {
		const parsed = parseReportIssueBody({
			details: "The biography says Sakka was bound.",
			pageUrl: "https://www.wordsofthebuddha.org/on/sakka-lord-of-the-gods",
			pageTitle: "Sakka, Lord of the Gods",
			selectionText: "when Vepacitti was bound in chains",
			selectionPath: "div.person-bio",
		});
		assert.equal(parsed.ok, true);
		if (parsed.ok) {
			assert.equal(parsed.honeypot, false);
			assert.equal(
				parsed.value.selectionText,
				"when Vepacitti was bound in chains",
			);
		}
	});

	it("treats a filled honeypot as a quiet success", () => {
		const parsed = parseReportIssueBody({
			website: "https://spam.example",
			details: "x",
			pageUrl: "https://www.wordsofthebuddha.org/",
		});
		assert.equal(parsed.ok, true);
		if (parsed.ok) assert.equal(parsed.honeypot, true);
	});

	it("asks for a longer note", () => {
		const parsed = parseReportIssueBody({
			details: "typo",
			pageUrl: "https://www.wordsofthebuddha.org/mn1",
		});
		assert.equal(parsed.ok, false);
	});
});

describe("reportIssueTitle and body", () => {
	it("puts the page, selection, and note in the GitHub issue", () => {
		const input = {
			details: "DN 21 is linked twice.",
			pageUrl: "https://www.wordsofthebuddha.org/on/sakka-lord-of-the-gods",
			pageTitle: "Sakka, Lord of the Gods",
			selectionText: "attained the fruit of stream-entry (DN 21)",
			selectionPath: "div.person-bio",
		};
		assert.equal(reportIssueTitle(input), "Site report: Sakka, Lord of the Gods");
		const body = reportIssueBody(input);
		assert.match(body, /sakka-lord-of-the-gods/);
		assert.match(body, /DN 21 is linked twice/);
		assert.match(body, /attained the fruit of stream-entry/);
		assert.doesNotMatch(body, /Contact:/);
	});
});

describe("reportIssueHiddenForPath", () => {
	it("hides the report link on listed index and utility pages", () => {
		assert.equal(reportIssueHiddenForPath("/discover"), true);
		assert.equal(reportIssueHiddenForPath("/learn/"), true);
		assert.equal(reportIssueHiddenForPath("search"), true);
		assert.equal(reportIssueHiddenForPath("/signin"), true);
		assert.equal(reportIssueHiddenForPath("/encyclopedia"), true);
		assert.equal(reportIssueHiddenForPath("/chanting"), true);
		assert.equal(reportIssueHiddenForPath("/design-system"), true);
	});

	it("keeps the report link on content pages", () => {
		assert.equal(reportIssueHiddenForPath("/on/adventurousness"), false);
		assert.equal(reportIssueHiddenForPath("/learn/by-heart"), false);
		assert.equal(
			reportIssueHiddenForPath("/anthologies/in-the-buddhas-words"),
			false,
		);
		assert.equal(reportIssueHiddenForPath("/fire"), false);
		assert.equal(reportIssueHiddenForPath("/encyclopedia/chanda"), false);
	});
});

describe("reportIssuePageLabel", () => {
	it("keeps discourse titles and names other page kinds", () => {
		assert.equal(
			reportIssuePageLabel(
				"MN 79 Cūḷasakuludāyi sutta - The Lesser Discourse to Sakuludāyī",
				"discourse",
			),
			"MN 79 Cūḷasakuludāyi sutta - The Lesser Discourse to Sakuludāyī",
		);
		assert.equal(
			reportIssuePageLabel("Sakka, Lord of the Gods", "person"),
			"Person page: Sakka, Lord of the Gods",
		);
		assert.equal(
			reportIssuePageLabel("Mindfulness", "quality"),
			"Quality page: Mindfulness",
		);
		assert.equal(
			reportIssuePageLabel("Privacy Policy", "page"),
			"Page: Privacy Policy",
		);
	});
});

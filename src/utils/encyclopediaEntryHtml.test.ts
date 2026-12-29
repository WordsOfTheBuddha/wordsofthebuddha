import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JSDOM } from "jsdom";
import { initSenseFilters } from "./encyclopediaSenseClient";
import { renderEncyclopediaEntryArticleHtml } from "./encyclopediaEntryHtml";
import type { EncyclopediaEntry } from "../types/encyclopedia";

const entry: EncyclopediaEntry = {
	norm: "pathavi",
	pali: "Pathavī",
	labels: ["earth"],
	kind: "term",
	status: "seeded",
	related: [
		{ slug: "earth-element", kind: "topic", title: "Earth <element>" },
		{ slug: "pathavi-person", kind: "person", title: "A person" },
	],
	dictionary: null,
	items: [
		{
			id: "sense-1",
			origin: "automation",
			source: "tooltip",
			automationKey: "earth",
			gloss: "earth [pathavī]",
			label: "earth",
			occurrences: [{ id: "mn1", title: "Foundations" }],
		},
	],
	passages: [
		{
			id: "mn1",
			title: "Foundations",
			paragraph: 2,
			english: "The <earth> is solid.",
			mark: [4, 11],
			pali: "Pathavī hoti",
		},
	],
	family: [
		{
			norm: "pathavidhatu",
			pali: "Pathavīdhātu",
			label: "earth element",
		},
	],
};

describe("renderEncyclopediaEntryArticleHtml", () => {
	it("shares the entry header, passage marks, and escaped dynamic content", () => {
		const html = renderEncyclopediaEntryArticleHtml(entry);
		assert.match(html, /<h1 class="pali-paragraph" lang="pi">Pathavī<\/h1>/);
		assert.match(html, /Found in 1 discourse\./);
		assert.match(html, /Explore the theme: <a[^>]*>Earth &lt;element&gt;<\/a>/);
		assert.match(html, /Also a name: <a[^>]*>A person<\/a>/);
		assert.match(
			html,
			/The <mark>&lt;earth&gt;<\/mark> is solid\./,
		);
		assert.match(html, /<p class="passage-pali" lang="pi">Pathavī hoti<\/p>/);
		assert.match(html, /href="\/mn1#2"/);
	});

	it("puts the Pāli behind a button on the page, and shows it in the drawer", () => {
		const page = renderEncyclopediaEntryArticleHtml(entry, { paliButton: true });
		assert.match(page, /<section class="entry-passages entry-passages--pali-off"/);
		assert.match(page, /<button [^>]*data-entry-pali aria-pressed="false">Show Pāli<\/button>/);
		assert.match(page, /<p class="passage-pali" lang="pi">Pathavī hoti<\/p>/);
		const drawer = renderEncyclopediaEntryArticleHtml(entry);
		assert.doesNotMatch(drawer, /data-entry-pali|--pali-off/);
	});

	it("offers no button when no passage has Pāli", () => {
		const passages = entry.passages!.map(({ pali: _, ...passage }) => passage);
		const html = renderEncyclopediaEntryArticleHtml({ ...entry, passages }, { paliButton: true });
		assert.doesNotMatch(html, /data-entry-pali|--pali-off/);
	});

	it("filters overlapping senses, recounts collections and restores open folds", () => {
		const first = entry.items[0]!;
		const occurrences = Array.from({ length: 11 }, (_, i) => ({
			id: `mn${i + 1}`, title: "Earth", paragraphs: [2, 9],
		}));
		const html = renderEncyclopediaEntryArticleHtml({
			...entry,
			items: [
				{ ...first, occurrences },
				{ ...first, label: "land", id: "land", automationKey: "land", gloss: "land [pathavī]",
					occurrences: [{ ...occurrences[0]!, paragraphs: [5] }, { id: "sn1.1", title: "Land" }] },
			],
		});
		const { document } = new JSDOM(html, { url: "https://example.org/encyclopedia/pathavi" }).window;
		initSenseFilters(document);
		const [all, earth, land] = document.querySelectorAll<HTMLButtonElement>("[data-sense]");
		const [mn, sn] = document.querySelectorAll("details.collection");
		const href = () => {
			const link = mn!.querySelector("a")!;
			return link.pathname + link.hash;
		};
		assert.equal(href(), "/mn1#2,5,9");
		sn!.setAttribute("open", "");
		earth!.click();
		assert.equal(href(), "/mn1#2,9");
		assert.ok(sn!.hasAttribute("hidden"));
		land!.click();
		assert.equal(href(), "/mn1#5");
		assert.equal(document.querySelectorAll("[data-senses]:not([hidden])").length, 2);
		assert.equal(mn!.querySelector(".collection-count")?.textContent, "1");
		assert.ok(mn!.hasAttribute("open"));
		all!.click();
		assert.equal(href(), "/mn1#2,5,9");
		assert.equal(document.querySelectorAll("[data-senses]:not([hidden])").length, 12);
		assert.ok(!mn!.hasAttribute("open") && sn!.hasAttribute("open"));
	});

	it("marks related encyclopedia links for the inline reader", () => {
		const html = renderEncyclopediaEntryArticleHtml(entry);
		assert.match(
			html,
			/href="\/encyclopedia\/pathavidhatu"[^>]*data-encyclopedia-entry="pathavidhatu"/,
		);
		assert.match(html, /Pathavīdhātu<\/span><span class="muted">earth element<\/span>/);
	});
});

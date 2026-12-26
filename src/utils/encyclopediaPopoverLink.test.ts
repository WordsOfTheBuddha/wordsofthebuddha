import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	renderDrawerEncyclopediaLink,
	resolveEncyclopediaDrawerLink,
	tooltipEncyclopediaTerms,
} from "./encyclopediaPopoverLink";

const norms = new Set([
	"pathavi",
	"dhamma",
	"kayagata + sati",
	"sanna",
	"adassavi",
]);

describe("tooltipEncyclopediaTerms", () => {
	it("uses the bracketed Pāli annotation, splitting comma variants", () => {
		assert.deepEqual(tooltipEncyclopediaTerms("rāga, lobha", "desire"), [
			"rāga",
			"lobha",
		]);
	});

	it("keeps sandhi headwords whole", () => {
		assert.deepEqual(
			tooltipEncyclopediaTerms("kāyagata + sati", "mindfulness of the body"),
			["kāyagata + sati"],
		);
	});

	it("falls back to the English label when there is no Pāli annotation", () => {
		assert.deepEqual(tooltipEncyclopediaTerms(null, "earth"), ["earth"]);
		assert.deepEqual(tooltipEncyclopediaTerms("", "  "), []);
	});
});

describe("resolveEncyclopediaDrawerLink", () => {
	it("links directly to a matching headword, folding case and diacritics", () => {
		assert.deepEqual(
			resolveEncyclopediaDrawerLink(["Pathavī"], norms),
			{ href: "/encyclopedia/pathavi", direct: true, term: "Pathavī" },
		);
		assert.equal(
			resolveEncyclopediaDrawerLink(["kāyagata + sati"], norms)?.href,
			"/encyclopedia/kayagata%20%2B%20sati",
		);
	});

	it("tries later dictionary lemmas before falling back to search", () => {
		assert.equal(
			resolveEncyclopediaDrawerLink(["samaya", "dhamma", "samayaṁ"], norms)
				?.href,
			"/encyclopedia/dhamma",
		);
		assert.equal(
			resolveEncyclopediaDrawerLink(["samaya", "samayaṁ"], norms)?.href,
			"/encyclopedia?q=samaya",
		);
	});

	it("returns null when there is no term to link", () => {
		assert.equal(resolveEncyclopediaDrawerLink([], norms), null);
		assert.equal(resolveEncyclopediaDrawerLink(["  "], norms), null);
	});
});

describe("renderDrawerEncyclopediaLink", () => {
	it("renders the icon pill with a desktop label and accessible direct-link name", () => {
		const html = renderDrawerEncyclopediaLink({
			href: "/encyclopedia/pathavi",
			direct: true,
			term: "Pathavī",
		});
		assert.match(html, /class="drawer-encyclopedia-link"/);
		assert.match(html, /href="\/encyclopedia\/pathavi"/);
		assert.match(html, /data-encyclopedia-direct="true"/);
		assert.match(html, /class="enc-icon"/);
		assert.match(html, /aria-hidden="true"/);
		assert.match(html, /aria-label="Open Pāli encyclopedia entry for Pathavī"/);
		assert.match(html, /enc-label-full">Pāli encyclopedia</);
		assert.doesNotMatch(html, /enc-label-short/);
	});

	it("names search fallbacks as search links and escapes the term", () => {
		const html = renderDrawerEncyclopediaLink({
			href: "/encyclopedia?q=samaya",
			direct: false,
			term: 'sa"maya',
		});
		assert.match(html, /data-encyclopedia-direct="false"/);
		assert.match(
			html,
			/aria-label="Search Pāli encyclopedia for sa&quot;maya"/,
		);
	});
});

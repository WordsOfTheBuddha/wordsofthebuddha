import assert from "node:assert/strict";
import { describe, it } from "node:test";
import personMappings from "../data/personMappings.json";
import { canonicalOnSlug } from "./discover-data";
import {
	movedPersonPath,
	personPageRedirects,
	personRedirects,
} from "./personRedirects";

const slugs = new Set(
	Object.values(personMappings as Record<string, object>).flatMap((group) =>
		Object.keys(group),
	),
);

describe("moved person pages", () => {
	it("sends every old slug to a person who has a page", () => {
		for (const [from, to] of Object.entries(personRedirects)) {
			assert.equal(from, canonicalOnSlug(from));
			assert.ok(!slugs.has(from), `${from} still has a card of its own`);
			assert.ok(!to || slugs.has(to), `${from} points at ${to}, which has no card`);
		}
	});

	it("gives the address to open", () => {
		assert.equal(personPageRedirects["/on/moggallana"], "/on/mahamoggallana");
		assert.equal(movedPersonPath("kassapa-buddha"), "/on/buddha-kassapa");
		assert.equal(movedPersonPath("ananda"), undefined);
		assert.equal(movedPersonPath("constructor"), undefined);
	});
});

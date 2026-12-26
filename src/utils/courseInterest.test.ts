import assert from "node:assert/strict";
import test from "node:test";
import { interestId, parseInterestEmail } from "./courseInterest";

test("an address is trimmed and lower-cased", () => {
	assert.equal(parseInterestEmail("  Reader@Example.org "), "reader@example.org");
	assert.equal(parseInterestEmail("a.b+pali@mail.example.co"), "a.b+pali@mail.example.co");
});

test("anything that can't be one address is refused", () => {
	for (const value of [undefined, 4, "", "reader", "a@b", "a b@example.org", "a@example.org,b@example.org", "<a@example.org>", `${"a".repeat(250)}@example.org`]) {
		assert.equal(parseInterestEmail(value), null, String(value));
	}
});

test("signing up twice gives the same entry", () => {
	assert.equal(interestId("reader@example.org"), interestId("reader@example.org"));
	assert.notEqual(interestId("reader@example.org"), interestId("other@example.org"));
});

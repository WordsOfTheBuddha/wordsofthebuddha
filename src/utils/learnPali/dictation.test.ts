import assert from "node:assert/strict";
import { test } from "node:test";
import { canDictate, capitalise, joinSpoken } from "./dictation";

test("spoken words join what is typed with one space", () => {
	assert.equal(joinSpoken("", "the clear-eyed one"), "the clear-eyed one");
	assert.equal(capitalise("the clear-eyed one"), "The clear-eyed one");
	assert.equal(joinSpoken("Of the two-footed beings,", " the clear-eyed one "), "Of the two-footed beings, the clear-eyed one");
	assert.equal(joinSpoken("A line\n", "and the next"), "A line\nand the next");
	assert.equal(joinSpoken("Kept as is", "   "), "Kept as is");
});

test("without a browser there is nothing to listen with", () => {
	assert.equal(canDictate(), false);
});

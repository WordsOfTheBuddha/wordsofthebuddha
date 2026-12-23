import assert from "node:assert/strict";
import test from "node:test";
import { greeting } from "./greeting";

const at = (hour: number) => new Date(2026, 11, 22, hour).getTime();

test("the greeting follows the learner's clock", () => {
	assert.equal(greeting(at(5)), "Good morning");
	assert.equal(greeting(at(12)), "Good afternoon");
	assert.equal(greeting(at(17)), "Good evening");
	assert.equal(greeting(at(2)), "Good evening");
});

test("it uses a first name, and never an email address", () => {
	assert.equal(greeting(at(8), " Asha Rao "), "Good morning, Asha");
	assert.equal(greeting(at(8), "asha@example.org"), "Good morning");
	assert.equal(greeting(at(8), "  "), "Good morning");
});

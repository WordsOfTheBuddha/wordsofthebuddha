import assert from "node:assert/strict";
import { test } from "node:test";
import { PLACE_KEPT_MS, keepPlace, keptPlace } from "./keptPlace";

function store() {
	const kept = new Map<string, string>();
	return {
		getItem: (key: string) => kept.get(key) ?? null,
		setItem: (key: string, value: string) => void kept.set(key, value),
		removeItem: (key: string) => void kept.delete(key),
	};
}

test("a place is kept for a reload, and not for long", () => {
	const tab = store();
	assert.equal(
		keptPlace(() => tab, 0),
		null,
	);
	keepPlace(() => tab, { cursor: 2 }, 1000);
	assert.deepEqual(
		keptPlace(() => tab, 2000),
		{ cursor: 2 },
	);
	assert.equal(
		keptPlace(() => tab, 1000 + PLACE_KEPT_MS),
		null,
	);
	assert.equal(
		keptPlace(() => tab, 500),
		null,
		"the clock went back",
	);
	keepPlace(() => tab, null, 2000);
	assert.equal(
		keptPlace(() => tab, 2000),
		null,
	);
});

test("blocked or broken storage opens the grove", () => {
	const blocked = () => {
		throw new Error("blocked");
	};
	keepPlace(blocked, { cursor: 1 }, 0);
	assert.equal(keptPlace(blocked, 0), null);
	assert.equal(
		keptPlace(() => ({ ...store(), getItem: () => "{" }), 0),
		null,
	);
	assert.equal(
		keptPlace(() => ({ ...store(), getItem: () => "null" }), 0),
		null,
	);
});

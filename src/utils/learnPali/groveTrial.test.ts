import assert from "node:assert/strict";
import { test } from "node:test";
import { PLACES, WRITTEN_PLACES } from "../../data/learnPali/places";
import { STAGES, atStage } from "./groveStages";
import { progressStore, trialFrom } from "./groveTrial";
import { groveFacts, UNLOCKS, tasksState } from "./groveUnlocks";
import { landAt } from "./groveRules";
import { isCleared } from "./groveState";
import { emptyLearnPaliProgress, sanitizeLearnPaliProgress } from "./progress";
import { COPY_KEY } from "./progressClient";
import { unlockState } from "./unlocks";

const NOW = new Date(2026, 11, 24, 12).getTime();

test("a trial begins as if the Deer Park were finished", () => {
	const trial = trialFrom(emptyLearnPaliProgress(), NOW);
	assert.ok(tasksState(trial, "deer-park")?.done);
	for (const { id } of WRITTEN_PLACES.slice(1)) {
		const opener = UNLOCKS.items.find(({ opens }) => opens === id);
		assert.ok(opener, id);
		assert.equal(unlockState(UNLOCKS, opener, groveFacts(trial, NOW), "deer-park").state, "open", id);
	}
});

test("a trial writes only to its own copy, and never asks the account", async () => {
	// An older save and a damaged one, which the page would otherwise mend.
	const saved = new Map([
		["learn-pali-progress-v1", "{damaged"],
		[COPY_KEY, JSON.stringify(emptyLearnPaliProgress())],
		["learn-pali-current-grove", "deer-park"],
	]);
	const before = new Map(saved);
	const { localStorage, fetch } = globalThis;
	Object.defineProperty(globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem: (key: string) => saved.get(key) ?? null,
			setItem: (key: string, text: string) => saved.set(key, text),
			removeItem: (key: string) => saved.delete(key),
		},
	});
	globalThis.fetch = () => assert.fail("it asked the account");
	try {
		const { read, save, sync, watch } = progressStore(true);
		const next = { ...read(), days: ["2026-12-24"] };
		save(next);
		assert.deepEqual(read().days, ["2026-12-24"]);
		const untouched = () => assert.fail("it brought in other progress");
		watch(read, untouched);
		await sync(read, untouched);
		assert.deepEqual(read().days, ["2026-12-24"]);
	} finally {
		Object.defineProperty(globalThis, "localStorage", { configurable: true, value: localStorage });
		globalThis.fetch = fetch;
	}
	saved.delete("learn-pali-trial-v1");
	assert.deepEqual(saved, before);
});

test("a later stage fills every grove, on open ground, with what belongs there", () => {
	for (const { id } of STAGES) {
		const { grove, seeds } = sanitizeLearnPaliProgress(
			atStage(trialFrom(emptyLearnPaliProgress(), NOW), id, NOW),
			NOW,
		);
		// The open quest is a stage of the first grove alone.
		for (const place of id === "quest" ? PLACES.slice(0, 1) : PLACES) {
			const learned = place.seedIds.filter((seedId) => seeds[seedId]);
			assert.ok(learned.length > 1, `${id}: ${place.id}`);
			for (const seedId of learned) assert.ok(grove.trees[seedId], `${id}: ${seedId}`);
			const spots = learned.map((seedId) => grove.trees[seedId]);
			const land = landAt(place, grove.ground[place.id]);
			for (const { x, y } of spots) assert.ok(isCleared(land, x, y), `${id}: ${place.id} ${x},${y}`);
		}
	}
});

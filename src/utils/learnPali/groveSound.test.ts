import assert from "node:assert/strict";
import { test } from "node:test";
import { WRITTEN_PLACES } from "../../data/learnPali/places";
import * as calls from "./groveCalls";
import { LOUD, scoreOf } from "./groveSound";

const HOURS = ["dawn", "day", "dusk", "night"] as const;
const [woods, fields, river] = ["deer-park", "kesamutta", "gaya"].map(
	(id) => WRITTEN_PLACES.find((place) => place.id === id) as (typeof WRITTEN_PLACES)[number],
);
const fixed = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const loudness = (sound: Float32Array) => Math.sqrt(sound.reduce((sum, value) => sum + value * value, 0) / sound.length);

test("water is heard only where it runs", () => {
	const water = (stream: number) => scoreOf({ place: woods, stream, grown: 3 }, "day").water;
	assert.equal(water(0), 0);
	assert.equal(water(1), 0);
	assert.ok(water(2) > 0 && water(2) < water(3));
	assert.equal(scoreOf({ place: fields, stream: 0, grown: 3 }, "day").water, 0);
	assert.ok(scoreOf({ place: river, stream: 0, grown: 0 }, "day").river);
});

test("every grove has something to hear at every hour, and birds call more often as trees grow", () => {
	for (const place of WRITTEN_PLACES) {
		for (const hour of HOURS) {
			const young = scoreOf({ place, stream: 0, grown: 0 }, hour);
			const old = scoreOf({ place, stream: 0, grown: 9 }, hour);
			assert.ok(old.callers.length > 0);
			assert.ok(old.leaves > young.leaves);
			old.callers.forEach(({ every }, i) => assert.ok(every[0] < young.callers[i].every[0]));
			assert.ok(old.callers.every(({ every: [least, most] }) => least < most));
		}
	}
});

test("birds of the night keep to the night, and crickets are silent at noon", () => {
	for (const place of WRITTEN_PLACES) {
		const voices = (hour: (typeof HOURS)[number]) => scoreOf({ place, stream: 3, grown: 9 }, hour).callers.map(({ voice }) => voice);
		for (const hour of ["dawn", "day"] as const) assert.ok(!voices(hour).some((voice) => voice === "scopsOwl" || voice === "nightjar"));
		assert.ok(voices("night").every((voice) => voice === "scopsOwl" || voice === "nightjar"));
		assert.equal(scoreOf({ place, stream: 3, grown: 9 }, "day").insects, 0);
	}
});

test("every call and noise begins and ends in silence, and never overloads", () => {
	const { cow: _recorded, ...cues } = LOUD.cues;
	for (const name of [...Object.keys(LOUD.calls), ...Object.keys(cues)] as (keyof typeof LOUD.calls | keyof typeof cues)[]) {
		for (const seed of [3, 71, 900]) {
			const sound = calls[name](fixed(seed));
			assert.ok(sound.every(Number.isFinite), name);
			assert.ok(Math.abs(sound[0]) < 0.001 && Math.abs(sound[sound.length - 1]) < 0.001, `${name} clicks`);
			const most = sound.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
			assert.ok(most > 0.3 && most < 0.81, `${name} peaks at ${most}`);
		}
	}
});

test("what goes round has no seam", () => {
	for (const sound of [calls.leaves(fixed(), 8), calls.crickets(fixed(), 6), calls.seamless(calls.leaves(fixed(5), 8), 1)]) {
		let step = 0;
		for (let i = 1; i < sound.length; i++) step = Math.max(step, Math.abs(sound[i] - sound[i - 1]));
		assert.ok(Math.abs(sound[0] - sound[sound.length - 1]) <= step);
	}
	// Two noises led over into one another stay as loud as they were.
	const noise = calls.seamless(Float32Array.from({ length: 4 * calls.RATE }, fixed(11)).map((value) => value - 0.5), 1);
	const [join, rest] = [noise.slice(0, calls.RATE), noise.slice(calls.RATE)].map(loudness);
	assert.ok(Math.abs(join / rest - 1) < 0.05);
});

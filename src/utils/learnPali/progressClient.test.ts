import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { emptyLearnPaliProgress, updatePreferences, type LearnPaliProgress } from "./progress";

const KEY = "learn-pali-progress-v1";
const NOW = Date.UTC(2026, 11, 24, 12);
const spot = (at: number) => ({ x: 700, y: 600, at });
const seed = (over: object = {}) => ({ plantedAt: NOW, learnedAt: NOW, dueAt: NOW, recalls: 0, ...over });

const saved = new Map<string, string>();
/** How many characters fit. */
let room = Infinity;
Object.assign(globalThis, {
	localStorage: {
		getItem: (key: string) => saved.get(key) ?? null,
		removeItem: (key: string) => void saved.delete(key),
		setItem: (key: string, text: string) => {
			const others = [...saved].reduce((sum, [name, one]) => sum + (name === key ? 0 : one.length), 0);
			if (others + text.length > room) throw new DOMException("full", "QuotaExceededError");
			saved.set(key, text);
		},
	},
});
beforeEach(() => {
	saved.clear();
	room = Infinity;
});

let tabs = 0;
/** Each tab has the module to itself. */
async function openTab() {
	const listeners: ((event: { key: string }) => void)[] = [];
	const client = (await import(`./progressClient.ts?tab=${++tabs}`)) as typeof import("./progressClient");
	const tab = {
		client,
		progress: client.readLocalLearnPaliProgress(NOW),
		save(change: (progress: LearnPaliProgress) => object) {
			tab.progress = client.saveLocalLearnPaliProgress({ ...tab.progress, ...change(tab.progress) } as LearnPaliProgress, NOW);
		},
		/** The browser says that another tab saved. */
		told: () => listeners.forEach((listen) => listen({ key: KEY })),
	};
	Object.assign(globalThis, { window: { addEventListener: (_: string, listen: (event: { key: string }) => void) => listeners.push(listen) } });
	client.watchOtherTabs?.(() => tab.progress, (next) => { tab.progress = next; });
	return tab;
}
const learn = (id: string, over: object = {}) => ({ seeds }: LearnPaliProgress) => ({ seeds: { ...seeds, [id]: seed(over) } });
const inStorage = () => JSON.parse(saved.get(KEY)!) as LearnPaliProgress;

test("two tabs keep what each of them learned", async () => {
	const [a, b] = [await openTab(), await openTab()];
	a.save(learn("dukkha-in-brief"));
	b.save(learn("craving-arising"));
	assert.deepEqual(Object.keys(inStorage().seeds).sort(), ["craving-arising", "dukkha-in-brief"]);
	a.save((progress) => ({ lessonsCompleted: progress.lessonsCompleted + 1 }));
	b.save((progress) => ({ lessonsCompleted: progress.lessonsCompleted + 1 }));
	assert.equal(inStorage().lessonsCompleted, 2);
	assert.equal(Object.keys(inStorage().seeds).length, 2);
});

test("a tab hears what another saved, and does not save it again", async () => {
	const [a, b] = [await openTab(), await openTab()];
	a.save(learn("dukkha-in-brief"));
	const before = saved.get(KEY);
	b.told();
	assert.ok(b.progress.seeds["dukkha-in-brief"]);
	assert.equal(saved.get(KEY), before);
});

test("what one tab took away, moved or set stays so", async () => {
	const things = { "deer-park": { seat: spot(NOW), hut: spot(NOW) } };
	const start = { ...emptyLearnPaliProgress(), grove: { ...emptyLearnPaliProgress().grove, things } };
	saved.set(KEY, JSON.stringify(start));
	const [a, b] = [await openTab(), await openTab()];
	const moved = { "deer-park": { hut: { x: 900, y: 650, at: NOW + 5 } } };
	a.save((progress) => ({ ...updatePreferences(progress, { fontSizeStep: 2 }), grove: { ...progress.grove, things: moved } }));
	b.save(learn("dukkha-in-brief"));
	assert.deepEqual([inStorage().grove.things, inStorage().fontSizeStep], [moved, 2]);
	a.save((progress) => updatePreferences(progress, { fontSizeStep: 0 }));
	b.told();
	assert.equal(b.progress.fontSizeStep, 0);
	assert.ok(b.progress.seeds["dukkha-in-brief"]);
});

test("a recall that went wrong in one tab is not undone by the other", async () => {
	saved.set(KEY, JSON.stringify({ ...emptyLearnPaliProgress(), seeds: { "dukkha-in-brief": seed({ recalls: 3 }) } }));
	const [a, b] = [await openTab(), await openTab()];
	a.save(learn("dukkha-in-brief", { recalls: 1, wrongCount: 1, lastReviewedAt: NOW }));
	b.save(learn("craving-arising"));
	assert.equal(inStorage().seeds["dukkha-in-brief"].recalls, 1);
});

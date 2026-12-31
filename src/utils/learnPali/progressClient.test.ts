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

/** An account, and what happens while its first answer is on the way. */
function account(record: object | null, meanwhile: () => void, isSignedIn = true) {
	const state = { record: record as LearnPaliProgress | null, posts: 0, isDown: false };
	let first = true;
	Object.assign(globalThis, {
		fetch: async (_: string, init?: { method?: string; body?: string }) => {
			if (first) meanwhile();
			first = false;
			if (state.isDown && init?.method === "POST") throw new TypeError("offline");
			if (init?.method === "POST") {
				state.posts += 1;
				state.record = JSON.parse(init.body!).progress;
			}
			return new Response(JSON.stringify({ success: true, signedIn: isSignedIn, progress: isSignedIn ? state.record : null }));
		},
	});
	return state;
}
type Tab = Awaited<ReturnType<typeof openTab>>;
const sync = (tab: Tab) => tab.client.syncLearnPaliProgress(() => tab.progress, (next) => { tab.progress = next; }, NOW);

test("what is learned while the first sync runs is kept, signed out and signed in", async () => {
	for (const isSignedIn of [false, true]) {
		saved.clear();
		const tab = await openTab();
		const server = account({ seeds: { "eightfold-path": seed() } }, () => tab.save(learn("dukkha-in-brief")), isSignedIn);
		const result = await sync(tab);
		assert.equal(result.signedIn, isSignedIn);
		const all = isSignedIn ? ["dukkha-in-brief", "eightfold-path"] : ["dukkha-in-brief"];
		assert.deepEqual(Object.keys(tab.progress.seeds).sort(), all);
		assert.deepEqual(Object.keys(inStorage().seeds).sort(), all);
		assert.equal(inStorage().pendingSync, !isSignedIn, "it is only done once the account has it");
		if (isSignedIn) assert.deepEqual(Object.keys(server.record!.seeds).sort(), all);
	}
});

test("a change made while saving to the account is sent as well", async () => {
	const tab = await openTab();
	tab.save(learn("dukkha-in-brief"));
	const server = account(null, () => {});
	const send = globalThis.fetch;
	let isFirst = true;
	globalThis.fetch = async (url, init) => {
		const answer = await send(url, init);
		if (init?.method === "POST" && isFirst) {
			isFirst = false;
			tab.save(learn("craving-arising"));
		}
		return answer;
	};
	await sync(tab);
	assert.deepEqual([server.posts, Object.keys(server.record!.seeds).length], [2, 2]);
	assert.equal(tab.progress.pendingSync, false);
});

test("when the account can't be reached, nothing is lost and it is tried again", async () => {
	const tab = await openTab();
	const server = account({ seeds: { "eightfold-path": seed() } }, () => tab.save(learn("dukkha-in-brief")));
	server.isDown = true;
	assert.ok((await sync(tab)).error);
	assert.deepEqual(Object.keys(inStorage().seeds).sort(), ["dukkha-in-brief", "eightfold-path"]);
	assert.ok(inStorage().pendingSync);
	server.isDown = false;
	assert.ok((await sync(tab)).synced);
	assert.equal(Object.keys(server.record!.seeds).length, 2);
});

test("what another tab saved during a sync still waits to be sent", async () => {
	const [a, b] = [await openTab(), await openTab()];
	account(null, () => b.save(learn("craving-arising")));
	await sync(a);
	assert.ok(a.progress.seeds["craving-arising"]);
	assert.ok(inStorage().pendingSync);
});

/** What the version before this one leaves of a save: it knows no bench, no `kept` and no `unrecognized`. */
function savedByAnOlderVersion(change: (raw: any) => void): void {
	const raw = JSON.parse(saved.get(KEY)!);
	delete raw.keepsAll;
	delete raw.unrecognized;
	delete raw.grove.kept;
	for (const things of Object.values(raw.grove.things) as Record<string, unknown>[]) delete things.bench;
	change(raw);
	saved.set(KEY, JSON.stringify(raw));
}

test("what an older version drops comes back, with what was done there", async () => {
	const tab = await openTab();
	tab.save(() => ({
		...learn("dukkha-in-brief")(tab.progress),
		grove: { ...tab.progress.grove, things: { "deer-park": { bench: spot(NOW) } }, quests: { "deer-park": NOW }, kept: { bench: 5 } },
		unrecognized: { seeds: { "a-later-passage": seed() } },
	}));
	savedByAnOlderVersion((raw) => {
		raw.seeds["craving-arising"] = seed();
		raw.fontSizeStep = 2;
	});
	const later = await openTab();
	const check = (progress: LearnPaliProgress) => {
		assert.deepEqual(Object.keys(progress.seeds).sort(), ["craving-arising", "dukkha-in-brief"]);
		assert.deepEqual(progress.grove.things, { "deer-park": { bench: spot(NOW) } });
		assert.deepEqual([progress.grove.kept, progress.fontSizeStep], [{ bench: 5 }, 2], "not worked out again");
		assert.ok((progress.unrecognized as any).seeds["a-later-passage"]);
		assert.ok(progress.pendingSync);
	};
	check(later.progress);
	// The other tab was open all the time.
	tab.told();
	check(tab.progress);
	later.save(learn("eightfold-path"));
	tab.save(learn("cessation-truth"));
	assert.equal(Object.keys(inStorage().seeds).length, 4);
});

test("the copy stands in for a damaged save, and makes room when there is little", async () => {
	const tab = await openTab();
	tab.save(learn("dukkha-in-brief"));
	saved.set(KEY, saved.get(KEY)!.slice(0, 90));
	assert.ok((await openTab()).progress.seeds["dukkha-in-brief"]);
	tab.save(learn("craving-arising"));
	saved.delete(tab.client.DAMAGED_KEYS[0]);
	room = saved.get(KEY)!.length * 1.6;
	tab.save(learn("eightfold-path"));
	assert.equal(tab.client.isSavedHere(), true);
	assert.deepEqual([Object.keys(inStorage().seeds).length, saved.size], [3, 1]);
});

test("a damaged save is put aside before anything is saved over it", async () => {
	const damaged = `{"seeds":{"dukkha-in-brief":{"plantedAt":17`;
	saved.set(KEY, damaged);
	const tab = await openTab();
	const [first, second] = tab.client.DAMAGED_KEYS ?? ["none", "none"];
	assert.equal(saved.get(first), damaged, "as soon as it is read");
	tab.save(() => ({}));
	assert.deepEqual(inStorage().seeds, {});
	await openTab();
	assert.equal(saved.get(first), damaged);
	for (const text of ["[1]", `{"seeds":4}`, "null", `"more"`]) {
		saved.set(KEY, text);
		await openTab();
	}
	assert.deepEqual([saved.get(first), saved.get(second)], [damaged, "[1]"], "the first ones stay");
});

test("a save that is damaged while a tab is open doesn't reach its progress", async () => {
	const tab = await openTab();
	tab.save(learn("dukkha-in-brief"));
	saved.set(KEY, "{");
	tab.told();
	tab.save(learn("craving-arising"));
	assert.equal(Object.keys(inStorage().seeds).length, 2);
	assert.equal(saved.get(tab.client.DAMAGED_KEYS[0]), "{");
});

test("when the storage is full, the page knows, and saves again once there is room", async () => {
	const tab = await openTab();
	assert.equal(tab.client.isSavedHere(), true);
	room = 10;
	tab.save(learn("dukkha-in-brief"));
	assert.equal(tab.client.isSavedHere(), false);
	assert.ok(tab.progress.seeds["dukkha-in-brief"], "it lasts for this visit");
	room = Infinity;
	tab.save(learn("craving-arising"));
	assert.equal(tab.client.isSavedHere(), true);
	assert.equal(Object.keys(inStorage().seeds).length, 2);
});

test("damaged text is not written over while there is no room to keep it", async () => {
	saved.set(KEY, "{ damaged");
	room = 9;
	const tab = await openTab();
	tab.save(() => ({}));
	assert.deepEqual([saved.get(KEY), tab.client.isSavedHere()], ["{ damaged", false]);
});

test("the page knows when the account has no room, and keeps everything here", async () => {
	const tab = await openTab();
	const server = account({ seeds: { "eightfold-path": seed() } }, () => tab.save(learn("dukkha-in-brief")));
	const send = globalThis.fetch;
	globalThis.fetch = async (url, init) => (init?.method === "POST" ? new Response("{}", { status: 413 }) : send(url, init));
	const result = await sync(tab);
	assert.deepEqual([result.synced, result.isTooLarge], [false, true]);
	assert.deepEqual(Object.keys(inStorage().seeds).sort(), ["dukkha-in-brief", "eightfold-path"]);
	assert.ok(inStorage().pendingSync);
	assert.deepEqual(Object.keys(server.record!.seeds), ["eightfold-path"]);
});

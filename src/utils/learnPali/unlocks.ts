/**
 * What unlocks what. The rules are data, in src/data/learnPali/unlocks.json:
 * the grove reads them and the planner at /admin/unlocks edits them.
 * Nothing here reads progress or touches the page.
 */

export const ITEM_KINDS = [
	{ id: "tree", name: "Trees" },
	{ id: "growing", name: "Flowers and animals" },
	{ id: "ground", name: "Ground and water" },
	{ id: "marker", name: "Buddha and Dhamma" },
	{ id: "dwelling", name: "Dwellings" },
	{ id: "place", name: "Places" },
	{ id: "teaching", name: "Deeper teachings" },
	{ id: "quality", name: "Qualities that grow" },
	{ id: "event", name: "Things that happen" },
	{ id: "visitor", name: "Visitors" },
	{ id: "ability", name: "Abilities" },
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number]["id"];

/** live: in the grove. next: decided, not built. idea: the grove ignores it. */
export const STATUSES = ["live", "next", "idea"] as const;
export type Status = (typeof STATUSES)[number];

/**
 * place: the learner chooses where it stands. itself: it simply appears.
 * kind: a tree or flower that can be planted from then on. choice: an offer the
 * learner may take up. A place or a choice counts as had once it is taken.
 */
export const GIVES = ["place", "itself", "kind", "choice"] as const;
export type Gives = (typeof GIVES)[number];

/** What a learner does that a rule can count. */
export const COUNTS = {
	learned: "passages learned",
	recalled: "passages recalled from memory",
	read: "new lines read",
	own: "passages said in your own words",
	life: "passages used in daily life",
	fruit: "trees in fruit",
	evergreen: "evergreen trees",
	guides: "grammar guides finished",
	days: "days of practice in all",
	/** Each word of the grove has its three stones, or had them once. */
	wall: "groves whose wall is finished",
	/** The core passages matched with their tasks. It brings the gate. */
	tasks: "groves whose tasks are matched",
	/** A grove offers its quest once its core passages are learned. */
	quest: "grove quests done",
	recited: "groves recited in one sitting",
	answered: "visitors answered",
} as const;
export type CountId = keyof typeof COUNTS;
/** Counted once for each grove. */
export const countsPlaces = (count: CountId): count is "wall" | "tasks" | "quest" | "recited" =>
	["wall", "tasks", "quest", "recited"].includes(count);

export const DHAMMA_KINDS = ["trust", "conduct", "kindness", "mind", "wisdom"] as const;
export type DhammaKind = (typeof DHAMMA_KINDS)[number];
export const DEPTHS = { 1: "everyday", 2: "practice", 3: "deep" } as const;
export type Depth = keyof typeof DEPTHS;

export type CountNeed = {
	count: CountId;
	/**
	 * Which passages: those of this grove, its core ones, or any. A list names
	 * passages, or for "wall", "tasks", "quest" and "recited", places, or for "answered", the
	 * items that are visitors. Left out, it means "here". For "days" it is only
	 * ever "here", the days since the grove's first tree, or left out for all days.
	 */
	of?: "here" | "core" | "any" | string[];
	/** With "here" or "core", another grove than the learner's own. */
	at?: string;
	/** Only passages of this kind or depth. */
	dhamma?: DhammaKind;
	depth?: Depth;
	/** How often each passage was recalled. */
	times?: number;
	atLeast: number | "all";
};
export type ItemNeed = { item: string; daysAfter?: number };
/** Nothing is waiting to be recalled today. */
export type ClearNeed = { clear: true };
export type SimpleNeed = CountNeed | ItemNeed | ClearNeed;
/** One of these is enough. */
export type AnyNeed = { any: SimpleNeed[] };
export type Need = SimpleNeed | AnyNeed;

export type UnlockItem = {
	id: string;
	title: string;
	kind: ItemKind;
	status: Status;
	/** grove: earned again in each grove. all: earned once, then usable in every grove. */
	scope: "grove" | "all";
	/** Where it can be earned. Left out, in every grove. */
	places?: string[];
	gives: Gives;
	/** Items that are steps of one thing, such as the stream. */
	group?: string;
	/** All of these must hold. */
	needs: Need[];
	/** It is there only while its needs hold, like the deer. */
	while?: true;
	/** One plain sentence for the learner on how it is earned. */
	how: string;
	/** The grove that opens with it. */
	opens?: string;
	/** The passages that open with it. */
	passages?: string[];
	source?: { suttaId?: string; label: string; line?: string };
	/** For whoever plans the course. Learners never see it. */
	note?: string;
};

export type UnlockRules = {
	version: 1;
	places: { id: string; name: string }[];
	items: UnlockItem[];
};

export type Count = {
	done: number;
	of: number;
	/** False while the lessons this counts are still being written. */
	ready?: boolean;
};

/** What the rules ask about a learner. The grove answers from saved progress. */
export type LearnerFacts = {
	now: number;
	count(need: CountNeed, placeId: string): Count;
	/** When the learner got it, or null. */
	openedAt(itemId: string, placeId: string): number | null;
	/** When it was written down as earned, or null. Then it stays earned, whatever the rules say now. */
	earnedAt?(itemId: string, placeId: string): number | null;
	/** Nothing is waiting to be recalled today. */
	isClear(): boolean;
	/** Whole days between two times, by the learner's calendar. */
	daysBetween(from: number, to: number): number;
};

export type NeedProgress = Count & { need: Need; met: boolean };
/**
 * near: only the learner's own practice is left. far: something else must come
 * first. soon: part of it is still being written.
 */
export type UnlockState = { state: "open" | "near" | "far" | "soon"; progress: NeedProgress[] };

export const isAny = (need: Need): need is AnyNeed => "any" in need;
export const isItem = (need: Need): need is ItemNeed => "item" in need;
export const isCount = (need: Need): need is CountNeed => "count" in need;

export const itemsById = (rules: UnlockRules) => new Map(rules.items.map((item) => [item.id, item]));

/** Whether an item can be earned in this grove. */
export const belongsTo = (item: UnlockItem, placeId: string) =>
	!item.places || item.places.includes(placeId);

/** The name an earned item is kept under. What is earned again in each grove has the grove in it. */
export const keptAs = ({ id, scope }: UnlockItem, placeId: string) => (scope === "grove" ? `${placeId}/${id}` : id);

function measure(need: SimpleNeed, facts: LearnerFacts, placeId: string): NeedProgress {
	if (isItem(need)) {
		const at = facts.openedAt(need.item, placeId);
		const met = at !== null && facts.daysBetween(at, facts.now) >= (need.daysAfter ?? 0);
		return { need, done: met ? 1 : 0, of: 1, met };
	}
	if (!isCount(need)) {
		const met = facts.isClear();
		return { need, done: met ? 1 : 0, of: 1, met };
	}
	const count = facts.count(need, placeId);
	const of = need.atLeast === "all" ? count.of : need.atLeast;
	// An empty list is never "all of them".
	return { ...count, need, done: Math.min(count.done, of), of, met: of > 0 && count.done >= of };
}

function measureAny(need: AnyNeed, facts: LearnerFacts, placeId: string): NeedProgress {
	const tried = need.any.map((one) => measure(one, facts, placeId));
	const share = ({ done, of, ready }: NeedProgress) => (ready === false || !of ? -1 : done / of);
	const best = tried.find(({ met }) => met) ?? tried.sort((a, b) => share(b) - share(a))[0];
	return best ? { ...best, need } : { need, done: 0, of: 1, met: false };
}

/** How far a learner is from one item. What another grove gives is measured there. */
export function unlockState(
	rules: UnlockRules,
	item: UnlockItem,
	facts: LearnerFacts,
	here: string,
): UnlockState {
	const placeId = belongsTo(item, here) ? here : (item.places?.[0] ?? here);
	const progress = item.needs.map((need) =>
		isAny(need) ? measureAny(need, facts, placeId) : measure(need, facts, placeId),
	);
	const had = !item.while && (facts.openedAt(item.id, placeId) ?? facts.earnedAt?.(item.id, placeId) ?? null) !== null;
	const left = progress.filter(({ met }) => !met);
	const missing = (ids: string[]) => ids.some((id) => facts.openedAt(id, placeId) === null);
	const closed = missing(groveOf(rules, item));
	if (had || (!left.length && !closed)) return { state: "open", progress };
	if (left.some(({ ready }) => ready === false)) return { state: "soon", progress };
	const waits = (need: Need): boolean =>
		isAny(need) ? need.any.every(waits) : missing(neededBy(rules, need));
	return { state: closed || left.some(({ need }) => waits(need)) ? "far" : "near", progress };
}

/**
 * The items one need depends on: the item or visitors it names, the item that
 * opens a grove it counts in, or the item that opens a passage it lists.
 */
function neededBy(rules: UnlockRules, need: SimpleNeed): string[] {
	if (isItem(need)) return [need.item];
	if (!isCount(need)) return [];
	const listed = Array.isArray(need.of) ? need.of : [];
	if (need.count === "answered") return listed;
	const opener = (test: (item: UnlockItem) => boolean) => rules.items.filter(test).map(({ id }) => id);
	return opener(
		({ opens, passages }) =>
			(opens !== undefined && (opens === need.at || listed.includes(opens))) ||
			Boolean(passages?.some((id) => listed.includes(id))),
	);
}

/** The items an item needs first, directly. */
export function itemsNeeded(rules: UnlockRules, item: UnlockItem): string[] {
	const needs = item.needs.flatMap((need) => (isAny(need) ? need.any : [need]));
	return [...new Set([...needs.flatMap((need) => neededBy(rules, need)), ...groveOf(rules, item)])];
}

/** An item earned in one grove also waits for that grove, unless it is open from the start. */
const groveOf = (rules: UnlockRules, { places }: UnlockItem) =>
	places?.length === 1
		? rules.items.filter(({ opens, needs }) => opens === places[0] && needs.length).map(({ id }) => id)
		: [];

/** The items that need this one, directly. */
export const itemsOpened = (rules: UnlockRules, id: string) =>
	rules.items.filter((item) => itemsNeeded(rules, item).includes(id));

export type Problem = { itemId: string; text: string };

const isId = (value: unknown) => typeof value === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);

/** Rules nobody could ever finish, or that the grove could not read. */
export function findProblems(rules: UnlockRules): Problem[] {
	const problems: Problem[] = [];
	const byId = itemsById(rules);
	const places = new Set(rules.places.map(({ id }) => id));
	const seen = new Set<string>();
	for (const item of rules.items) {
		const add = (text: string) => problems.push({ itemId: item.id, text });
		if (!isId(item.id)) add("Its id may only have small letters, numbers and single dashes.");
		if (seen.has(item.id)) add("Another item has the same id.");
		seen.add(item.id);
		if (!item.title.trim()) add("It has no name.");
		if (!item.how.trim() && item.status !== "idea") add("It doesn’t tell the learner how it is earned.");
		for (const id of item.places ?? []) if (!places.has(id)) add(`There is no place “${id}”.`);
		if (item.places && !item.places.length) add("It belongs to no place, so nobody can earn it.");
		if (item.opens && !places.has(item.opens)) add(`There is no place “${item.opens}”.`);
		for (const need of item.needs) {
			if (isAny(need) && !need.any.length) add("An “any of these” rule is empty, so it can’t be met.");
			for (const one of isAny(need) ? need.any : [need]) {
				if (isCount(one)) {
					if (one.atLeast !== "all" && !(one.atLeast >= 1)) add("A number in its rules is below 1.");
					if (one.at && !places.has(one.at)) add(`There is no place “${one.at}”.`);
					if (Array.isArray(one.of)) {
						if (!one.of.length) add("A list in its rules is empty, so it can’t be met.");
						else if (one.atLeast !== "all" && one.atLeast > one.of.length)
							add(`It asks for ${one.atLeast} from a list of ${one.of.length}.`);
						if (one.count === "answered")
							for (const id of one.of) if (!byId.has(id)) add(`It needs “${id}”, which doesn’t exist.`);
						if (countsPlaces(one.count))
							for (const id of one.of) if (!places.has(id)) add(`There is no place “${id}”.`);
					}
				} else if (isItem(one)) {
					const first = byId.get(one.item);
					if (!first) add(`It needs “${one.item}”, which doesn’t exist.`);
					else {
						if (item.status !== "idea" && first.status === "idea")
							add(`It needs “${first.title}”, which is still only an idea.`);
						const { places: here } = item;
						if (first.scope === "grove" && here && first.places && !here.some((id) => first.places?.includes(id)))
							add(`It needs “${first.title}”, which is never in the same grove.`);
					}
				}
			}
		}
	}
	for (const loop of findLoops(rules)) {
		const names = loop.map((id) => byId.get(id)?.title ?? id).join(" → ");
		problems.push({ itemId: loop[0], text: `These wait for each other: ${names}.` });
	}
	return problems;
}

/**
 * Things in one grove with the very same rule, which would all come at once. A grove
 * or a passage may open together with others, because the learner then has a choice.
 */
export function findSharedQuests(rules: UnlockRules): UnlockItem[][] {
	const things = rules.items.filter(({ needs, opens, passages }) => needs.length && !opens && !passages);
	const inOneGrove = (a: UnlockItem, b: UnlockItem) => !a.places || !b.places || a.places.some((id) => belongsTo(b, id));
	const same = (a: UnlockItem, b: UnlockItem) => ruleKey(a.needs) === ruleKey(b.needs) && inOneGrove(a, b);
	const seen = new Set<UnlockItem>();
	return things.flatMap((item) => {
		if (seen.has(item)) return [];
		const together = things.filter((other) => other === item || same(item, other));
		for (const one of together) seen.add(one);
		return together.length > 1 ? [together] : [];
	});
}

/** The same text for the same rule, whatever the order it was written in. */
const ruleKey = (needs: Need[]): string =>
	needs
		.map((need) => {
			if (isAny(need)) return `any(${ruleKey(need.any)})`;
			if (!isCount(need)) return JSON.stringify(isItem(need) ? [need.item, need.daysAfter ?? 0] : ["clear"]);
			const { count, of = count === "days" ? "any" : "here", at, dhamma, depth, times = 1, atLeast } = need;
			return JSON.stringify([count, Array.isArray(of) ? [...of].sort() : of, at, dhamma, depth, times, atLeast]);
		})
		.sort()
		.join("&");

/** Items that wait for themselves. Each loop is given once. */
function findLoops(rules: UnlockRules): string[][] {
	const byId = itemsById(rules);
	const loops: string[][] = [];
	const done = new Set<string>();
	const walk = (id: string, path: string[]) => {
		const at = path.indexOf(id);
		if (at >= 0) {
			loops.push([...path.slice(at), id]);
			return;
		}
		const item = byId.get(id);
		if (!item || done.has(id)) return;
		for (const first of itemsNeeded(rules, item)) walk(first, [...path, id]);
		done.add(id);
	};
	for (const { id } of rules.items) walk(id, []);
	return loops;
}

/** Whether data from outside has the shape of the rules. Its sense is for findProblems. */
export function isUnlockRules(value: unknown): value is UnlockRules {
	const isObject = (one: unknown): one is Record<string, unknown> =>
		Boolean(one) && typeof one === "object" && !Array.isArray(one);
	const isText = (one: unknown) => typeof one === "string";
	const isTexts = (one: unknown) => Array.isArray(one) && one.every(isText);
	const isSimple = (need: unknown): boolean => {
		if (!isObject(need)) return false;
		if ("item" in need) return isText(need.item) && (need.daysAfter === undefined || typeof need.daysAfter === "number");
		if ("clear" in need) return need.clear === true;
		return (
			isText(need.count) &&
			Object.hasOwn(COUNTS, need.count as string) &&
			(need.atLeast === "all" || typeof need.atLeast === "number") &&
			(need.of === undefined || ["here", "core", "any"].includes(need.of as string) || isTexts(need.of)) &&
			(need.at === undefined || isText(need.at)) &&
			(need.dhamma === undefined || DHAMMA_KINDS.includes(need.dhamma as DhammaKind)) &&
			(need.depth === undefined || Object.hasOwn(DEPTHS, String(need.depth))) &&
			(need.times === undefined || typeof need.times === "number")
		);
	};
	const isNeed = (need: unknown) =>
		isObject(need) && "any" in need ? Array.isArray(need.any) && need.any.every(isSimple) : isSimple(need);
	const isEntry = (item: unknown) =>
		isObject(item) &&
		[item.id, item.title, item.how].every(isText) &&
		ITEM_KINDS.some(({ id }) => id === item.kind) &&
		STATUSES.includes(item.status as Status) &&
		GIVES.includes(item.gives as Gives) &&
		(item.scope === "grove" || item.scope === "all") &&
		(item.places === undefined || isTexts(item.places)) &&
		(item.passages === undefined || isTexts(item.passages)) &&
		[item.group, item.note, item.opens].every((one) => one === undefined || isText(one)) &&
		(item.while === undefined || item.while === true) &&
		(item.source === undefined || (isObject(item.source) && isText(item.source.label))) &&
		Array.isArray(item.needs) &&
		item.needs.every(isNeed);
	return (
		isObject(value) &&
		value.version === 1 &&
		Array.isArray(value.places) &&
		value.places.every((place) => isObject(place) && isText(place.id) && isText(place.name)) &&
		Array.isArray(value.items) &&
		value.items.every(isEntry)
	);
}

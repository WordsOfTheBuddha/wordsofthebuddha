/** The rules in plain words, for the planner. */
import { DEPTHS, countsPlaces, isAny, isCount, isItem, itemsById, type CountId, type CountNeed, type Need, type UnlockRules } from "../unlocks";

export type Passage = {
	id: string;
	title: string;
	source: string;
	place: string;
	kind: string;
	depth: number;
	core: boolean;
	/** The passages that taught the words it uses. */
	wordsFrom: string[];
	/** The grammar guides it rests on. */
	guides: string[];
};

/** The start of a rule in the editor, before its number. */
export const ACTIONS: Record<CountId, string> = {
	learned: "Learn passages",
	recalled: "Recall passages from memory",
	read: "Read new lines",
	own: "Explain passages in their own words",
	life: "Use passages in daily life",
	fruit: "Have trees in fruit",
	evergreen: "Make trees evergreen",
	guides: "Finish grammar guides",
	days: "Practise on days",
	wall: "Finish a grove’s wall of stones",
	tasks: "Match a grove’s teachings with their tasks",
	quest: "Finish a grove’s quest",
	recited: "Recite a grove in one sitting",
	answered: "Answer visitors",
};

/** What a count can be narrowed by. The rest are the same wherever the learner is. */
export const countsPassages = (count: CountId) =>
	["learned", "recalled", "read", "own", "life", "fruit", "evergreen"].includes(count);

function listed(names: string[], all: boolean): string {
	const word = all ? " and " : " or ";
	return names.length < 3 ? names.join(word) : `${names.slice(0, -1).join(", ")}${word}${names.at(-1)}`;
}

export type Names = { rules: UnlockRules; passages: Map<string, Passage> };

const TIMES: Record<number, string> = { 2: " twice", 3: " three times" };

function describeCount(need: CountNeed, { rules, passages }: Names): string {
	const { count, of, atLeast, dhamma, depth, times = 1 } = need;
	const placeName = (id: string) => rules.places.find((place) => place.id === id)?.name ?? id;
	const all = atLeast === "all";
	const one = atLeast === 1;
	if (countsPlaces(count)) {
		const places = Array.isArray(of) ? (of.length > 3 ? `${of.length} groves` : listed(of.map(placeName), all)) : of === "any" ? (one ? "any grove" : `${atLeast} groves`) : need.at ? placeName(need.at) : "this grove";
		if (count === "wall") return `Finish the wall of ${places}`;
		if (count === "tasks") return `Match the tasks of ${places}`;
		return count === "quest" ? `Finish the quest of ${places}` : `Recite ${places} in one sitting`;
	}
	if (count === "days") return `Practise on ${one ? "1 day" : `${atLeast} days`}${of === "here" ? " in this grove" : ""}`;
	if (count === "guides") return `Finish ${one ? "a grammar guide" : `${atLeast} grammar guides`}`;
	if (count === "answered" && Array.isArray(of)) {
		const byId = itemsById(rules);
		return `Answer ${listed(of.map((id) => `“${byId.get(id)?.title ?? id}”`), all)}`;
	}
	if (count === "answered") return `Answer ${one ? "a visitor" : `${atLeast} visitors`}`;
	const where = need.at ? ` of ${placeName(need.at)}` : of === "any" ? " in any grove" : "";
	const sort = [depth ? DEPTHS[depth] : "", dhamma ?? "", of === "core" ? "core" : ""].filter(Boolean).join(" ");
	const things = (single: string, plural: string) => {
		if (Array.isArray(of)) return listed(of.map((id) => `“${passages.get(id)?.title ?? id}”`), all);
		return `${all ? "every" : atLeast} ${sort ? `${sort} ` : ""}${all || one ? single : plural}${where}`;
	};
	const what = things("passage", "passages");
	return {
		learned: `Learn ${what}`,
		recalled: `Recall ${what}${times > 1 ? (TIMES[times] ?? ` ${times} times`) : ""}`,
		read: `Read ${things("new line", "new lines")}`,
		own: `Explain ${what} in their own words`,
		life: `Use ${what} in daily life`,
		fruit: `Have ${things("tree", "trees")} in fruit`,
		evergreen: `Make ${things("tree", "trees")} evergreen`,
	}[count];
}

export function describeNeed(need: Need, names: Names): string {
	if (isAny(need)) {
		if (!need.any.length) return "Any of these (none yet)";
		const [first, ...rest] = need.any.map((one) => describeNeed(one, names));
		return listed([first, ...rest.map((text) => text.replace(/^After /, ""))], false);
	}
	if (isItem(need)) {
		const title = itemsById(names.rules).get(need.item)?.title ?? need.item;
		const { daysAfter } = need;
		return `${daysAfter ? `${daysAfter === 1 ? "A day" : `${daysAfter} days`} after` : "After"} “${title}”`;
	}
	return isCount(need) ? describeCount(need, names) : "Nothing left to recall today";
}

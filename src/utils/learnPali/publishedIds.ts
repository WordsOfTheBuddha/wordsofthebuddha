/**
 * Every id that learners' progress may be saved under. Once published, an id stays in
 * src/data/learnPali/publishedIds.json for good: the course still has it, or
 * renamedIds.json says what it is called now, or `retired` says why it is gone.
 * `yarn course:ids` adds new ones. A grove that is still a draft is not in PLACES, so
 * its ids join when it is released.
 */
import { SEEDS } from "../../data/learnPali";
import { GRAMMAR_GUIDES } from "../../data/learnPali/grammar";
import { PLACES } from "../../data/learnPali/places";
import { QUESTS } from "../../data/learnPali/quests";
import { questItems } from "./parts";
import { READINGS } from "../../data/learnPali/readings";
import { isRecorded } from "./earned";
import { THINGS, TREE_KINDS } from "./groveState";
import { UNLOCKS } from "./groveUnlocks";
import { presentId, type IdKind, type RenamedIds } from "./renamedIds";

export type PublishedIds = {
	published: Record<IdKind, string[]>;
	/** By kind and id, with the reason. Its progress stays saved, but nothing shows it. */
	retired: Partial<Record<IdKind, Record<string, string>>>;
};

/** Which ids the course has today. Things and kinds of tree are items too. */
export function idsToday(): Record<IdKind, string[]> {
	const ids: Record<IdKind, string[]> = {
		passages: SEEDS.map(({ id }) => id),
		parts: SEEDS.flatMap(({ id, parts = [] }) => parts.map((part) => `${id}/${part.id}`)),
		answers: [
			...SEEDS.flatMap(({ ownWords, dailyLife = [] }) => [ownWords, ...dailyLife].flatMap((one) => (one?.kind === "own" ? one.id : []))),
			...Object.values(QUESTS).flatMap((quest) => questItems(quest).flatMap(({ kind, id }) => (kind === "own" ? id : []))),
		],
		groves: PLACES.map(({ id }) => id),
		guides: GRAMMAR_GUIDES.map(({ id }) => id),
		rules: GRAMMAR_GUIDES.flatMap(({ rules }) => rules.map(({ id }) => id)),
		readings: READINGS.map(({ id }) => id),
		items: [
			...UNLOCKS.items.filter(isRecorded).map(({ id }) => id),
			...Object.keys(THINGS),
			...TREE_KINDS.map(({ id }) => `tree-${id}`),
		],
	};
	for (const [kind, list] of Object.entries(ids)) ids[kind as IdKind] = [...new Set(list)].sort();
	return ids;
}

/** What is wrong with the lists, in words that say how to mend it. */
export function idProblems(
	{ published, retired }: PublishedIds,
	renamed: RenamedIds,
	today: Record<IdKind, string[]> = idsToday(),
): string[] {
	const problems: string[] = [];
	for (const kind of Object.keys(today) as IdKind[]) {
		const [has, was] = [new Set(today[kind]), new Set(published[kind])];
		for (const id of has) if (!was.has(id)) problems.push(`${kind}: “${id}” is new. Run yarn course:ids to add it.`);
		for (const id of was) {
			if (has.has(id) || retired[kind]?.[id]) continue;
			const moved = kind === "parts" ? movedPart(renamed, id) : presentId(renamed[kind], id);
			if (moved === id)
				problems.push(`${kind}: “${id}” was published and is gone. Give its new id in renamedIds.json, or the reason under “retired” in publishedIds.json.`);
			else if (!has.has(moved)) problems.push(`${kind}: “${id}” became “${moved}”, which doesn’t exist.`);
		}
		for (const id of Object.keys(renamed[kind])) if (has.has(id)) problems.push(`${kind}: “${id}” was renamed, but the course still has it.`);
	}
	return problems;
}

/** A part's id also changes when its passage gets a new one. */
function movedPart(renamed: RenamedIds, id: string): string {
	const [passage, part] = id.split("/");
	const now = presentId(renamed.passages, passage);
	return `${now}/${presentId(renamed.parts, `${now}/${part}`).split("/").pop()}`;
}

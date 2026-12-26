/**
 * Moves saved progress from an old id to the new one. The ids are in
 * src/data/learnPali/renamedIds.json, by kind: { "passages": { "old-id": "new-id" } }.
 * Parts are written with the present id of their passage: { "parts": { "passage/old": "new" } }.
 */
import renamed from "../../data/learnPali/renamedIds.json";
import { fillIn, isPlain, type Extra } from "./unrecognized";

export type IdKind = keyof typeof renamed;
export type RenamedIds = Record<IdKind, Record<string, string>>;
export const RENAMED: RenamedIds = renamed;

/** The present id, also after several changes. */
export function presentId(ids: Record<string, string>, id: string): string {
	let now = id;
	for (let i = 0; Object.hasOwn(ids, now) && i < 20; i++) now = ids[now];
	return now;
}

function moveKeys(map: unknown, move: (key: string) => string): unknown {
	if (!isPlain(map) || Object.keys(map).every((key) => move(key) === key)) return map;
	const out: Extra = {};
	// What is saved under the new id already comes first.
	for (const key of Object.keys(map).sort((a, b) => Number(move(a) !== a) - Number(move(b) !== b))) {
		out[move(key)] = fillIn(out[move(key)], map[key]);
	}
	return out;
}

const mapValues = (map: unknown, change: (value: unknown, key: string) => unknown): unknown =>
	isPlain(map) ? Object.fromEntries(Object.entries(map).map(([key, value]) => [key, change(value, key)])) : map;

/** Saved progress with every old id replaced. */
export function withPresentIds(raw: Extra, ids: RenamedIds = RENAMED): Extra {
	if (Object.values(ids).every((one) => !Object.keys(one).length)) return raw;
	const to = (kind: IdKind) => (id: string) => presentId(ids[kind], id);
	const item = to("items");
	const place = to("groves");
	/** "hut" or "hut#2". */
	const thing = (key: string) => {
		const [id, ...number] = key.split("#");
		return [item(id), ...number].join("#");
	};
	/** "seat", or "deer-park/gate". */
	const kept = (key: string) => {
		const [id, placeId] = key.split("/").reverse();
		return placeId === undefined ? item(id) : `${place(placeId)}/${item(id)}`;
	};
	const out: Extra = { ...raw };
	const change = (key: string, value: unknown) => {
		if (value !== undefined) out[key] = value;
	};
	change(
		"seeds",
		mapValues(moveKeys(raw.seeds, to("passages")), (seed, id) =>
			isPlain(seed) && seed.parts
				? { ...seed, parts: moveKeys(seed.parts, (part) => presentId(ids.parts, `${id}/${part}`).split("/").pop() ?? part) }
				: seed,
		),
	);
	change("grammarGuides", moveKeys(raw.grammarGuides, to("guides")));
	change("grammarRules", moveKeys(raw.grammarRules, to("rules")));
	change("readings", moveKeys(raw.readings, to("readings")));
	change("words", moveKeys(raw.words, to("answers")));
	if (isPlain(raw.grove)) {
		const grove: Extra = { ...raw.grove };
		for (const name of ["things", "ground", "recited", "slipped", "tasks", "quests", "gates", "wild"]) {
			if (grove[name]) grove[name] = moveKeys(grove[name], place);
		}
		if (grove.things) grove.things = mapValues(grove.things, (things) => moveKeys(things, thing));
		if (grove.kept) grove.kept = moveKeys(grove.kept, kept);
		if (grove.trees) {
			grove.trees = mapValues(moveKeys(grove.trees, to("passages")), (tree) =>
				isPlain(tree) && typeof tree.kind === "string" ? { ...tree, kind: item(`tree-${tree.kind}`).replace(/^tree-/, "") } : tree,
			);
		}
		out.grove = grove;
	}
	return out;
}

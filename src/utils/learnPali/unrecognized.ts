/**
 * Saved progress that this version of the course doesn't know, such as a passage that a
 * newer version added. It is set aside under `unrecognized`, in the places it had, so
 * that nothing shows it or counts it. Every load puts it back first, and what the
 * course knows by then is progress again.
 */
export type Extra = { [key: string]: unknown };

/**
 * What the course knows of one level of saved progress: named fields, or entries by id.
 * null: known, with nothing below it to look at. undefined: not known, so it is set aside.
 */
export type Shape =
	| { fields: Record<string, Shape | null> }
	| { entries: (id: string, value: unknown) => Shape | null | undefined };

/** The most that is set aside, in characters of JSON. All 111 planned passages with their words need less. */
export const MOST_EXTRA = 300_000;
const MOST_TEXT = 1200;
const MOST_ITEMS = 1000;
const MOST_DEPTH = 8;

export const isPlain = (value: unknown): value is Extra =>
	Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** The database keeps names like __this__ for itself. */
const isName = (key: string) => key.length > 0 && key.length <= 100 && !key.startsWith("__");

/** Only plain data that every store can hold, or undefined. */
function plain(value: unknown, depth = 0): unknown {
	if (value === null || typeof value === "boolean") return value;
	if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
	if (typeof value === "string") return value.slice(0, MOST_TEXT);
	if (depth >= MOST_DEPTH) return undefined;
	if (Array.isArray(value)) {
		// The database refuses a list directly inside a list.
		return value.slice(0, MOST_ITEMS).flatMap((one) => (Array.isArray(one) ? [] : (plain(one, depth + 1) ?? [])));
	}
	if (!isPlain(value)) return undefined;
	const out: Extra = {};
	for (const [key, one] of Object.entries(value)) {
		const clean = isName(key) ? plain(one, depth + 1) : undefined;
		if (clean !== undefined) out[key] = clean;
	}
	return Object.keys(out).length ? out : undefined;
}

/** As many entries as there is room for. */
function fit(value: Extra, room: number): { kept: Extra; left: number } {
	const kept: Extra = {};
	let left = room;
	for (const [key, one] of Object.entries(value)) {
		const size = key.length + 4 + JSON.stringify(one).length;
		if (size <= left) {
			kept[key] = one;
			left -= size;
		} else if (isPlain(one)) {
			const part = fit(one, left - key.length - 6);
			if (Object.keys(part.kept).length) {
				kept[key] = part.kept;
				left = part.left;
			}
		}
	}
	return { kept, left };
}

function unknownIn(raw: unknown, shape: Shape): Extra | undefined {
	if (!isPlain(raw)) return undefined;
	const out: Extra = {};
	for (const [key, value] of Object.entries(raw)) {
		const known =
			"fields" in shape ? (Object.hasOwn(shape.fields, key) ? shape.fields[key] : undefined) : shape.entries(key, value);
		const extra = known === undefined ? value : known && unknownIn(value, known);
		if (extra !== undefined && extra !== null) out[key] = extra;
	}
	return Object.keys(out).length ? out : undefined;
}

/** What to set aside of saved progress, or undefined when the course knows all of it. */
export function setAside(raw: unknown, shape: Shape): Extra | undefined {
	const clean = plain(unknownIn(raw, shape));
	if (!isPlain(clean)) return undefined;
	const { kept } = fit(clean, MOST_EXTRA);
	return Object.keys(kept).length ? kept : undefined;
}

const isTexts = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every((one) => typeof one === "string");

/** Adds what is missing. What is there already stays as it is. */
export function fillIn(into: unknown, extra: unknown): unknown {
	if (into === undefined) return extra;
	if (isTexts(into) && isTexts(extra)) return [...new Set([...into, ...extra])];
	if (!isPlain(into) || !isPlain(extra)) return into;
	const out: Extra = { ...into };
	for (const [key, value] of Object.entries(extra)) {
		if (isName(key)) out[key] = fillIn(Object.hasOwn(out, key) ? out[key] : undefined, value);
	}
	return out;
}

/** The latest moment named in a record, to tell which of two was used last. */
function lastTime(value: unknown): number {
	if (typeof value === "number") return value > 1e12 && value < 1e13 ? value : 0;
	return value && typeof value === "object" ? Math.max(0, ...Object.values(value).map(lastTime)) : 0;
}

/**
 * Joins what two devices set aside. Where both have the same record, the one used last
 * is right, and only what it lacks comes from the other.
 */
export function mergeExtra(a: Extra | undefined, b: Extra | undefined): Extra | undefined {
	if (!a || !b) return a ?? b;
	const isRecord = [a, b].some((one) => Object.values(one).some((value) => typeof value === "number"));
	if (isRecord) return (lastTime(b) > lastTime(a) ? fillIn(b, a) : fillIn(a, b)) as Extra;
	const out: Extra = { ...a };
	for (const [key, value] of Object.entries(b)) {
		const mine = out[key];
		out[key] = isPlain(mine) && isPlain(value) ? mergeExtra(mine, value) : fillIn(mine, value);
	}
	return out;
}

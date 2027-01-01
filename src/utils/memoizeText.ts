/**
 * Remember what a pure function returned for each text. The generators ask the
 * same questions of the same paragraphs thousands of times. The store empties
 * itself at `limit` texts, so it stays small on a long-running server.
 * Results are shared between callers: don't change them.
 */
export function memoizeText<T>(
	fn: (text: string) => T,
	limit = 50_000,
): (text: string) => T {
	const known = new Map<string, T>();
	return (text) => {
		const found = known.get(text);
		if (found !== undefined) return found;
		const result = fn(text);
		if (known.size >= limit) known.clear();
		known.set(text, result);
		return result;
	};
}

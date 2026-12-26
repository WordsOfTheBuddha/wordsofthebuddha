/** Text matching for the discourse list on `/on/{slug}` pages. */

export function normalizeFilterText(value: string | undefined | null): string {
	return (
		value
			?.toLowerCase()
			.normalize("NFD")
			.replace(/[\u0300-\u036f]/g, "") || ""
	);
}

/** `sn12.2` and `SN 12.2` find the same row. */
export function rowMatchesFilter(text: string, id: string, filter: string): boolean {
	const query = normalizeFilterText(filter).replace(/\s+/g, " ").trim();
	if (!query) return true;
	const compact = query.replace(/\s/g, "");
	if (/^[a-z]+[\d.\-]*$/.test(compact) && /\d/.test(compact)) {
		const next = id.charAt(compact.length);
		// `sn1` finds SN 1.1, not SN 12.2.
		if (id.startsWith(compact)) return !/\d/.test(next);
	}
	return normalizeFilterText(text).replace(/\s+/g, " ").includes(query);
}

/** The learner's own choices about the grove. Kept apart from the learning record. */
export const SEEDS = [
	{ id: "bodhi", name: "Bodhi" },
	{ id: "mango", name: "Mango" },
	{ id: "sal", name: "Sal" },
] as const;

export type SeedId = (typeof SEEDS)[number]["id"];
export type SitKind = "sala" | "seat";

export type GroveChoices = {
	version: 1;
	tree?: SeedId;
	spot: number;
	sit?: SitKind;
	/** The elephant visit already shown, so its animation plays once. */
	seenVisit?: number;
};

export function parseChoices(raw: string | null): GroveChoices {
	const fresh: GroveChoices = { version: 1, spot: 1 };
	try {
		const data = JSON.parse(raw ?? "null");
		return data?.version === 1 ? { ...fresh, ...data } : fresh;
	} catch {
		return fresh;
	}
}

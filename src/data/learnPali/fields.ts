import type { LearnPaliField } from "./types";

/** The pilot field. Six seeds, twenty-four questions. */
export const FIELD_DUKKHA: LearnPaliField = {
	id: "dukkha",
	order: 1,
	title: "Dukkha",
	paliTitle: "Dukkha",
	tagline: "The truth of suffering, its arising, its ending, and the path",
	description:
		"Start with the Buddha’s first discourse. Six short passages from SN 56.11, SN 22.59, and the Dhammapada open the first noble truth and the way it is seen through.",
	seedIds: [
		"dukkha-in-brief",
		"craving-arising",
		"cessation-truth",
		"eightfold-path",
		"aggregates-not-self",
		"three-characteristics",
	],
};

export const FIELDS: LearnPaliField[] = [FIELD_DUKKHA];

/**
 * The default path has four fields, one for each noble truth.
 * Only Field 1 is part of the pilot; the others show what comes next.
 */
export const PATH_FIELDS: Array<{
	id: string;
	order: number;
	title: string;
	paliTitle: string;
	truth: string;
	status: "pilot" | "planned";
	fieldId?: string;
}> = [
	{
		id: "dukkha",
		order: 1,
		title: "Dukkha",
		paliTitle: "Dukkha",
		truth: "The noble truth of suffering",
		status: "pilot",
		fieldId: "dukkha",
	},
	{
		id: "samudaya",
		order: 2,
		title: "Samudaya",
		paliTitle: "Dukkhasamudaya",
		truth: "The noble truth of the arising of suffering",
		status: "planned",
	},
	{
		id: "nirodha",
		order: 3,
		title: "Nirodha",
		paliTitle: "Dukkhanirodha",
		truth: "The noble truth of the cessation of suffering",
		status: "planned",
	},
	{
		id: "magga",
		order: 4,
		title: "Magga",
		paliTitle: "Dukkhanirodhagāminī paṭipadā",
		truth: "The noble truth of the path",
		status: "planned",
	},
];

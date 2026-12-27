/**
 * Person pages that moved: the old /on/ slug and the slug that holds the
 * person now. Add a line when a `character` label changes in a way that
 * changes its slug, so links and bookmarks keep working. When nobody takes
 * the place of a removed card, point it at the persons list with "".
 */
export const personRedirects: Record<string, string> = {
	// Words from the Pāli that had been read as names
	ayanhi: "poor-man-reborn-among-the-gods",
	nam: "old-brahmin-put-out-by-his-sons",
	nama: "tayana",
	"yathadhotena-pattena-pancasala": "people-of-pancasala",
	// Second cards of the nuns, and of one god, in SN 5 and SN 2.30
	"maro-papima-begabbharim": "vegabbhari",
	"maro-papima-cala": "cala",
	"maro-papima-selaya": "sela",
	"maro-papima-sisupacala": "sisupacala",
	"maro-papima-somaya": "soma",
	"maro-papima-upacala": "upacala",
	"maro-papima-uppalavannaya": "uppalavanna",
	"maro-papima-vijayaya": "vijaya",
	// One person under two names
	"kassapa-buddha": "buddha-kassapa",
	kimbila: "kimila",
	kotthika: "mahakotthika",
	mantaniputta: "punna-mantaniputta",
	moggallana: "mahamoggallana",
	"pancasikha-gandhabbadevaputta": "heavenly-musician-pancasikha",
	"paveyyaka-malla": "mallas-of-pava",
	sanankumara: "brahma-sanankumara",
	"sunakkhatta-the-licchavi": "sunakkhatta-son-of-the-licchavis",
	upaka: "upaka-the-ajivaka",
	// Names in their dictionary form
	ciraya: "cira",
	sukkaya: "sukka",
};

/** Where an old person slug lives now, or undefined when it never moved. */
export function movedPersonPath(slug: string): string | undefined {
	const target = Object.hasOwn(personRedirects, slug)
		? personRedirects[slug]
		: undefined;
	if (target === undefined) return undefined;
	return target ? `/on/${target}` : "/person";
}

/** For Astro's `redirects`: /on/<old slug> to the page that has the person. */
export const personPageRedirects: Record<string, string> = Object.fromEntries(
	Object.keys(personRedirects).map((slug) => [
		`/on/${slug}`,
		movedPersonPath(slug) as string,
	]),
);

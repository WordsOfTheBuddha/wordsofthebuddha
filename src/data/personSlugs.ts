/**
 * Persons who share a name with an unrelated Pāli word. The word has the short
 * address (`/on/citta` is the mind), and the person has a fuller one. Each page
 * links to the other.
 *
 * To give a name back to the person, delete its line and regenerate.
 */
export const personSlugs: Record<string, string> = {
	bodhi: "prince-bodhi",
	cala: "bhikkhuni-cala",
	canda: "headman-canda",
	citta: "citta-the-householder",
	kali: "laywoman-kali",
	kappa: "venerable-kappa",
	khema: "bhikkhuni-khema",
	lakkhana: "venerable-lakkhana",
	magadha: "deity-magadha",
	punna: "venerable-punna",
	purana: "layman-purana",
	saddha: "venerable-saddha",
	samiddhi: "venerable-samiddhi",
	sankha: "king-sankha",
	santusita: "deity-santusita",
	sati: "bhikkhu-sati",
	siva: "deity-siva",
	subha: "young-brahmin-subha",
	sumana: "venerable-sumana",
	uttara: "venerable-uttara",
	yasa: "yasa-the-merchants-son",
};

/** Hand-written notes stay under the short name, so a person can move freely. */
export function curationOfPerson<T>(
	curations: Record<string, T>,
	slug: string,
): T | undefined {
	if (Object.hasOwn(curations, slug)) return curations[slug];
	const short = Object.keys(personSlugs).find((name) => personSlugs[name] === slug);
	return short ? curations[short] : undefined;
}

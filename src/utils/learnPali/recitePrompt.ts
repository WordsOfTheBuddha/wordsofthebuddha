/** What Gemini is asked to do with a recording. Shared by the website and the Reddit app. */
const RULES = [
	"Write exactly what is said, in Roman letters, in the order it is said, from the first sound to the last.",
	"Do not translate. If words are left out, repeated, changed, or put in another order, write only what is actually said. If the person stops early, stop there.",
	"If a stretch is unclear, write your best guess at its sounds. If there is no speech, return an empty string.",
];

export function promptFor(passage: string | null): string {
	if (!passage) return ["This is one person reciting in Pāli, perhaps a learner with an accent.", ...RULES].join("\n");
	return [
		"This is a learner reciting a Pāli passage from memory. They may have an accent, and they may chant it.",
		"The passage they are trying to recite is below. Use it only to recognise and spell the words that you do hear.",
		"The learner wants to find out what they forgot. Writing a word that they did not say hides the mistake from them, so never fill in from the passage.",
		...RULES,
		"",
		"<passage>",
		passage,
		"</passage>",
	].join("\n");
}

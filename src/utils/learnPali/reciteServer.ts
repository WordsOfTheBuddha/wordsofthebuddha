import { getGeminiApiKey } from "../gemini";

/**
 * Writes down a recording of someone reciting Pāli.
 *
 * Knowing the passage helps the model with the words, but it can also tempt it
 * to write the passage rather than what was said. So it only writes down what
 * it hears, and recite.ts does the comparing.
 *
 * In two trials of 28 computer-voiced clips (December 2026), Gemini 3.8 Flash
 * told the passage caught every skipped word and 11 of 12 changed words, with
 * no false marks. Gemini Helium caught as many only with full thinking, which
 * took longer and cost about five times as much. With less thinking, Helium and
 * 3.5 Flash-Lite filled in words that were not said.
 *
 * On Google's free tier, recordings may be heard by people and used to improve
 * Google's products, so reciter.ts says so before a recording is sent.
 */
export const RECITE_MODEL = "gemini-3.8-flash";

const RULES = [
	"Write exactly what is said, in Roman letters, in the order it is said, from the first sound to the last.",
	"Do not translate. If words are left out, repeated, changed, or put in another order, write only what is actually said. If the person stops early, stop there.",
	"If a stretch is unclear, write your best guess at its sounds. If there is no speech, return an empty string.",
];

function promptFor(passage: string | null): string {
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

/** Google's own limit for the key is used up, for this minute or for today. */
export class GoogleLimitReached extends Error {}

export type Written = { heard: string; model: string; tokens?: { input: number; output: number } };

export async function writeDown(
	audio: { base64: string; mimeType: string },
	{ passage = null, model = RECITE_MODEL, thinking, signal }: { passage?: string | null; model?: string; thinking?: "low"; signal?: AbortSignal } = {},
): Promise<Written> {
	const key = getGeminiApiKey();
	if (!key) throw new Error("GEMINI_API_KEY is not set");
	const response = await fetch(
		`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json", "x-goog-api-key": key },
			signal,
			body: JSON.stringify({
				systemInstruction: { parts: [{ text: promptFor(passage) }] },
				contents: [
					{ role: "user", parts: [{ inlineData: { mimeType: audio.mimeType, data: audio.base64 } }] },
				],
				generationConfig: {
					temperature: 0,
					maxOutputTokens: 8192,
					...(thinking && { thinkingConfig: { thinkingLevel: thinking } }),
					responseMimeType: "application/json",
					responseSchema: {
						type: "OBJECT",
						properties: { heard: { type: "STRING" } },
						required: ["heard"],
					},
				},
			}),
		},
	);
	const payload = (await response.json()) as {
		error?: { message?: string };
		candidates?: { content?: { parts?: { text?: string }[] } }[];
		usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
	};
	if (response.status === 429) throw new GoogleLimitReached(payload.error?.message ?? "Gemini answered 429");
	if (!response.ok) throw new Error(payload.error?.message ?? `Gemini answered ${response.status}`);
	const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
	let heard = "";
	try {
		heard = String((JSON.parse(text) as { heard?: unknown }).heard ?? "");
	} catch {
		throw new Error("The reply was cut short");
	}
	const usage = payload.usageMetadata;
	return {
		heard,
		model,
		tokens: usage && {
			input: usage.promptTokenCount ?? 0,
			output: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
		},
	};
}

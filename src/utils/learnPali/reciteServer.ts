import { OPENROUTER_SITE_NAME, OPENROUTER_SITE_URL, getOpenRouterApiKey } from "../openrouter";

/**
 * Writes down a recording of someone reciting Pāli.
 *
 * Knowing the passage helps the model with the words, but it can also tempt it
 * to write the passage rather than what was said. So it only writes down what
 * it hears, and recite.ts does the comparing.
 *
 * Tried with 42 deliberate mistakes in one short line, in six computer voices
 * (December 2026), and compared with recite.ts: Gemini Helium with little
 * thinking noticed 36, and 3.8 Flash noticed 28. Each marked one of six correct
 * recitations. Changed endings (dukkho for dukkhā) are the hardest to notice.
 *
 * It goes through OpenRouter to the one host of Helium there that keeps nothing
 * (Google Vertex, December 2026). “zdr” makes OpenRouter refuse any other, so
 * what reciter.ts and the privacy page say stays true.
 */
export const RECITE_MODEL = "google/gemini-helium";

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

/** The limit for the key is reached, or its credit is used up. */
export class LimitReached extends Error {}

export type Written = { heard: string; model: string; tokens: { input: number; output: number }; cost?: number };

export async function writeDown(
	audio: { base64: string; mimeType: string },
	{ passage = null, model = RECITE_MODEL, thinking = "low", signal }: { passage?: string | null; model?: string; thinking?: "low"; signal?: AbortSignal } = {},
): Promise<Written> {
	const key = getOpenRouterApiKey();
	if (!key) throw new Error("OPENROUTER_API_KEY is not set");
	const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${key}`,
			"HTTP-Referer": OPENROUTER_SITE_URL,
			"X-Title": OPENROUTER_SITE_NAME,
		},
		signal,
		body: JSON.stringify({
			model,
			provider: { zdr: true, data_collection: "deny" },
			reasoning: { effort: thinking },
			temperature: 0,
			max_tokens: 8192,
			messages: [
				{ role: "system", content: promptFor(passage) },
				{ role: "user", content: [{ type: "input_audio", input_audio: { data: audio.base64, format: audio.mimeType.replace(/^audio\/(x-)?/, "") } }] },
			],
			response_format: {
				type: "json_schema",
				json_schema: {
					name: "recitation",
					strict: true,
					schema: { type: "object", properties: { heard: { type: "string" } }, required: ["heard"], additionalProperties: false },
				},
			},
		}),
	});
	const payload = (await response.json()) as {
		error?: { message?: string; code?: number };
		choices?: { message?: { content?: string }; error?: { message?: string; code?: number } }[];
		usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
	};
	// A host can also fail after the answer has begun with “200 OK”.
	const failed = payload.error ?? payload.choices?.[0]?.error;
	if (!response.ok || failed) {
		const status = failed?.code ?? response.status;
		const message = failed?.message ?? `OpenRouter answered ${status}`;
		throw status === 402 || status === 429 ? new LimitReached(message) : new Error(message);
	}
	let heard = "";
	try {
		heard = String((JSON.parse(payload.choices?.[0]?.message?.content ?? "") as { heard?: unknown }).heard ?? "");
	} catch {
		throw new Error("The reply was cut short");
	}
	const { prompt_tokens: input = 0, completion_tokens: output = 0, cost } = payload.usage ?? {};
	return { heard, model, tokens: { input, output }, cost };
}

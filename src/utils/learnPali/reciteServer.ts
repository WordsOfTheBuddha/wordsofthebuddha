import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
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
 * It goes through OpenRouter to Google Vertex. “zdr” and “data_collection” make
 * OpenRouter refuse hosts that keep everything or train on it. Since October
 * 2026, Google may still keep what its safety check flags, for up to 90 days
 * (openrouter.ai/docs/guides/features/zdr). reciteLimit.ts and the privacy page
 * say so to learners, and have to stay true.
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

/** No connection was made, so nothing was sent and nothing was charged. */
export class NotReached extends Error {}

const ADDRESS = "https://openrouter.ai/api/v1/chat/completions";
/** How long the second try waits for each of the host's internet addresses, in milliseconds. */
const PATIENCE = 2_000;

/** Whether a request failed before anything could be sent. */
function neverConnected(error: unknown): boolean {
	type Cause = { code?: string; syscall?: string; errors?: Cause[] };
	const cause = (error as { cause?: Cause } | null)?.cause;
	if (!cause) return false;
	return (cause.errors ?? [cause]).every(({ code, syscall }) => code === "UND_ERR_CONNECT_TIMEOUT" || syscall === "connect" || syscall === "getaddrinfo");
}

/** Sends the request, and tries once more if there was no connection. */
async function send(request: RequestInit): Promise<Response> {
	try {
		return await fetch(ADDRESS, request);
	} catch (error) {
		if (!neverConnected(error) || request.signal?.aborted) throw error;
		console.warn("[recite] no connection, trying once more:", (error as Error).cause);
	}
	// Node gives each address a quarter of a second, and then waits for the last one only.
	// On a slow line that passes over the good ones and can end at one that never answers.
	setDefaultAutoSelectFamilyAttemptTimeout(PATIENCE);
	try {
		return await fetch(ADDRESS, request);
	} catch (error) {
		throw neverConnected(error) ? new NotReached("OpenRouter could not be reached", { cause: error }) : error;
	}
}

export type Written = { heard: string; model: string; tokens: { input: number; output: number }; cost?: number };

export async function writeDown(
	audio: { base64: string; mimeType: string },
	{ passage = null, model = RECITE_MODEL, thinking = "low", signal }: { passage?: string | null; model?: string; thinking?: "low"; signal?: AbortSignal } = {},
): Promise<Written> {
	const key = getOpenRouterApiKey();
	if (!key) throw new Error("OPENROUTER_API_KEY is not set");
	const response = await send({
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

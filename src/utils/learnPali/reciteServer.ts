import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { promptFor } from "./recitePrompt";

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
 * It goes straight to Google, on a paid key. Google doesn't train on what paid keys
 * send, but keeps all of it for 55 days to look for misuse
 * (ai.google.dev/gemini-api/docs/usage-policies). reciteLimit.ts and the privacy page
 * say so to learners, and have to stay true. A free key would be trained on.
 */
export const RECITE_MODEL = "gemini-helium";

/** The course has a key of its own, so that Ask, which uses GEMINI_API_KEY, can't use up its credit. */
export const reciteKey = (): string | undefined => (process.env.LEARN_GEMINI_API_KEY ?? import.meta.env?.LEARN_GEMINI_API_KEY)?.trim() || undefined;

/** The limit for the key is reached, or its credit is used up. */
export class LimitReached extends Error {}

/** No connection was made, so nothing was sent and nothing was charged. */
export class NotReached extends Error {}

const addressOf = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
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
async function send(address: string, request: RequestInit): Promise<Response> {
	try {
		return await fetch(address, request);
	} catch (error) {
		if (!neverConnected(error) || request.signal?.aborted) throw error;
		console.warn("[recite] no connection, trying once more:", (error as Error).cause);
	}
	// Node gives each address a quarter of a second, and then waits for the last one only.
	// On a slow line that passes over the good ones and can end at one that never answers.
	setDefaultAutoSelectFamilyAttemptTimeout(PATIENCE);
	try {
		return await fetch(address, request);
	} catch (error) {
		throw neverConnected(error) ? new NotReached("Gemini could not be reached", { cause: error }) : error;
	}
}

export type Written = { heard: string; model: string; tokens: { input: number; output: number } };

export async function writeDown(
	audio: { base64: string; mimeType: string },
	{ passage = null, model = RECITE_MODEL, thinking = "low", signal }: { passage?: string | null; model?: string; thinking?: "low"; signal?: AbortSignal } = {},
): Promise<Written> {
	const key = reciteKey();
	if (!key) throw new Error("LEARN_GEMINI_API_KEY is not set");
	const response = await send(addressOf(model), {
		method: "POST",
		// In a header, because addresses end up in logs.
		headers: { "Content-Type": "application/json", "x-goog-api-key": key },
		signal,
		body: JSON.stringify({
			systemInstruction: { parts: [{ text: promptFor(passage) }] },
			contents: [{ role: "user", parts: [{ inlineData: { mimeType: audio.mimeType.replace("audio/x-", "audio/"), data: audio.base64 } }] }],
			generationConfig: {
				temperature: 0,
				maxOutputTokens: 8192,
				thinkingConfig: { thinkingLevel: thinking },
				responseMimeType: "application/json",
				responseSchema: { type: "OBJECT", properties: { heard: { type: "STRING" } }, required: ["heard"] },
			},
		}),
	});
	const payload = (await response.json().catch(() => ({}))) as {
		error?: { message?: string };
		candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
		usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
	};
	if (!response.ok) {
		const message = `Gemini answered ${response.status}: ${payload.error?.message ?? ""}`.replaceAll(key, "[key]");
		throw response.status === 402 || response.status === 429 ? new LimitReached(message) : new Error(message);
	}
	let heard = "";
	try {
		const parts = payload.candidates?.[0]?.content?.parts ?? [];
		heard = String((JSON.parse(parts.filter(({ thought }) => !thought).map(({ text = "" }) => text).join("")) as { heard?: unknown }).heard ?? "");
	} catch {
		throw new Error("The reply was cut short");
	}
	const { promptTokenCount: input = 0, candidatesTokenCount = 0, thoughtsTokenCount = 0 } = payload.usageMetadata ?? {};
	return { heard, model, tokens: { input, output: candidatesTokenCount + thoughtsTokenCount } };
}

export const prerender = false;
import type { APIRoute } from "astro";
import { getSeed } from "../../../data/learnPali";
import { verifyUserForAskQuota } from "../../../middleware/auth";
import { checksLeft, takeCheck } from "../../../utils/learnPali/reciteQuota";
import { LimitReached, writeDown } from "../../../utils/learnPali/reciteServer";

/** Two minutes of 16 kHz mono sound, which also fits the host's limit for one request. */
const MAX_BYTES = 4_000_000;
/** Most answers take 4 to 15 seconds. In trials, the slowest for a long passage took 55. */
const MAX_WAIT = 75_000;

/**
 * Off on the live site until RECITE_CHECK=1 is set there. It needs
 * OPENROUTER_API_KEY, which Ask uses too, with credit on the account.
 */
const isOpen = () => import.meta.env.DEV || (process.env.RECITE_CHECK ?? import.meta.env.RECITE_CHECK) === "1";

const reply = (status: number, body: Record<string, unknown>) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
	});

type Cookies = Parameters<APIRoute>[0]["cookies"];
/** Someone signed in with a confirmed email address, as Ask requires for its larger limit. */
async function reciterOf(cookies: Cookies) {
	const user = await verifyUserForAskQuota(cookies.get("__session")?.value, { cookies }).catch(() => null);
	return { uid: user?.emailVerified ? user.uid : null, unconfirmed: Boolean(user && !user.emailVerified) };
}

/** Whether recordings can be checked here, and how many checks are left today. */
export const GET: APIRoute = async ({ cookies }) => {
	if (!isOpen()) return reply(200, { open: false });
	const { uid, unconfirmed } = await reciterOf(cookies);
	return reply(200, { open: true, signedIn: Boolean(uid), unconfirmed, left: uid ? await checksLeft(uid) : 0 });
};

/** Writes down one recitation of the passage named in the address. The recording is passed on and never saved. */
export const POST: APIRoute = async ({ request, url, cookies }) => {
	if (!isOpen()) return reply(404, { error: "Checking isn’t open yet." });
	const { uid } = await reciterOf(cookies);
	if (!uid) return reply(401, { error: "Please sign in to have a recording checked." });
	const seed = getSeed(url.searchParams.get("passage") ?? "");
	if (!seed) return reply(400, { error: "There is no such passage." });
	const mimeType = request.headers.get("content-type")?.split(";")[0] ?? "";
	if (!mimeType.startsWith("audio/")) return reply(415, { error: "Please send a sound recording." });
	if (Number(request.headers.get("content-length")) > MAX_BYTES) return reply(413, { error: "Please keep a recording under two minutes." });
	const sound = Buffer.from(await request.arrayBuffer());
	if (!sound.length) return reply(400, { error: "The recording is empty." });
	if (sound.length > MAX_BYTES) return reply(413, { error: "Please keep a recording under two minutes." });

	const check = await takeCheck(uid);
	if (!check) return reply(429, { error: "That’s all the checks for today. You can still listen back and compare." });
	try {
		const { heard } = await writeDown(
			{ base64: sound.toString("base64"), mimeType },
			{ passage: seed.pali, signal: AbortSignal.timeout(MAX_WAIT) },
		);
		return reply(200, { heard, left: check.left });
	} catch (error) {
		console.error("[recite] check failed:", error);
		await check.giveBack().catch(() => undefined);
		if (error instanceof LimitReached) return reply(503, { error: "Checking isn’t available just now. This didn’t use up a check. You can compare it yourself, or type the line instead." });
		return reply(502, { error: "The check didn’t work just now. Your recording is still here, so you can try again." });
	}
};

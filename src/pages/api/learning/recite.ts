export const prerender = false;
import type { APIRoute } from "astro";
import { getSeed } from "../../../data/learnPali";
import { verifyUserForAskQuota } from "../../../middleware/auth";
import { clientIpFromRequest } from "../../../utils/aiRateLimit";
import { VISITOR_PASSAGE, VISITOR_SECONDS, VISITOR_WAIT } from "../../../utils/learnPali/reciteLimit";
import { checksLeft, learner, signedInVisitor, takeCheck, visitor } from "../../../utils/learnPali/reciteQuota";
import { LimitReached, NotReached, writeDown } from "../../../utils/learnPali/reciteServer";

/** Two minutes of 16 kHz mono sound, which also fits the host's limit for one request. */
const MAX_BYTES = 4_000_000;
/** The same sound, for the one line on the homepage, with a second to spare. */
const VISITOR_BYTES = (VISITOR_SECONDS + 1) * 32_000;
/** Most answers take 4 to 15 seconds. In trials, the slowest for a long passage took 55. */
const MAX_WAIT = 75_000;

/**
 * Off on the live site until RECITE_CHECK=1 is set there. It needs
 * LEARN_GEMINI_API_KEY, a paid Google key with credit on its account.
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

/** The homepage asks with “?visitor=1”. There, no account is needed. */
const isVisit = (url: URL) => url.searchParams.get("visitor") === "1";

/** Whether recordings can be checked here, and how many checks are left today. */
export const GET: APIRoute = async ({ request, url, cookies }) => {
	if (!isOpen()) return reply(200, { open: false });
	const { uid, unconfirmed } = await reciterOf(cookies);
	if (isVisit(url)) return reply(200, { open: true, left: await checksLeft(uid ? signedInVisitor(uid) : visitor(clientIpFromRequest(request))) });
	return reply(200, { open: true, signedIn: Boolean(uid), unconfirmed, left: uid ? await checksLeft(learner(uid)) : 0 });
};

/** Writes down one recitation of the passage named in the address. The recording is passed on and never saved. */
export const POST: APIRoute = async ({ request, url, cookies }) => {
	if (!isOpen()) return reply(404, { error: "Recording isn’t open yet." });
	const { uid } = await reciterOf(cookies);
	const visit = isVisit(url);
	if (!uid && !visit) return reply(401, { error: "Please sign in to speak your answer." });
	const seed = getSeed(visit ? VISITOR_PASSAGE : (url.searchParams.get("passage") ?? ""));
	const most = visit ? VISITOR_BYTES : MAX_BYTES;
	const tooLong = `Please keep a recording under ${visit ? `${VISITOR_SECONDS} seconds` : "two minutes"}.`;
	if (!seed) return reply(400, { error: "There is no such passage." });
	const mimeType = request.headers.get("content-type")?.split(";")[0] ?? "";
	if (!mimeType.startsWith("audio/")) return reply(415, { error: "Please send a sound recording." });
	if (Number(request.headers.get("content-length")) > most) return reply(413, { error: tooLong });
	const sound = Buffer.from(await request.arrayBuffer());
	if (!sound.length) return reply(400, { error: "The recording is empty." });
	if (sound.length > most) return reply(413, { error: tooLong });

	const check = await takeCheck(uid ? (visit ? signedInVisitor(uid) : learner(uid)) : visitor(clientIpFromRequest(request)));
	if (!check) return reply(429, { error: "No recordings left for today." });
	try {
		const { heard } = await writeDown(
			{ base64: sound.toString("base64"), mimeType },
			{ passage: seed.pali, signal: AbortSignal.timeout(visit ? VISITOR_WAIT : MAX_WAIT) },
		);
		return reply(200, { heard, left: check.left });
	} catch (error) {
		console.error("[recite] check failed:", error);
		await check.giveBack().catch(() => undefined);
		if (error instanceof LimitReached) return reply(503, { error: "Speaking isn’t available now. You can type it." });
		if (error instanceof NotReached) return reply(504, { error: "Couldn’t connect. Your recording is still here." });
		return reply(502, { error: "That didn’t work. Your recording is still here." });
	}
};

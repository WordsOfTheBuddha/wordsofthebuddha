export const prerender = false;
import type { APIRoute } from "astro";
import { clientIpFromRequest, consumeAiAskQuota } from "../../../utils/aiRateLimit";
import { isCode, scoreIn, visitIn } from "../../../utils/learnPali/betaRecord";
import { leave, rate, remove, saveVisit } from "../../../utils/learnPali/betaServer";

const MOST_BYTES = 60_000;
const DAILY_LIMIT = 3000;

const reply = (status: number, body: Record<string, unknown>) =>
	new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const unknown = () => reply(404, { success: false, error: "This invitation isn’t in use any more." });

const isOverLimit = (request: Request) => !consumeAiAskQuota(`course-beta:${clientIpFromRequest(request)}`, DAILY_LIMIT).allowed;

/** What a tester's page sends. Joining is on the page itself, at /pilot. */
export const POST: APIRoute = async ({ request }) => {
	if (isOverLimit(request)) return reply(429, { success: false, error: "Please try again tomorrow." });
	const text = await request.text();
	if (text.length > MOST_BYTES) return reply(413, { success: false, error: "That is too long." });
	let body: Record<string, unknown>;
	try {
		body = (JSON.parse(text) ?? {}) as Record<string, unknown>;
	} catch {
		return reply(400, { success: false, error: "Invalid JSON body." });
	}
	const { code } = body;
	if (!isCode(code)) return unknown();
	const now = Date.now();

	switch (body.action) {
		case "leave":
			return (await leave(code, now)) ? reply(200, { success: true }) : unknown();
		case "rate": {
			const score = scoreIn(body.score);
			if (score === null && body.score !== null) return reply(400, { success: false, error: "Choose a number from 0 to 10." });
			const note = score !== null && typeof body.note === "string" ? body.note : "";
			return (await rate(code, score, note, now)) ? reply(200, { success: true }) : unknown();
		}
		case "delete":
			await remove(code);
			return reply(200, { success: true });
		case "visit": {
			const visit = visitIn(body.visit, now);
			if (!visit) return reply(400, { success: false, error: "That isn’t a visit." });
			return (await saveVisit(code, visit, now)) ? reply(200, { success: true }) : reply(410, { success: false, error: "The test has ended." });
		}
		default:
			return reply(400, { success: false, error: "Unknown action." });
	}
};

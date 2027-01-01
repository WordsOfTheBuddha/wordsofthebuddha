export const prerender = false;
import type { APIRoute } from "astro";
import { clientIpFromRequest, consumeAiAskQuota } from "../../../utils/aiRateLimit";
import { isCode, isTesting, visitIn, type Tester } from "../../../utils/learnPali/betaRecord";
import { join, leave, remove, saveVisit, testerOf } from "../../../utils/learnPali/betaServer";

const MOST_BYTES = 60_000;
const DAILY_LIMIT = 3000;

const reply = (status: number, body: Record<string, unknown>) =>
	new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const unknown = () => reply(404, { success: false, error: "This invitation isn’t in use any more." });
const stateOf = (tester: Tester) => ({ success: true, isTesting: isTesting(tester, Date.now()), until: tester.until });

const isOverLimit = (request: Request) => !consumeAiAskQuota(`course-beta:${clientIpFromRequest(request)}`, DAILY_LIMIT).allowed;

/** Whether an invitation is real. The name it was given is never sent. */
export const GET: APIRoute = async ({ request, url }) => {
	if (isOverLimit(request)) return reply(429, { success: false, error: "Please try again tomorrow." });
	const code = url.searchParams.get("code");
	const tester = isCode(code) ? await testerOf(code) : null;
	return tester ? reply(200, stateOf(tester)) : unknown();
};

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
		case "join":
		case "leave": {
			const tester = await (body.action === "join" ? join : leave)(code, now);
			return tester ? reply(200, stateOf(tester)) : unknown();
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

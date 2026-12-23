export const prerender = false;
import type { APIRoute } from "astro";
import { clientIpFromRequest, consumeAiAskQuota } from "../../../utils/aiRateLimit";
import { parseInterestEmail } from "../../../utils/courseInterest";
import { saveCourseInterest } from "../../../utils/courseInterestServer";

const DAILY_LIMIT = 20;

function reply(status: number, error?: string): Response {
	return new Response(
		JSON.stringify(error ? { success: false, error } : { success: true }),
		{ status, headers: { "Content-Type": "application/json" } },
	);
}

/** Keeps an email address, to write to when the course opens. */
export const POST: APIRoute = async ({ request }) => {
	const quota = consumeAiAskQuota(
		`course-interest:${clientIpFromRequest(request)}`,
		DAILY_LIMIT,
	);
	if (!quota.allowed) {
		return reply(429, "Too many tries from this connection today. Please try again tomorrow.");
	}

	let body: Record<string, unknown> | null;
	try {
		body = (await request.json()) as Record<string, unknown> | null;
	} catch {
		return reply(400, "Invalid JSON body.");
	}

	// Only a script fills in the hidden field. It hears the same answer as everyone else.
	if (body?.website) return reply(200);

	const email = parseInterestEmail(body?.email);
	if (!email) return reply(400, "Please check the email address.");
	if (!(await saveCourseInterest(email))) {
		return reply(503, "We couldn’t save your address just now. Please try again later.");
	}
	return reply(200);
};

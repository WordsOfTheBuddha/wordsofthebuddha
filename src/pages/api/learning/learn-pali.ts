export const prerender = false;
import type { APIRoute } from "astro";
import { verifyUser } from "../../../middleware/auth";
import {
	loadUserLearnPaliProgress,
	mergeUserLearnPaliProgress,
} from "../../../utils/learnPali/progressServer";
import { clearOld } from "../../../utils/learnPali/betaServer";

function json(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

export const GET: APIRoute = async ({ cookies }) => {
	// The course asks this on every visit, so the beta test's old records go on time.
	await clearOld().catch((error) => console.error("[beta] could not clear old records:", error));
	const session = cookies.get("__session")?.value;
	const user = await verifyUser(session, { cookies }).catch(() => null);
	if (!user) {
		return json({ success: true, signedIn: false, progress: null });
	}
	const progress = await loadUserLearnPaliProgress(user);
	return json({ success: true, signedIn: true, progress });
};

export const POST: APIRoute = async ({ request, cookies }) => {
	const session = cookies.get("__session")?.value;
	const user = await verifyUser(session, { cookies }).catch(() => null);
	if (!user) {
		return json({ success: false, error: "Sign in required." }, 401);
	}

	let body: Record<string, unknown>;
	try {
		body = (await request.json()) as Record<string, unknown>;
	} catch {
		return json({ success: false, error: "Invalid JSON body." }, 400);
	}
	if (!body.progress || typeof body.progress !== "object") {
		return json({ success: false, error: "Missing progress object." }, 400);
	}

	const progress = await mergeUserLearnPaliProgress(user, body.progress);
	if (!progress) return json({ success: false, error: "This is too much progress to store." }, 413);
	return json({ success: true, signedIn: true, progress });
};

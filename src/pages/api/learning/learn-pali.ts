export const prerender = false;
import type { APIRoute } from "astro";
import { verifyUser } from "../../../middleware/auth";
import {
	loadUserLearnPaliProgress,
	mergeUserLearnPaliProgress,
} from "../../../utils/learnPali/progressServer";
import { isCode } from "../../../utils/learnPali/betaRecord";
import { clearOld, mergeTesterProgress, testerProgress } from "../../../utils/learnPali/betaServer";
import { TESTER_HEADER } from "../../../utils/learnPali/tester";

function json(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

/** A tester's page sends its code. Their progress never mixes with an account's. */
const testerIn = (request: Request) => request.headers.get(TESTER_HEADER);

export const GET: APIRoute = async ({ request, cookies }) => {
	// The course asks this on every visit, so the beta test's old records go on time.
	await clearOld().catch((error) => console.error("[beta] could not clear old records:", error));
	const code = testerIn(request);
	if (code !== null) {
		const progress = isCode(code) ? await testerProgress(code) : undefined;
		return json({ success: true, signedIn: progress !== undefined, progress: progress ?? null });
	}
	const session = cookies.get("__session")?.value;
	const user = await verifyUser(session, { cookies }).catch(() => null);
	if (!user) {
		return json({ success: true, signedIn: false, progress: null });
	}
	const progress = await loadUserLearnPaliProgress(user);
	return json({ success: true, signedIn: true, progress });
};

export const POST: APIRoute = async ({ request, cookies }) => {
	const code = testerIn(request);
	const session = cookies.get("__session")?.value;
	const user = code === null ? await verifyUser(session, { cookies }).catch(() => null) : null;
	if (!user && !isCode(code)) {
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

	const progress = user ? await mergeUserLearnPaliProgress(user, body.progress) : await mergeTesterProgress(code!, body.progress);
	if (progress === undefined) return json({ success: false, error: "The test has ended." }, 410);
	if (!progress) return json({ success: false, error: "This is too much progress to store." }, 413);
	return json({ success: true, signedIn: true, progress });
};

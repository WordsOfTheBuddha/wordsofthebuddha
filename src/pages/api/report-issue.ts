export const prerender = false;
import type { APIRoute } from "astro";
import {
	clientIpFromRequest,
	consumeAiAskQuota,
} from "../../utils/aiRateLimit";
import {
	REPORT_ISSUE_REPO,
	parseReportIssueBody,
	reportIssueBody,
	reportIssueTitle,
	reportPageUrl,
} from "../../utils/reportIssue";
import {
	NOTE_KIND,
	padadipaNoteBody,
	padadipaNoteTitle,
	parsePadadipaNote,
} from "../../utils/padadipa/note";

function dailyLimit(): number {
	return import.meta.env?.DEV ? 40 : 8;
}

function json(status: number, payload: Record<string, unknown>): Response {
	return new Response(JSON.stringify(payload), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

function issueToken(): string {
	return (
		process.env.GITHUB_ISSUE_TOKEN ??
		import.meta.env.GITHUB_ISSUE_TOKEN ??
		""
	).trim();
}

export const POST: APIRoute = async ({ request }) => {
	const quota = consumeAiAskQuota(
		`report-issue:${clientIpFromRequest(request)}`,
		dailyLimit(),
	);
	if (!quota.allowed) {
		return json(429, {
			success: false,
			error: "Too many reports from this connection today. Please try again tomorrow.",
		});
	}

	let body: Record<string, unknown> | null;
	try {
		body = (await request.json()) as Record<string, unknown> | null;
	} catch {
		return json(400, { success: false, error: "Invalid JSON body." });
	}

	let title: string;
	let text: string;
	if (body?.kind === NOTE_KIND) {
		// A note on one of Padadīpa's words, from the Pāli drawer
		if (typeof body.website === "string" && body.website.trim()) {
			return json(200, { success: true });
		}
		const note = parsePadadipaNote(body.note);
		if (!note.ok) return json(400, { success: false, error: note.error });
		const page = reportPageUrl(body.pageUrl, request.headers.get("host"));
		if (!page) {
			return json(400, {
				success: false,
				error: "The page address is not valid.",
			});
		}
		title = padadipaNoteTitle(note.value);
		text = padadipaNoteBody(note.value, page);
	} else {
		const parsed = parseReportIssueBody(body, request.headers.get("host"));
		if (!parsed.ok) {
			return json(400, { success: false, error: parsed.error });
		}
		if (parsed.honeypot) {
			return json(200, { success: true });
		}
		title = reportIssueTitle(parsed.value);
		text = reportIssueBody(parsed.value);
	}

	const token = issueToken();
	if (!token) {
		return json(503, {
			success: false,
			error: "Reporting is not available just now. Please write to hello@wordsofthebuddha.org.",
			fallback: "email",
		});
	}

	let githubResponse: Response;
	try {
		githubResponse = await fetch(
			`https://api.github.com/repos/${REPORT_ISSUE_REPO}/issues`,
			{
				method: "POST",
				headers: {
					Accept: "application/vnd.github+json",
					Authorization: `Bearer ${token}`,
					"Content-Type": "application/json",
					"User-Agent": "wordsofthebuddha-site-report",
					"X-GitHub-Api-Version": "2022-11-28",
				},
				body: JSON.stringify({
					title,
					body: text,
				}),
			},
		);
	} catch {
		return json(503, {
			success: false,
			error: "We couldn’t file the report just now. Please write to hello@wordsofthebuddha.org.",
			fallback: "email",
		});
	}

	if (!githubResponse.ok) {
		return json(503, {
			success: false,
			error: "We couldn’t file the report just now. Please write to hello@wordsofthebuddha.org.",
			fallback: "email",
		});
	}

	const created = (await githubResponse.json()) as {
		html_url?: string;
		number?: number;
	};
	if (!created.html_url || !created.number) {
		return json(503, {
			success: false,
			error: "We couldn’t file the report just now. Please write to hello@wordsofthebuddha.org.",
			fallback: "email",
		});
	}

	return json(200, {
		success: true,
		issueUrl: created.html_url,
		issueNumber: created.number,
	});
};

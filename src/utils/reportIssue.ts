export const REPORT_ISSUE_REPO = "WordsOfTheBuddha/wordsofthebuddha";
export const REPORT_ISSUE_MIN_DETAILS = 12;
export const REPORT_ISSUE_MAX_DETAILS = 4000;
export const REPORT_ISSUE_MAX_TITLE = 200;
export const REPORT_ISSUE_MAX_URL = 500;
export const REPORT_ISSUE_MAX_SELECTION = 500;
export const REPORT_ISSUE_MAX_PATH = 300;
export const REPORT_ISSUE_CONTACT_EMAIL = "hello@wordsofthebuddha.org";

const SITE_HOSTS = new Set([
	"wordsofthebuddha.org",
	"www.wordsofthebuddha.org",
]);

export type ReportIssuePageKind =
	| "discourse"
	| "collection"
	| "person"
	| "quality"
	| "topic"
	| "simile"
	| "page";

export type ReportIssueInput = {
	details: string;
	pageUrl: string;
	pageTitle: string;
	selectionText: string;
	selectionPath: string;
};

/** Index and utility pages where the report link is omitted. */
const REPORT_ISSUE_HIDDEN_PATHS = new Set([
	"/person",
	"/discover",
	"/anthologies",
	"/learn",
	"/qualities",
	"/simile",
	"/support",
	"/public-domain",
	"/embed",
	"/offline",
	"/register",
	"/signin",
	"/login",
	"/review-room",
	"/profile",
	"/search",
	"/encyclopedia",
	"/chanting",
	"/design-system",
]);

export function reportIssueHiddenForPath(pathname: string): boolean {
	const trimmed = pathname.trim();
	const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
	const normalized = withSlash.replace(/\/+$/, "") || "/";
	return REPORT_ISSUE_HIDDEN_PATHS.has(normalized);
}

const PAGE_KIND_PREFIX: Record<
	Exclude<ReportIssuePageKind, "discourse">,
	string
> = {
	collection: "Collection",
	person: "Person page",
	quality: "Quality page",
	topic: "Topic page",
	simile: "Simile page",
	page: "Page",
};

export function reportIssuePageKind(
	value: unknown,
): ReportIssuePageKind {
	const kind = typeof value === "string" ? value.trim().toLowerCase() : "";
	if (
		kind === "discourse" ||
		kind === "collection" ||
		kind === "person" ||
		kind === "quality" ||
		kind === "topic" ||
		kind === "simile" ||
		kind === "page"
	) {
		return kind;
	}
	return "page";
}

/** Discourse titles already carry an ID such as MN 79; other pages need a kind. */
export function reportIssuePageLabel(
	pageTitle: string,
	pageKind: ReportIssuePageKind = "page",
): string {
	const title = pageTitle.replace(/\s+/g, " ").trim();
	if (!title) return PAGE_KIND_PREFIX[pageKind === "discourse" ? "page" : pageKind];
	if (pageKind === "discourse") return title;
	const prefix = PAGE_KIND_PREFIX[pageKind];
	if (title.toLowerCase().startsWith(`${prefix.toLowerCase()}:`)) return title;
	return `${prefix}: ${title}`;
}

export type ReportIssueParseResult =
	| { ok: true; value: ReportIssueInput; honeypot: boolean }
	| { ok: false; error: string };

function asTrimmedString(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function hostnameOf(url: URL): string {
	return url.hostname.replace(/^www\./, "").toLowerCase();
}

/** Accept a page URL from this site, including local preview hosts. */
export function isAllowedReportPageUrl(
	pageUrl: string,
	requestHost?: string | null,
): boolean {
	let parsed: URL;
	try {
		parsed = new URL(pageUrl);
	} catch {
		return false;
	}
	if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
		return false;
	}
	const host = hostnameOf(parsed);
	if (SITE_HOSTS.has(parsed.hostname.toLowerCase()) || SITE_HOSTS.has(host)) {
		return true;
	}
	if (host === "localhost" || host === "127.0.0.1") return true;
	const requestHostname = (requestHost ?? "")
		.split(":")[0]
		?.replace(/^www\./, "")
		.toLowerCase();
	return Boolean(requestHostname) && host === requestHostname;
}

/** The page a note came from, without its query or hash, or "" when it isn't ours. */
export function reportPageUrl(
	pageUrl: unknown,
	requestHost?: string | null,
): string {
	if (typeof pageUrl !== "string" || pageUrl.length > REPORT_ISSUE_MAX_URL * 4) {
		return "";
	}
	if (!isAllowedReportPageUrl(pageUrl, requestHost)) return "";
	const { origin, pathname } = new URL(pageUrl);
	return `${origin}${pathname}`.slice(0, REPORT_ISSUE_MAX_URL);
}

export function clipReportText(text: string, max: number): string {
	const collapsed = text.replace(/\s+/g, " ").trim();
	if (collapsed.length <= max) return collapsed;
	return `${collapsed.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export function parseReportIssueBody(
	body: Record<string, unknown> | null,
	requestHost?: string | null,
): ReportIssueParseResult {
	if (!body) return { ok: false, error: "Invalid JSON body." };

	const honeypot = asTrimmedString(body.website).length > 0;
	const details = asTrimmedString(body.details);
	const pageUrl = asTrimmedString(body.pageUrl);
	const pageTitle = asTrimmedString(body.pageTitle).slice(
		0,
		REPORT_ISSUE_MAX_TITLE,
	);
	const selectionText = clipReportText(
		asTrimmedString(body.selectionText),
		REPORT_ISSUE_MAX_SELECTION,
	);
	const selectionPath = clipReportText(
		asTrimmedString(body.selectionPath),
		REPORT_ISSUE_MAX_PATH,
	);

	if (honeypot) {
		return {
			ok: true,
			honeypot: true,
			value: {
				details,
				pageUrl,
				pageTitle,
				selectionText,
				selectionPath,
			},
		};
	}

	if (details.length < REPORT_ISSUE_MIN_DETAILS) {
		return {
			ok: false,
			error: "Please describe the error in a little more detail.",
		};
	}
	if (details.length > REPORT_ISSUE_MAX_DETAILS) {
		return {
			ok: false,
			error: "That note is too long. Please shorten it and try again.",
		};
	}
	if (!pageUrl || pageUrl.length > REPORT_ISSUE_MAX_URL) {
		return { ok: false, error: "The page address is missing." };
	}
	if (!isAllowedReportPageUrl(pageUrl, requestHost)) {
		return { ok: false, error: "The page address is not valid." };
	}

	return {
		ok: true,
		honeypot: false,
		value: {
			details,
			pageUrl,
			pageTitle,
			selectionText,
			selectionPath,
		},
	};
}

function fence(text: string): string {
	const safe = text.replace(/```/g, "'''");
	return "```\n" + safe + "\n```";
}

export function reportIssueTitle(input: ReportIssueInput): string {
	const label = input.pageTitle || new URL(input.pageUrl).pathname || "site page";
	const clipped = label.replace(/\s+/g, " ").trim().slice(0, 80);
	return `Site report: ${clipped}`;
}

export function reportIssueBody(input: ReportIssueInput): string {
	const lines = [
		"Reported from the site.",
		"",
		`**Page:** ${input.pageTitle || "(untitled)"}`,
		`**URL:** ${input.pageUrl}`,
	];
	if (input.selectionText || input.selectionPath) {
		lines.push("", "**Selected on the page**", "");
		if (input.selectionText) lines.push(fence(input.selectionText), "");
		if (input.selectionPath) {
			lines.push(`**Location:** \`${input.selectionPath.replace(/`/g, "'")}\``);
		}
	}
	lines.push("", "**What looks wrong**", "", fence(input.details));
	return lines.join("\n");
}

export function reportIssueMailto(input: {
	details?: string;
	pageUrl?: string;
	pageTitle?: string;
}): string {
	const subject = encodeURIComponent(
		`Site report: ${input.pageTitle || input.pageUrl || "Words of the Buddha"}`,
	);
	const body = encodeURIComponent(
		[
			input.pageTitle ? `Page: ${input.pageTitle}` : "",
			input.pageUrl ? `URL: ${input.pageUrl}` : "",
			"",
			input.details || "",
		]
			.filter((line, index, all) => line || all[index - 1])
			.join("\n"),
	);
	return `mailto:${REPORT_ISSUE_CONTACT_EMAIL}?subject=${subject}&body=${body}`;
}

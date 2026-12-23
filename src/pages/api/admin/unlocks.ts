export const prerender = false;
import type { APIRoute } from "astro";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { findProblems, isUnlockRules } from "../../../utils/learnPali/unlocks";

/**
 * Saves the planner's rules into the repository. It works only on the
 * developer's own computer: a deployed site has no repository to write to.
 */
const FILE = join(process.cwd(), "src/data/learnPali/unlocks.json");
const LOCAL = ["localhost", "127.0.0.1", "[::1]"];

const versionOf = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

function json(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
	});
}

/** The dev server listens on the whole network, so other devices and other sites are refused. */
function isAllowed(request: Request, clientAddress: string): boolean {
	const { hostname, origin } = new URL(request.url);
	const from = request.headers.get("origin");
	return (
		import.meta.env.DEV &&
		LOCAL.includes(hostname) &&
		["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(clientAddress) &&
		(from === null ? request.method === "GET" : from === origin)
	);
}

export const GET: APIRoute = async ({ request, clientAddress }) => {
	if (!isAllowed(request, clientAddress)) return json({ error: "Not found" }, 404);
	const text = await readFile(FILE, "utf8");
	return json({ rules: JSON.parse(text), version: versionOf(text) });
};

export const PUT: APIRoute = async ({ request, clientAddress }) => {
	if (!isAllowed(request, clientAddress)) return json({ error: "Not found" }, 404);
	const body = (await request.json().catch(() => null)) as { rules?: unknown; version?: unknown } | null;
	if (!isUnlockRules(body?.rules)) return json({ error: "These are not valid rules." }, 400);
	const before = await readFile(FILE, "utf8");
	if (body.version !== versionOf(before)) {
		return json({ error: "The rules file changed since you opened it.", rules: JSON.parse(before), version: versionOf(before) }, 409);
	}
	const text = `${JSON.stringify(body.rules, null, "\t")}\n`;
	await writeFile(FILE, text);
	return json({ version: versionOf(text), problems: findProblems(body.rules).length });
};

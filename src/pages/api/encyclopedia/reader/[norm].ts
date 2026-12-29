export const prerender = false;
import type { APIRoute } from "astro";
import { renderEncyclopediaEntryArticleHtml } from "../../../../utils/encyclopediaEntryHtml";
import { getEncyclopediaEntry } from "../../../../utils/encyclopediaIndex";
import { wordAddresses } from "../../../../utils/wordAddresses";

export const GET: APIRoute = ({ params }) => {
	try {
		const raw = params.norm ?? "";
		let param = raw;
		try {
			param = decodeURIComponent(raw);
		} catch {
			param = raw;
		}
		const found = getEncyclopediaEntry(wordAddresses.norm(param) ?? param);
		if (!found) {
			return new Response(
				'<p class="drawer-reader-missing">This word has no entry.</p>',
				{
					status: 404,
					headers: { "Content-Type": "text/html; charset=utf-8" },
				},
			);
		}
		return new Response(renderEncyclopediaEntryArticleHtml(found.entry), {
			status: 200,
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "public, max-age=0, s-maxage=86400",
			},
		});
	} catch (error) {
		console.error("Error in /api/encyclopedia/reader/[norm]:", error);
		return new Response(
			'<p class="drawer-reader-missing">Could not load this word.</p>',
			{
				status: 500,
				headers: { "Content-Type": "text/html; charset=utf-8" },
			},
		);
	}
};

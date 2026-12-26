import type { APIRoute } from "astro";
import { PLACES } from "../../../data/learnPali/places";
import { getEnglishEntry, getPaliEntry } from "../../../utils/getContentEntry";
import { readingOf } from "../../../utils/learnPali/reading";

/** The discourses in the groves' stories, so that they can be read there. */
export const prerender = true;

export function getStaticPaths() {
	const ids = new Set(PLACES.flatMap(({ events }) => events.map(({ suttaId }) => suttaId)));
	return [...ids].map((id) => ({ params: { id } }));
}

export const GET: APIRoute = async ({ params }) => {
	const id = params.id ?? "";
	const [english, pali] = await Promise.all([getEnglishEntry(id), getPaliEntry(id)]);
	if (!english) return new Response(null, { status: 404 });
	return new Response(
		JSON.stringify(readingOf(english.data.title ?? id, pali?.body ?? "", english.body)),
		{ headers: { "Content-Type": "application/json; charset=utf-8" } },
	);
};

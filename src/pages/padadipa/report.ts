export const prerender = false;
import type { APIContext, APIRoute } from "astro";
import index from "../../../generated/padadipa-index.json";
import pilot from "../../data/padadipa/pilot.json";
import type { PadadipaData } from "../../utils/padadipa/entries";
import { plainForm } from "../../utils/padadipa/plainForms";
import type { WordIndex } from "../../utils/padadipa/wordFiles";
import { POST as fileNote } from "../api/report-issue";

export const GET: APIRoute = ({ request }) =>
	plainForm(
		"report",
		request,
		pilot as unknown as PadadipaData,
		(note) => fileNote({ request: note } as APIContext) as Promise<Response>,
		index as unknown as WordIndex,
	);
export const POST = GET;

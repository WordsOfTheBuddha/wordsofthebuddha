export const prerender = false;
import type { APIContext, APIRoute } from "astro";
import pilot from "../../data/padadipa/pilot.json";
import type { PadadipaData } from "../../utils/padadipa/entries";
import { plainForm } from "../../utils/padadipa/plainForms";
import { POST as fileNote } from "../api/report-issue";

export const GET: APIRoute = ({ request }) =>
	plainForm(
		"report",
		request,
		pilot as unknown as PadadipaData,
		(note) => fileNote({ request: note } as APIContext) as Promise<Response>,
	);
export const POST = GET;

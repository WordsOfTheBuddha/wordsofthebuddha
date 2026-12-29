export const prerender = false;
import type { APIRoute } from "astro";
import { shortAddress } from "../utils/padadipa/plainForms";

/** The short address that Padadīpa's Kobo copy prints. */
export const GET: APIRoute = ({ request }) => shortAddress(request);

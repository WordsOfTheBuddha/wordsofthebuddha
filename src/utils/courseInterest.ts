import { createHash } from "node:crypto";

/** One address, trimmed and lower-cased, or null when it can't be one. */
export function parseInterestEmail(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const email = value.trim().toLowerCase();
	if (email.length > 254) return null;
	return /^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[^\s@<>"(),;:\\.]{2,}$/.test(email)
		? email
		: null;
}

/** The same address always gets the same id, so signing up twice keeps one entry. */
export function interestId(email: string): string {
	return createHash("sha256").update(email).digest("hex");
}

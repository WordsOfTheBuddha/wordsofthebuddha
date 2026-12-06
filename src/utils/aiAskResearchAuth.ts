/** Auth gate for Deep Research. Unverified requests must not reach the model. */

export interface ResearchAuthUser {
	uid?: string | null;
	emailVerified?: boolean;
}

const SIGN_IN = "research_auth";
const VERIFY_EMAIL = "research_email_unverified";
const UNAVAILABLE = "research_auth_unavailable";

export const SIGN_IN_CHECK_UNAVAILABLE =
	"Couldn’t check your sign-in right now. Please try again.";

function authFailure(status: number, code: string, error: string): { response: Response } {
	return {
		response: Response.json(
			{ success: false, code, error },
			{ status, headers: { "Cache-Control": "private, no-store" } },
		),
	};
}

export async function authorizeResearch<T extends ResearchAuthUser>(
	verify: () => Promise<T | null>,
): Promise<{ user: T } | { response: Response }> {
	let user: T | null;
	try {
		user = await verify();
	} catch {
		return authFailure(503, UNAVAILABLE, SIGN_IN_CHECK_UNAVAILABLE);
	}
	if (!user?.uid) {
		return authFailure(401, SIGN_IN, "Sign in to use Research.");
	}
	if (user.emailVerified !== true) {
		return authFailure(403, VERIFY_EMAIL, "Verify your email to use Research.");
	}
	return { user };
}

export function researchAuthAction(
	status: number,
	code: string | undefined,
): "signin" | "verify" | "retry" | null {
	if (status === 401 && code === SIGN_IN) return "signin";
	if (status === 403 && code === VERIFY_EMAIL) return "verify";
	if (status === 503 && code === UNAVAILABLE) return "retry";
	return null;
}

/** How often a warm isolate may call Firebase Auth's revocation list. */
export const SESSION_REVOKE_CHECK_INTERVAL_MS = 5 * 60 * 1000;

export function firebaseAuthErrorCode(error: unknown): string | undefined {
	if (!error || typeof error !== "object") return undefined;
	const { code, errorInfo } = error as { code?: string; errorInfo?: { code?: string } };
	return code ?? errorInfo?.code;
}

/** Only explicit session rejections mean the caller needs to sign in again. */
export function isRejectedFirebaseSession(error: unknown): boolean {
	switch (firebaseAuthErrorCode(error)) {
		case "auth/argument-error": // Malformed cookie, invalid signature, or wrong project.
		case "auth/invalid-session-cookie":
		case "auth/session-cookie-expired":
		case "auth/session-cookie-revoked":
		case "auth/user-disabled":
		case "auth/user-not-found":
			return true;
		default:
			return false;
	}
}

/**
 * Session cookies are JWTs: signature and expiry can be checked locally.
 * `checkRevoked` is a network hop to Identity Toolkit — use it on force-refresh
 * and then at most once per interval per cookie on an isolate.
 */
export function shouldCheckSessionRevoked(
	lastRevokeCheckAt: number | undefined,
	now: number,
	forceRefresh: boolean,
	intervalMs: number = SESSION_REVOKE_CHECK_INTERVAL_MS,
): boolean {
	if (forceRefresh) return true;
	if (lastRevokeCheckAt == null) return false;
	return now - lastRevokeCheckAt >= intervalMs;
}

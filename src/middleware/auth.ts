import { getAuth, type UserRecord } from "firebase-admin/auth";
import type { AstroCookies } from "astro";
import { app, isFirebaseInitialized } from "../service/firebase/server";
import {
	firebaseAuthErrorCode,
	isRejectedFirebaseSession,
	shouldCheckSessionRevoked,
} from "../utils/authVerifyPolicy";

const userCache = new Map<string, { user: UserRecord; timestamp: number }>();
const CACHE_TTL = 120 * 60 * 1000; // 120 minutes TTL

/** Last revocation-list check for this exact session cookie (this isolate). */
const sessionRevokeAt = new Map<string, { uid: string; checkedAt: number }>();
const inflightVerify = new Map<string, Promise<UserRecord>>();

interface VerifyUserOptions {
	forceRefresh?: boolean;
	cookies?: AstroCookies;
	/** Preserve service failures for callers that must distinguish them from sign-out. */
	throwOnUnavailable?: boolean;
}

async function verifyUserOnce(
	sessionCookie: string,
	forceRefresh = false,
): Promise<UserRecord> {
	try {
		if (!isFirebaseInitialized || !app) {
			throw new Error("Firebase is not initialized - cannot verify user");
		}

		const auth = getAuth(app);
		const now = Date.now();
		const sessionMeta = sessionRevokeAt.get(sessionCookie);
		const checkRevoked = shouldCheckSessionRevoked(
			sessionMeta?.checkedAt,
			now,
			forceRefresh,
		);

		const decodedCookie = await auth.verifySessionCookie(
			sessionCookie,
			checkRevoked,
		);
		const uid = decodedCookie.uid;

		if (checkRevoked || !sessionMeta) {
			sessionRevokeAt.set(sessionCookie, {
				uid,
				checkedAt: now,
			});
		}

		const cachedData = userCache.get(uid);
		if (
			!forceRefresh &&
			cachedData &&
			now - cachedData.timestamp < CACHE_TTL
		) {
			return cachedData.user;
		}

		const freshUserData = await auth.getUser(uid);
		userCache.set(uid, {
			user: freshUserData,
			timestamp: now,
		});

		return freshUserData;
	} catch (error: unknown) {
		// If a due revocation check timed out, keep it due for the retry.
		if (isRejectedFirebaseSession(error)) sessionRevokeAt.delete(sessionCookie);
		if (firebaseAuthErrorCode(error) === "auth/session-cookie-expired") {
			console.warn("Session cookie expired, clearing stale cookie");
		} else {
			console.error("Error verifying user:", error);
		}
		throw error;
	}
}

/* Centralized session verification */
export async function verifyUser(
	sessionCookie: string | undefined,
	options: VerifyUserOptions = {},
): Promise<UserRecord | null> {
	if (!sessionCookie) {
		return null;
	}

	const inflightKey = `${options.forceRefresh ? "1" : "0"}:${sessionCookie}`;
	let pending = inflightVerify.get(inflightKey);
	if (!pending) {
		pending = verifyUserOnce(sessionCookie, options.forceRefresh).finally(() => {
			inflightVerify.delete(inflightKey);
		});
		inflightVerify.set(inflightKey, pending);
	}
	try {
		return await pending;
	} catch (error) {
		if (firebaseAuthErrorCode(error) === "auth/session-cookie-expired") {
			options.cookies?.delete("__session", { path: "/" });
		}
		if (options.throwOnUnavailable && !isRejectedFirebaseSession(error)) throw error;
		return null;
	}
}

// Function to clear cache for specific user (can be called after profile update)
export function clearUserCache(uid: string): void {
	userCache.delete(uid);
	for (const [cookie, meta] of sessionRevokeAt) {
		if (meta.uid === uid) sessionRevokeAt.delete(cookie);
	}
}

/**
 * Ask quota depends on emailVerified. Refresh when the cached record is still
 * unverified so a just-clicked email link unlocks the signed-in bucket.
 */
export async function verifyUserForAskQuota(
	sessionCookie: string | undefined,
	options: VerifyUserOptions = {},
): Promise<UserRecord | null> {
	const user = await verifyUser(sessionCookie, options);
	if (!user || user.emailVerified) return user;
	return verifyUser(sessionCookie, { ...options, forceRefresh: true });
}

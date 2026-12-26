import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	isRejectedFirebaseSession,
	shouldCheckSessionRevoked,
} from "./authVerifyPolicy";

describe("isRejectedFirebaseSession", () => {
	it("treats explicitly rejected cookies and accounts as signed out", () => {
		for (const code of [
			"auth/argument-error",
			"auth/invalid-session-cookie",
			"auth/session-cookie-expired",
			"auth/session-cookie-revoked",
			"auth/user-disabled",
			"auth/user-not-found",
		]) {
			assert.equal(isRejectedFirebaseSession({ code }), true, code);
		}
		assert.equal(
			isRejectedFirebaseSession({ errorInfo: { code: "auth/session-cookie-expired" } }),
			true,
		);
	});

	it("does not mistake dependency failures for rejected cookies", () => {
		for (const code of ["app/network-timeout", "app/network-error", "auth/internal-error"]) {
			assert.equal(isRejectedFirebaseSession({ errorInfo: { code } }), false, code);
		}
		assert.equal(isRejectedFirebaseSession(new Error("Service not configured")), false);
	});
});

describe("shouldCheckSessionRevoked", () => {
	const interval = 5 * 60 * 1000;

	it("skips the revocation list on the first local JWT verify", () => {
		assert.equal(shouldCheckSessionRevoked(undefined, 1_000, false, interval), false);
	});

	it("checks when forceRefresh is set", () => {
		assert.equal(shouldCheckSessionRevoked(undefined, 1_000, true, interval), true);
		assert.equal(shouldCheckSessionRevoked(500, 600, true, interval), true);
	});

	it("checks again only after the interval", () => {
		const last = 10_000;
		assert.equal(
			shouldCheckSessionRevoked(last, last + interval - 1, false, interval),
			false,
		);
		assert.equal(
			shouldCheckSessionRevoked(last, last + interval, false, interval),
			true,
		);
	});
});

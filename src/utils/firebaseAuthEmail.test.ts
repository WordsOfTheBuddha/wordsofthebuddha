import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	humanizeFirebaseAuthError,
	sendFirebaseVerificationEmail,
} from "./firebaseAuthEmail";
import { resendVerificationEmail } from "./emailVerificationClient";
import {
	isGmailDotAliasPair,
	VERIFICATION_SEND_FAILED,
	verificationSentStatus,
} from "./emailVerificationCopy";

describe("humanizeFirebaseAuthError", () => {
	it("explains rate limits without claiming an email was sent", () => {
		const message = humanizeFirebaseAuthError("TOO_MANY_ATTEMPTS_TRY_LATER");
		assert.match(message, /wait a few minutes/i);
		assert.doesNotMatch(message, /\bsent\b/i);
	});

	it("maps known site configuration failures to plain language", () => {
		for (const code of [
			"UNAUTHORIZED_DOMAIN",
			"auth/unauthorized-continue-uri",
			"INVALID_CONTINUE_URI",
			"OPERATION_NOT_ALLOWED",
		]) {
			assert.match(humanizeFirebaseAuthError(code), /couldn’t send.*site configuration/i);
		}
	});

	it("uses a friendly fallback for unknown provider errors", () => {
		assert.equal(humanizeFirebaseAuthError("INTERNAL_ERROR"), VERIFICATION_SEND_FAILED);
	});
});

describe("verification resend error", () => {
	it("keeps the original Firebase rejection out of the reader-facing message", async (t) => {
		const detail = "UNAUTHORIZED_DOMAIN : Domain not whitelisted by project";
		t.mock.method(globalThis, "fetch", async (url: string) =>
			url.includes("accounts:signInWithCustomToken")
				? Response.json({ idToken: "test-id-token" })
				: Response.json({ error: { message: detail } }, { status: 400 }),
		);
		const result = await sendFirebaseVerificationEmail({
			customToken: "test-custom-token",
			continueUrl: "https://example.com/search?mode=ask",
		});
		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.code, "UNAUTHORIZED_DOMAIN");
			assert.equal(result.detail, detail);
			assert.match(result.message, /couldn’t send.*site configuration/i);
			assert.doesNotMatch(result.message, /unauthorized_domain|whitelist/i);
		}
	});

	it("does not claim success when the server returns a non-JSON error", async (t) => {
		t.mock.method(globalThis, "fetch", async () =>
			new Response("Bad gateway", { status: 502 }),
		);
		assert.deepEqual(await resendVerificationEmail(), {
			ok: false,
			error: VERIFICATION_SEND_FAILED,
		});
	});
});

describe("isGmailDotAliasPair", () => {
	it("treats gmail dots as the same mailbox", () => {
		assert.equal(
			isGmailDotAliasPair(
				"siddharthlatest@gmail.com",
				"siddharth.latest@gmail.com",
			),
			true,
		);
		assert.equal(isGmailDotAliasPair("a@gmail.com", "b@gmail.com"), false);
		assert.equal(
			isGmailDotAliasPair("user@example.com", "u.ser@example.com"),
			false,
		);
	});
});

describe("verificationSentStatus", () => {
	it("names the destination without Gmail coaching", () => {
		const message = verificationSentStatus("sid.d@gmail.com");
		assert.equal(message, "Sent to sid.d@gmail.com. Check inbox and spam.");
		assert.doesNotMatch(message, /ignores dots|same inbox|To: field/i);
	});
});

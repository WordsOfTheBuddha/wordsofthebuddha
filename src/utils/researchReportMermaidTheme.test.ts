import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { researchEmptyComposerGated } from "./aiAskResearchUi";

describe("research home layout defaults", () => {
	it("keeps the Research composer expanded while sign-in is unknown", () => {
		assert.equal(
			researchEmptyComposerGated({
				researchPane: true,
				hasThread: false,
				quotaReady: false,
				signedIn: false,
			}),
			false,
		);
		assert.equal(
			researchEmptyComposerGated({
				researchPane: true,
				hasThread: false,
				quotaReady: true,
				signedIn: true,
			}),
			false,
		);
	});
});

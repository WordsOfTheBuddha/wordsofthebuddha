import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planIncrementalIndexWrite } from "./generateSearchIndex";

describe("planIncrementalIndexWrite", () => {
	it("rebuilds when the on-disk index cannot be read", () => {
		assert.equal(
			planIncrementalIndexWrite({
				readStatus: "missing",
				existingCount: 0,
				contentFileCount: 1436,
			}),
			"rebuild",
		);
		assert.equal(
			planIncrementalIndexWrite({
				readStatus: "invalid",
				existingCount: 0,
				contentFileCount: 1436,
			}),
			"rebuild",
		);
	});

	it("rebuilds a wiped index instead of publishing one edited discourse", () => {
		assert.equal(
			planIncrementalIndexWrite({
				readStatus: "ok",
				existingCount: 12,
				contentFileCount: 1436,
			}),
			"rebuild",
		);
	});

	it("applies an incremental edit when the index still covers the corpus", () => {
		assert.equal(
			planIncrementalIndexWrite({
				readStatus: "ok",
				existingCount: 1400,
				contentFileCount: 1436,
			}),
			"apply",
		);
		assert.equal(
			planIncrementalIndexWrite({
				readStatus: "ok",
				existingCount: 1,
				contentFileCount: 2,
			}),
			"apply",
		);
	});

	it("rebuilds when the content file count is unknown", () => {
		assert.equal(
			planIncrementalIndexWrite({
				readStatus: "ok",
				existingCount: 1400,
				contentFileCount: 0,
			}),
			"rebuild",
		);
	});
});

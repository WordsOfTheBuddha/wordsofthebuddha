/** The Pāli words section that follows the ranked search results. */

import type { EntryIndexFile } from "../types/entryIndex";
import { glossIndexRow, renderIndexRow, titleLookup } from "./entryIndexList";
import type { GlossRow } from "./glossIndex";
import "../styles/entry-index.css";

const GLOSS_BATCH = 20;

/** Draws one gloss, and the rest in batches once asked for. */
export function renderGlossSection(
	section: HTMLElement,
	rows: readonly GlossRow[],
	index: EntryIndexFile,
): void {
	const titleOf = titleLookup(index.pages);
	let shown = 1;

	function draw(focusAt?: number) {
		const left = rows.length - shown;
		const next = Math.min(GLOSS_BATCH, left);
		section.innerHTML = `<h2 id="search-glosses-heading">Pāli words</h2><ul class="index-rows">${rows
			.slice(0, shown)
			.map((row) =>
				renderIndexRow(glossIndexRow(row, { glossTexts: index.glossTexts, titleOf })),
			)
			.join("")}</ul>${
			left > 0
				? `<button type="button">Show ${next} more ${next === 1 ? "word" : "words"}${left > next ? ` of ${left.toLocaleString("en")}` : ""}</button>`
				: ""
		}`;
		section.querySelector("button")?.addEventListener("click", () => {
			const at = shown;
			shown += next;
			draw(at);
		});
		if (focusAt !== undefined) {
			section
				.querySelector<HTMLElement>(`.index-rows > li:nth-child(${focusAt + 1}) a`)
				?.focus({ preventScroll: true });
		}
	}

	draw();
}

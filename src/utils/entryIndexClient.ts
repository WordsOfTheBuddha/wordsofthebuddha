/** Filters the index on Discover in place; without it, its links still work. */

import {
	entryIndexHref,
	queryEntryIndex,
	renderIndexControls,
	renderIndexList,
	type EntryIndexData,
	type EntryIndexQuery,
	type IndexKind,
} from "./entryIndexList";
import type { QualitySide } from "./qualitySide";
import { loadEntryIndex, loadGlosses } from "./glossIndexClient";

const VIEW_PARAMS = new Set(["kind", "q", "side", "letter", "page"]);

let dataPromise: Promise<EntryIndexData> | null = null;

function loadData(): Promise<EntryIndexData> {
	dataPromise ??= Promise.all([loadEntryIndex(), loadGlosses()])
		.then(([index, glosses]) => ({
			pages: index.pages,
			glossTexts: index.glossTexts,
			glosses,
		}))
		.catch((error) => {
			dataPromise = null;
			throw error;
		});
	return dataPromise;
}

export function attachEntryIndex(root: HTMLElement): void {
	const form = root.querySelector<HTMLFormElement>("[data-index-form]");
	const input = root.querySelector<HTMLInputElement>("[data-index-find]");
	const controls = root.querySelector<HTMLElement>("[data-index-controls]");
	const list = root.querySelector<HTMLElement>("[data-index-list]");
	const status = root.querySelector<HTMLElement>("[data-index-status]");
	if (!form || !input || !controls || !list) return;

	const state: EntryIndexQuery = {
		kind: (root.dataset.kind as IndexKind) || "theme",
		letter: root.dataset.letter ?? "",
		page: Number(root.dataset.page) || 1,
		q: input.value,
		side: (root.dataset.side as QualitySide) || undefined,
	};
	const syncUrl = root.dataset.syncUrl === "true";
	let turn = 0;

	/** Redraw, then put focus back on what was pressed. */
	async function update(next: Partial<EntryIndexQuery>, focus?: string) {
		Object.assign(state, next);
		const current = ++turn;
		let data: EntryIndexData;
		try {
			data = await loadData();
		} catch (error) {
			console.warn("Entry index: failed to load", error);
			// The same view, drawn by the server.
			if (current === turn && focus) location.assign(entryIndexHref(state));
			return;
		}
		if (current !== turn) return;
		const shownBefore = list!.querySelectorAll(".index-rows > li").length;
		const lettersAt = controls!.querySelector(".index-letters")?.scrollLeft ?? 0;
		const result = queryEntryIndex(state, data);
		state.letter = result.letter;
		state.side = result.side;
		state.page = result.page;
		controls!.innerHTML = renderIndexControls(result);
		list!.innerHTML = renderIndexList(result);
		const letters = controls!.querySelector(".index-letters");
		if (letters && focus !== "kind" && focus !== "side") letters.scrollLeft = lettersAt;
		const kindInput = form!.querySelector<HTMLInputElement>('input[name="kind"]');
		if (kindInput) kindInput.value = state.kind;
		if (status) {
			status.textContent = `${result.total.toLocaleString("en")} ${result.total === 1 ? "entry" : "entries"}`;
		}
		if (syncUrl) {
			// Settings such as `?pli=true` stay in the address.
			const url = new URL(entryIndexHref(state), location.href);
			for (const [name, value] of new URLSearchParams(location.search)) {
				if (!VIEW_PARAMS.has(name)) url.searchParams.append(name, value);
			}
			history.replaceState(history.state, "", url);
		}
		const target =
			focus === "kind"
				? controls!.querySelector<HTMLElement>(`[data-index-kind="${state.kind}"]`)
				: focus === "side"
					? controls!.querySelector<HTMLElement>(`[data-index-side="${state.side ?? ""}"]`)
				: focus === "letter"
					? controls!.querySelector<HTMLElement>(`[data-index-letter="${state.letter}"]`)
					: focus === "more"
						? list!.querySelector<HTMLElement>(
								`.index-rows > li:nth-child(${shownBefore + 1}) a`,
							)
						: null;
		target?.focus({ preventScroll: focus === "more" });
	}

	root.addEventListener("click", (event) => {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const link = (event.target as Element).closest<HTMLAnchorElement>(
			"[data-index-kind], [data-index-side], [data-index-letter], [data-index-more]",
		);
		if (!link) return;
		event.preventDefault();
		if (link.dataset.indexKind) {
			void update(
				{ kind: link.dataset.indexKind as IndexKind, letter: "", side: undefined, page: 1 },
				"kind",
			);
		} else if (link.dataset.indexSide !== undefined) {
			const side = (link.dataset.indexSide as QualitySide) || undefined;
			void update({ side, letter: "", page: 1 }, "side");
		} else if (link.dataset.indexLetter !== undefined) {
			void update({ letter: link.dataset.indexLetter, page: 1 }, "letter");
		} else {
			void update({ page: state.page + 1 }, "more");
		}
	});

	// Ready before the first letter is typed.
	input.addEventListener("focus", () => void loadData().catch(() => {}), {
		once: true,
	});
	input.addEventListener("input", () => {
		void update({ q: input.value.trim(), letter: "", page: 1 });
	});
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void update({ q: input.value.trim(), letter: "", page: 1 }, "submit");
	});
}

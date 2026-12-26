/**
 * Filter, narrowing and reference rows for the folded discourse list on
 * `/on/<slug>`. The list is complete in the HTML; this only shows and hides.
 */

import { compareDiscourseIds } from "./discourseSort";
import { OPEN_LIST_MAX } from "./entryListLimits";
import { rowMatchesFilter } from "./onPageDiscourseFilter";
import {
	formatDiscourseCountLabel,
	syncOnPageDiscourseCount,
} from "./onPageDiscourseCountClient";
import {
	initReferenceDiscourseCards,
	type ReferencePost,
} from "./referenceDiscourseCardsClient";
import { transformId } from "./transformId";

/** Matches shown before "Show the other N", unless only a few more remain. */
const RESULTS_SHOWN = 10;
const RESULTS_SLACK = 3;

function referenceRow(post: ReferencePost): HTMLLIElement {
	const row = document.createElement("li");
	row.className = "entry-row entry-row--reference";
	row.dataset.id = post.slug;
	const link = document.createElement("a");
	link.className = "post-link";
	link.dataset.baseHref = `/${post.slug}`;
	link.href = `/${post.slug}`;
	const id = document.createElement("span");
	id.className = "discourse-id";
	id.textContent = transformId(post.slug);
	const tag = document.createElement("span");
	tag.className = "entry-ref";
	tag.textContent = "Reference";
	link.append(id, ` ${post.title} `, tag);
	row.append(link);
	if (post.description) {
		const summary = document.createElement("p");
		summary.className = "row-summary entry-clamp";
		summary.textContent = post.description;
		row.append(summary);
	}
	return row;
}

export function initEntryList(): void {
	const grid = document.getElementById("discourses-grid");
	if (!grid) return;
	const input = document.getElementById("client-filter") as HTMLInputElement | null;
	const status = document.querySelector<HTMLElement>("[data-entry-status]");
	const rest = document.querySelector<HTMLButtonElement>("[data-entry-rest]");
	const chips = [
		...document.querySelectorAll<HTMLButtonElement>("[data-entry-narrow]"),
	];
	const folds = () => [...grid.querySelectorAll<HTMLDetailsElement>("details.collection")];
	const rows = () => [...grid.querySelectorAll<HTMLElement>(".entry-row")];
	let subject: string | null = null;
	let showAll = false;
	/** Folds the reader had open before filtering, restored afterwards. */
	let openBefore: Set<string> | null = null;

	const apply = () => {
		const query = input?.value ?? "";
		const active = query.trim() !== "" || subject !== null;
		if (active && !openBefore) {
			openBefore = new Set(
				folds().filter((fold) => fold.open).map((fold) => fold.dataset.collection ?? ""),
			);
		}
		const matches: HTMLElement[] = [];
		for (const row of rows()) {
			const match =
				!active ||
				((subject === null ||
					(row.dataset.subjects ?? "").split(" ").includes(subject)) &&
					rowMatchesFilter(row.textContent ?? "", row.dataset.id ?? "", query));
			row.hidden = !match;
			if (match) matches.push(row);
		}
		const count = matches.length;
		const capped = active && !showAll && count > RESULTS_SHOWN + RESULTS_SLACK;
		if (capped) for (const row of matches.slice(RESULTS_SHOWN)) row.hidden = true;
		grid.classList.toggle("entry-groups--results", active);
		for (const fold of folds()) {
			fold.hidden = active && !fold.querySelector(".entry-row:not([hidden])");
			if (active) fold.open = true;
			else if (openBefore) fold.open = openBefore.has(fold.dataset.collection ?? "");
		}
		if (!active) openBefore = null;
		if (status) {
			status.hidden = !active;
			status.textContent = !active
				? ""
				: count === 0
					? "No discourse matches. Try another word."
					: formatDiscourseCountLabel(count);
		}
		if (rest) {
			rest.hidden = !capped;
			rest.textContent = `Show the other ${count - RESULTS_SHOWN}`;
		}
	};

	input?.addEventListener("input", () => {
		showAll = false;
		apply();
	});
	for (const chip of chips) {
		chip.addEventListener("click", () => {
			const value = chip.dataset.entryNarrow ?? null;
			subject = subject === value ? null : value;
			for (const other of chips) {
				other.setAttribute(
					"aria-pressed",
					String(other.dataset.entryNarrow === subject),
				);
			}
			showAll = false;
			apply();
		});
	}
	rest?.addEventListener("click", () => {
		showAll = true;
		const firstNew = rows().filter((row) => !row.hidden).length;
		apply();
		rows().filter((row) => !row.hidden)[firstNew]?.querySelector("a")?.focus();
	});

	const recount = () => {
		const total = rows().length;
		grid.classList.toggle("entry-groups--open", total <= OPEN_LIST_MAX);
		for (const fold of folds()) {
			const size = fold.querySelectorAll(".entry-row").length;
			if (size === 0) {
				fold.remove();
				continue;
			}
			const label = fold.querySelector(".collection-count");
			if (label) label.textContent = String(size);
			if (total <= OPEN_LIST_MAX) fold.open = true;
		}
	};

	initReferenceDiscourseCards({
		onRefModeChange: (refOn) => syncOnPageDiscourseCount(refOn),
		renderer: {
			add: (posts) => {
				const known = new Set(rows().map((row) => row.dataset.id));
				const names = JSON.parse(grid.dataset.names ?? "[]") as [string, string][];
				for (const post of posts) {
					if (known.has(post.slug)) continue;
					const key = /^[a-z]+/.exec(post.slug)?.[0] ?? "";
					let fold = folds().find((item) => item.dataset.collection === key);
					if (!fold) {
						fold = document.createElement("details");
						fold.className = "collection";
						fold.dataset.collection = key;
						fold.innerHTML =
							'<summary><span></span><span class="collection-count"></span></summary><ul class="discourse-list"></ul>';
						fold.querySelector("span")!.textContent =
							names.find(([id]) => id === key)?.[1] ?? "Other";
						const rank = (id: string) => {
							const at = names.findIndex(([name]) => name === id);
							return at < 0 ? names.length : at;
						};
						const after = folds().find(
							(item) => rank(item.dataset.collection ?? "") > rank(key),
						);
						grid.insertBefore(
							fold,
							after ?? document.getElementById("reference-cards-mount"),
						);
					}
					fold.querySelector("ul")!.append(referenceRow(post));
				}
				for (const list of grid.querySelectorAll("ul.discourse-list")) {
					list.append(
						...[...list.children].sort((a, b) =>
							compareDiscourseIds(
								(a as HTMLElement).dataset.id ?? "",
								(b as HTMLElement).dataset.id ?? "",
							),
						),
					);
				}
				recount();
				apply();
			},
			remove: () => {
				for (const row of grid.querySelectorAll(".entry-row--reference")) row.remove();
				recount();
				apply();
			},
		},
	});
	apply();
}

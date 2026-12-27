import { collectionLayoutDebugLog } from "./collectionLayoutDebug";
import {
	deleteRefParam,
	getStoredRefMode,
	initRefModeFromUrl,
	setRefParam,
	setRefParamOff,
	setStoredRefMode,
} from "./refModeClient";
import { getRefParamFromUrl } from "./urlRefParam";
import { compareDiscourseIds } from "./discourseSort";
import { slugMatchesCollectionPattern } from "./collectionPatterns";
import { transformId } from "./transformId";
import { referenceEntriesToAppend } from "./referenceEntriesToAppend";

export interface ReferenceDiscourseCardsInitOptions {
	gridId?: string;
	mountId?: string;
	dataScriptId?: string;
	/** Re-apply client filter after ref cards change (CollectionLayout). */
	onAfterSync?: () => void;
	/** Sync collection count badges when ref mode changes (CollectionLayout). */
	onRefModeChange?: (refOn: boolean) => void;
	getActiveFilter?: () => string;
	applyFilter?: (filter: string) => void;
	syncRefToggleVisibility?: (visible: boolean) => void;
	/** Draw and remove the references as something other than cards. */
	renderer?: {
		add: (posts: ReferencePost[]) => void;
		remove: () => void;
	};
}

const isDev = import.meta.env.DEV;

function debugLog(...args: unknown[]) {
	if (isDev) console.log("[ref-discourse-cards]", ...args);
}

function discourseLinkParams(refOn: boolean) {
	const params = new URLSearchParams();
	if (refOn) params.set("ref", "true");
	const paliMode = localStorage.getItem("paliMode") === "true";
	const layout = localStorage.getItem("layout") || "interleaved";
	if (paliMode) params.set("pli", "true");
	if (layout === "split") params.set("layout", layout);
	return params;
}

function discourseLinkHref(slug: string, refOn = true) {
	const base = `/${slug}`;
	const params = discourseLinkParams(refOn);
	const qs = params.toString();
	return qs ? `${base}?${qs}` : base;
}

function escapeHtml(text: string) {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function slugFromPostItem(post: Element) {
	const href =
		post.querySelector("a.post-link")?.getAttribute("data-base-href") ||
		"";
	return href.replace(/^\//, "");
}

export type ReferencePost = {
	slug: string;
	title: string;
	description: string;
	volpage?: string;
};

const referencePostRequests = new Map<string, Promise<ReferencePost[]>>();

/**
 * Collection pages inline the JSON; `/on` pages point `data-src` at a static
 * file so the list only downloads once the reader turns references on.
 */
function getReferencePostsData(
	dataScriptId: string,
): ReferencePost[] | Promise<ReferencePost[]> {
	const el = document.getElementById(dataScriptId);
	const src = el?.getAttribute("data-src");
	if (src) {
		let request = referencePostRequests.get(src);
		if (!request) {
			request = fetch(src)
				.then((res) => {
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					return res.json() as Promise<ReferencePost[]>;
				})
				.catch((err) => {
					referencePostRequests.delete(src);
					console.error("[ref-discourse-cards] reference list failed to load", err);
					return [];
				});
			referencePostRequests.set(src, request);
		}
		return request;
	}
	if (!el?.textContent?.trim()) {
		debugLog("reference-posts-data element missing or empty");
		return [];
	}
	try {
		const data = JSON.parse(el.textContent);
		debugLog("parsed referencePostsData", { count: data.length });
		return data;
	} catch (err) {
		console.error("[ref-discourse-cards] JSON parse failed", err);
		return [];
	}
}

const REFERENCE_CARD_CLASS =
	"post-item post-item--reference not-prose relative flex flex-col w-full p-5 mt-[1em] mb-[0.8em] rounded-2xl border border-dashed border-[color:color-mix(in_srgb,var(--surface-border)_70%,transparent)] bg-[color:color-mix(in_srgb,var(--surface-elevated)_85%,transparent)] opacity-80 hover:opacity-100 shadow-none hover:shadow-sm text-[var(--surface-ink)] transition-shadow duration-200";

/** Parses every card in one pass; per-card innerHTML dominated large topics. */
function renderReferenceCards(entries: ReferencePost[]): HTMLElement[] {
	const template = document.createElement("template");
	template.innerHTML = entries.map(referenceCardHtml).join("");
	return [...template.content.children] as HTMLElement[];
}

function referenceCardHtml(entry: ReferencePost) {
	const href = discourseLinkHref(entry.slug);
	const volpageHtml = entry.volpage
		? `<span class="post-card-volpage text-xs font-normal tracking-wide text-[var(--text-muted)] whitespace-nowrap tabular-nums" title="${escapeHtml(entry.volpage)}">${escapeHtml(entry.volpage)}</span>`
		: "";
	return `<div class="${REFERENCE_CARD_CLASS}" data-slug="${escapeHtml(entry.slug)}">
			<div class="flex items-start justify-between">
				<div class="flex items-start flex-grow">
					<div class="min-w-0 pr-4">
						<h2 class="my-0 text-base sm:text-lg font-semibold text-text leading-snug">
							<a href="${escapeHtml(href)}" class="post-link text-[var(--text-muted)] hover:text-[var(--link-color)] id font-normal" data-base-href="/${escapeHtml(entry.slug)}">
								${escapeHtml(transformId(entry.slug))}&nbsp;<span style="color:var(--text-color)">${escapeHtml(entry.title)}</span>
							</a>
							<span class="post-card-ref-badge" title="Reference translation">Ref</span>
						</h2>
					</div>
				</div>
			</div>
			<div class="${entry.volpage ? "post-card-body" : ""}">
				<p class="mt-2 text-text line-clamp-3 md:line-clamp-2 text-sm sm:text-base">${escapeHtml(entry.description || "")}</p>
				${volpageHtml}
			</div>
		</div>`;
}

function sortPostsGrid(grid: HTMLElement) {
	const items = [...grid.querySelectorAll(":scope > .post-item")];
	items.sort((a, b) =>
		compareDiscourseIds(slugFromPostItem(a), slugFromPostItem(b)),
	);
	for (const item of items) {
		grid.appendChild(item);
	}
}

function revealVaggaSection(section: HTMLElement | null) {
	section?.classList.remove("hidden");
	section?.closest(".book-section")?.classList.remove("hidden");
}

function hideEmptyVaggaSections(grid: HTMLElement) {
	for (const section of grid.querySelectorAll<HTMLElement>(
		".vagga-section[id]",
	)) {
		const postsGrid = section.querySelector(":scope > .posts-grid");
		const hasPosts = postsGrid?.querySelector(":scope > .post-item");
		section.classList.toggle("hidden", !hasPosts);
	}
}

function isSectionedLayout(grid: HTMLElement): boolean {
	return !!(
		grid.querySelector(":scope > .book-section") ||
		grid.querySelector(":scope > .vagga-section")
	);
}

function findFlatBookPostsGrid(
	grid: HTMLElement,
	bookSlug: string,
): HTMLElement | null {
	const book = grid.querySelector<HTMLElement>(
		`:scope > .book-section#${CSS.escape(bookSlug)}`,
	);
	if (!book) return null;
	return book.querySelector<HTMLElement>(
		":scope .book-flat-section > .posts-grid",
	);
}

function findVaggaSectionElement(
	grid: HTMLElement,
	slug: string,
): HTMLElement | null {
	for (const section of grid.querySelectorAll<HTMLElement>(
		":scope > .book-section .vagga-section[id], :scope > .vagga-section[id]",
	)) {
		if (slugMatchesCollectionPattern(slug, section.id)) {
			return section;
		}
	}
	return null;
}

function findTargetPostsGrid(
	grid: HTMLElement,
	slug: string,
): HTMLElement | null {
	const vaggaSection = findVaggaSectionElement(grid, slug);
	const vaggaGrid = vaggaSection?.querySelector<HTMLElement>(
		":scope > .posts-grid",
	);
	if (vaggaGrid) return vaggaGrid;

	const bookMatch = slug.match(/^([a-z]+\d+)/);
	if (bookMatch) {
		return findFlatBookPostsGrid(grid, bookMatch[1]);
	}
	return null;
}

function sortDiscourseGrid(grid: HTMLElement, mountId: string) {
	const bookScoped = grid.querySelector(":scope > .book-section");
	if (bookScoped) {
		for (const postsGrid of grid.querySelectorAll<HTMLElement>(
			".book-section .posts-grid",
		)) {
			sortPostsGrid(postsGrid);
		}
		return;
	}

	const sectioned = grid.querySelector(":scope > .vagga-section");
	if (sectioned) {
		for (const postsGrid of grid.querySelectorAll<HTMLElement>(
			":scope > .vagga-section .posts-grid",
		)) {
			sortPostsGrid(postsGrid);
		}
		return;
	}

	const mount = document.getElementById(mountId);
	const items = [...grid.querySelectorAll(":scope > .post-item")];
	items.sort((a, b) =>
		compareDiscourseIds(slugFromPostItem(a), slugFromPostItem(b)),
	);
	for (const item of items) {
		grid.insertBefore(item, mount);
	}
	debugLog("sorted discourse grid", { total: items.length });
}

export function initReferenceDiscourseCards(
	options: ReferenceDiscourseCardsInitOptions = {},
) {
	const gridId = options.gridId ?? "discourses-grid";
	const mountId = options.mountId ?? "reference-cards-mount";
	const dataScriptId = options.dataScriptId ?? "reference-posts-data";

	const grid = document.getElementById(gridId);
	if (!grid) return;

	const mount = document.getElementById(mountId);
	if (!mount) return;

	const defaultOnIfUnset = grid.getAttribute("data-default-ref-on") === "true";

	function resolvePageRefMode(
		params: URLSearchParams = new URLSearchParams(window.location.search),
	) {
		const fromUrl = getRefParamFromUrl(params);
		if (fromUrl !== null) return fromUrl;
		if (getStoredRefMode()) return true;
		return defaultOnIfUnset;
	}

	function updateDiscoursePostLinks() {
		const refOn = resolvePageRefMode();
		const params = discourseLinkParams(refOn);
		const qs = params.toString();
		document.querySelectorAll("a.post-link").forEach((link) => {
			const baseHref = link.getAttribute("data-base-href");
			if (!baseHref) return;
			(link as HTMLAnchorElement).href = qs
				? `${baseHref}?${qs}`
				: baseHref;
		});
	}

	function removeReferenceCards() {
		if (options.renderer) {
			options.renderer.remove();
			return;
		}
		grid
			?.querySelectorAll(".post-item--reference")
			.forEach((el) => el.remove());
		if (grid) hideEmptyVaggaSections(grid);
		debugLog("removed reference cards");
	}

	function loadReferenceCards(referencePostsData: ReferencePost[]) {
		if (options.renderer) {
			options.renderer.add(referencePostsData);
			updateDiscoursePostLinks();
			return;
		}
		const nativeSlugs = new Set(
			[
				...(grid?.querySelectorAll(
					".post-item:not(.post-item--reference) a.post-link",
				) ?? []),
			].map(
				(a) =>
					a.getAttribute("data-base-href")?.replace(/^\//, "") || "",
			),
		);
		const shownRefSlugs = new Set(
			[
				...(grid?.querySelectorAll(
					".post-item--reference a.post-link",
				) ?? []),
			].map(
				(a) =>
					a.getAttribute("data-base-href")?.replace(/^\//, "") || "",
			),
		);
		debugLog("existing slugs on page", {
			native: nativeSlugs.size,
			shownRefs: shownRefSlugs.size,
		});

		const refs = referenceEntriesToAppend(
			referencePostsData,
			nativeSlugs,
			shownRefSlugs,
		);
		debugLog("refs to append", {
			total: referencePostsData.length,
			afterDedup: refs.length,
		});

		if (!refs.length) {
			debugLog("no reference cards to append");
			hideEmptyVaggaSections(grid);
			return;
		}

		const cards = renderReferenceCards(refs);

		if (isSectionedLayout(grid)) {
			const unmatched: HTMLElement[] = [];
			refs.forEach((entry, i) => {
				const card = cards[i];
				const postsGrid = findTargetPostsGrid(grid, entry.slug);
				if (postsGrid) {
					const section = postsGrid.closest<HTMLElement>(
						".vagga-section, .book-flat-section",
					);
					revealVaggaSection(section);
					postsGrid.appendChild(card);
				} else {
					unmatched.push(card);
				}
			});
			for (const card of unmatched) {
				const otherSection = grid.querySelector<HTMLElement>(
					":scope > .vagga-section:not([id]) .posts-grid, .book-section .book-flat-section .posts-grid",
				);
				(otherSection ?? grid).appendChild(card);
			}
			sortDiscourseGrid(grid, mountId);
		} else {
			// Sort once and insert everything in a single DOM operation.
			const items = [
				...grid.querySelectorAll<HTMLElement>(":scope > .post-item"),
				...cards,
			];
			items.sort((a, b) =>
				compareDiscourseIds(slugFromPostItem(a), slugFromPostItem(b)),
			);
			const fragment = document.createDocumentFragment();
			fragment.append(...items);
			grid.insertBefore(fragment, mount);
		}

		hideEmptyVaggaSections(grid);
		debugLog("appended reference cards", {
			count: refs.length,
			postItems: grid?.querySelectorAll(".post-item").length,
		});
	}

	let syncGeneration = 0;

	function syncReferenceDiscourseCards(refOn = resolvePageRefMode()) {
		debugLog("syncReferenceDiscourseCards", {
			refOn,
			search: window.location.search,
		});
		const generation = ++syncGeneration;

		const finish = () => {
			if (options.applyFilter && options.getActiveFilter) {
				options.applyFilter(options.getActiveFilter());
			}
			options.onAfterSync?.();
			options.onRefModeChange?.(refOn);
		};

		if (!refOn) {
			removeReferenceCards();
			finish();
			return;
		}

		const data = getReferencePostsData(dataScriptId);
		if (Array.isArray(data)) {
			loadReferenceCards(data);
			finish();
			return;
		}
		void data.then((posts) => {
			// The reader may have toggled again while the list was loading.
			if (generation !== syncGeneration) return;
			loadReferenceCards(posts);
			finish();
		});
	}

	function syncRefToggleState(active: boolean) {
		for (const toggleRef of document.querySelectorAll(".toggle-ref")) {
			toggleRef.classList.toggle("filter-toolbar-btn--active", active);
			toggleRef.setAttribute("aria-pressed", active ? "true" : "false");
		}
		collectionLayoutDebugLog("syncRefToggleState", {
			active,
			refParam: new URLSearchParams(window.location.search).get("ref"),
			toggleCount: document.querySelectorAll(".toggle-ref").length,
			toggles: [...document.querySelectorAll(".toggle-ref")].map((el) => ({
				ariaPressed: el.getAttribute("aria-pressed"),
				hasActiveClass: el.classList.contains("filter-toolbar-btn--active"),
			})),
		});
	}

	function syncRefToggleVisibility(visible: boolean) {
		const hasRefData = !!document.getElementById(dataScriptId);
		const show = visible && hasRefData;
		for (const toggleRef of document.querySelectorAll(
			".toggle-ref--discourses",
		)) {
			toggleRef.classList.toggle("hidden", !show);
		}
		options.syncRefToggleVisibility?.(show);
	}

	const showRef = initRefModeFromUrl({ defaultOnIfUnset });
	syncRefToggleVisibility(true);
	syncRefToggleState(showRef);
	syncReferenceDiscourseCards(showRef);
	updateDiscoursePostLinks();

	for (const toggleRef of document.querySelectorAll(".toggle-ref")) {
		toggleRef.addEventListener("click", (e) => {
			e.preventDefault();
			const url = new URL(window.location.href);
			const wasOn = resolvePageRefMode(url.searchParams);
			debugLog("toggle clicked", { wasOn });

			if (wasOn) {
				if (defaultOnIfUnset) setRefParamOff(url);
				else deleteRefParam(url);
				setStoredRefMode(false);
				syncRefToggleState(false);
				window.history.replaceState({}, "", url);
				syncReferenceDiscourseCards(false);
				updateDiscoursePostLinks();
				return;
			}

			setRefParam(url);
			setStoredRefMode(true);
			syncRefToggleState(true);
			window.history.replaceState({}, "", url);
			syncReferenceDiscourseCards(true);
			updateDiscoursePostLinks();
		});
	}

	return {
		syncRefToggleVisibility,
		syncReferenceDiscourseCards,
		updateDiscoursePostLinks,
	};
}

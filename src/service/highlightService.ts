/**
 * Client-side highlight state for the current page.
 *
 * `spans` is the source of truth: edits change the list and repaint, and the
 * list is what gets saved. Spans whose block is not rendered on this page
 * (Pāli spans on an English-only view) are kept untouched.
 */

import type { HighlightSegment } from "../types/notes";
import { highlightSlugFromUrl } from "../utils/highlightSlug";
import type { StoredHighlightDoc } from "../utils/pageUserStateClient";
import { activeReportAnswerBody } from "../utils/researchHighlightBridge";
import {
	addPieces,
	anchorsFromPieces,
	buildBlockIndex,
	buildHighlightDocument,
	clearHighlightMarks,
	erasePieces,
	overlappingNote,
	paintHighlights,
	paintNotes,
	parseHighlightDocument,
	piecesFromRange,
	piecesOverlapSpans,
	spansFromLegacySegments,
	type DiscourseNote,
	type HighlightColor,
	type HighlightSpan,
} from "../utils/stableHighlight";

let spans: HighlightSpan[] = [];
let notes: DiscourseNote[] = [];
/** Review-room snapshots from the loaded doc, kept for blocks not on this page. */
let storedSegments: Record<string, HighlightSegment> = {};
let persistChain: Promise<void> = Promise.resolve();

/** Dynamic context for SPA surfaces like Research reports on `/search`. */
let activeSlugOverride: string | null = null;
let activeMetaOverride: { title: string; description: string } | null = null;
let activeScopeOverride: HTMLElement | null = null;
let loadGeneration = 0;

function getRoot(): HTMLElement | null {
	return document.getElementById("highlight-root");
}

function getScope(): HTMLElement | null {
	if (activeScopeOverride && activeScopeOverride.isConnected) {
		return activeScopeOverride;
	}
	const root = getRoot();
	if (!root) return null;
	if (root.dataset.highlightScope === "report") {
		return activeReportAnswerBody(root);
	}
	return root;
}

export function getActiveHighlightSlug(): string {
	return activeSlugOverride ?? highlightSlugFromUrl(window.location.href);
}

/**
 * Update the active highlight target (used by Research reports when rendering
 * or switching between reports in place). Returns true when the slug changed.
 */
export function setHighlightContext(ctx: {
	slug: string | null;
	title?: string;
	description?: string;
	scope?: HTMLElement | null;
}): boolean {
	const prev = activeSlugOverride;
	activeSlugOverride = ctx.slug;
	activeMetaOverride =
		ctx.slug !== null
			? {
					title: ctx.title || "",
					description: ctx.description || "",
				}
			: null;
	activeScopeOverride = ctx.scope ?? null;
	const changed = prev !== ctx.slug;
	if (changed) loadGeneration += 1;
	return changed;
}

/** Reset in-memory highlights & remove DOM marks without deleting saved data. */
export function clearHighlightState(): void {
	loadGeneration += 1;
	spans = [];
	notes = [];
	storedSegments = {};
	const scope = getScope() ?? getRoot();
	if (scope) clearHighlightMarks(scope);
}

export function getHighlightSpans(): HighlightSpan[] {
	return spans;
}

export function getDiscourseNotes(): DiscourseNote[] {
	return notes;
}

export function restoreHighlights(state: {
	highlights: StoredHighlightDoc | null;
	legacyHighlights?: StoredHighlightDoc[];
}): void {
	const scope = getScope();
	if (!scope) return;

	const doc = parseHighlightDocument(state.highlights?.highlightDocument);
	let migrated = false;
	if (doc) {
		spans = doc.spans;
		notes = doc.notes;
		storedSegments =
			(state.highlights?.highlightSegments as Record<string, HighlightSegment>) ??
			{};
	} else {
		const sources = state.highlights
			? [state.highlights]
			: (state.legacyHighlights ?? []);
		let recovered: HighlightSpan[] = [];
		for (const source of sources) {
			recovered = spansFromLegacySegments(
				source.highlightSegments,
				scope,
				recovered,
			);
		}
		spans = recovered;
		notes = [];
		storedSegments = {};
		migrated = spans.length > 0;
	}

	repaintHighlights();
	if (migrated) persist();
}

export function repaintHighlights(): void {
	const scope = getScope();
	if (!scope) return;
	spans = paintHighlights(scope, spans);
	notes = paintNotes(scope, notes);
}

export function highlightRange(range: Range, color: HighlightColor): boolean {
	const scope = getScope();
	if (!scope) return false;
	const index = buildBlockIndex(scope);
	const pieces = piecesFromRange(range, scope, undefined, index);
	if (pieces.length === 0) return false;
	spans = addPieces(spans, pieces, color, index);
	repaintHighlights();
	persist();
	return true;
}

export function eraseRange(range: Range): boolean {
	const scope = getScope();
	if (!scope) return false;
	const index = buildBlockIndex(scope);
	const pieces = piecesFromRange(range, scope, undefined, index);
	if (!piecesOverlapSpans(spans, pieces)) return false;
	spans = erasePieces(spans, pieces, index);
	repaintHighlights();
	persist();
	return true;
}

export function noteForRange(range: Range): DiscourseNote | null {
	const scope = getScope();
	if (!scope || notes.length === 0) return null;
	return overlappingNote(notes, piecesFromRange(range, scope));
}

export function saveNote(range: Range, text: string): DiscourseNote | null {
	const scope = getScope();
	const body = text.replace(/\u0000/g, "").trim();
	if (!scope || !body) return null;
	const index = buildBlockIndex(scope);
	const pieces = piecesFromRange(range, scope, undefined, index);
	if (pieces.length === 0 || overlappingNote(notes, pieces)) return null;
	const spansForNote = anchorsFromPieces(pieces, index);
	if (spansForNote.length === 0) return null;
	const note: DiscourseNote = {
		id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
		text: body.slice(0, 2000),
		spans: spansForNote,
	};
	notes = [...notes, note];
	repaintHighlights();
	persist();
	return note;
}

export function updateNote(id: string, text: string): boolean {
	const body = text.replace(/\u0000/g, "").trim().slice(0, 2000);
	if (!body || !notes.some((note) => note.id === id)) return false;
	notes = notes.map((note) => (note.id === id ? { ...note, text: body } : note));
	persist();
	return true;
}

export function deleteNote(id: string): boolean {
	if (!notes.some((note) => note.id === id)) return false;
	notes = notes.filter((note) => note.id !== id);
	repaintHighlights();
	persist();
	return true;
}

export function rangeHasHighlight(range: Range): boolean {
	const scope = getScope();
	if (!scope || spans.length === 0) return false;
	return piecesOverlapSpans(spans, piecesFromRange(range, scope));
}

function segmentId(key: string): string {
	return key.replace(/[./]/g, "_");
}

/** Paragraph order that holds across views: Pāli before its English pair. */
function keyOrder(key: string): number | null {
	const m = /^(en|pli):(\d+)$/.exec(key);
	if (!m) return null;
	return Number(m[2]) * 1000 + (m[1] === "pli" ? 0 : 500);
}

function buildReviewSegments(scope: HTMLElement): Record<string, HighlightSegment> {
	const keys = new Set(spans.map((s) => s.block));
	for (const note of notes) {
		for (const span of note.spans) keys.add(span.block);
	}
	const out: Record<string, HighlightSegment> = {};
	let base = 0;
	let bump = 0;
	for (const ref of buildBlockIndex(scope).canonical) {
		const keyed = keyOrder(ref.key);
		if (keyed !== null) {
			base = keyed;
			bump = 0;
		} else {
			bump++;
		}
		if (!keys.has(ref.key)) continue;
		const snapshot = ref.el.cloneNode(true) as HTMLElement;
		snapshot
			.querySelectorAll(".note-cue, .paragraph-num")
			.forEach((node) => node.remove());
		out[segmentId(ref.key)] = {
			containerHTML: snapshot.outerHTML,
			highlightText: spans
				.filter((s) => s.block === ref.key)
				.sort((a, b) => a.start - b.start)
				.map((s) => s.quote)
				.join(" ... "),
			domPath: ref.key,
			order: keyed ?? base + bump,
		};
	}
	for (const key of keys) {
		const id = segmentId(key);
		if (!out[id] && storedSegments[id]) out[id] = storedSegments[id];
	}
	return out;
}

interface PendingHighlightWrite {
	slug: string;
	empty: boolean;
	title: string;
	description: string;
	highlightDocument: ReturnType<typeof buildHighlightDocument>;
	highlightSegments: Record<string, HighlightSegment>;
}

function captureWritePayload(): PendingHighlightWrite | null {
	const root = getRoot();
	const scope = getScope();
	if (!root || !scope) return null;
	const slug = getActiveHighlightSlug();
	if (!slug || slug === "/search") return null;

	const empty = spans.length === 0 && notes.length === 0;
	const highlightSegments = empty ? {} : buildReviewSegments(scope);
	storedSegments = highlightSegments;

	return {
		slug,
		empty,
		title: activeMetaOverride?.title || root.dataset.title || "",
		description:
			activeMetaOverride?.description || root.dataset.description || "",
		highlightDocument: buildHighlightDocument([...spans], [...notes]),
		highlightSegments,
	};
}

function persist(): void {
	const payload = captureWritePayload();
	if (!payload) return;
	persistChain = persistChain
		.then(() => writeHighlights(payload))
		.catch((error) => {
			console.error("[highlight] Error persisting highlights:", error);
		});
}

async function writeHighlights(payload: PendingHighlightWrite): Promise<void> {
	if (payload.empty) {
		await fetch("/api/highlights/delete", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ slug: payload.slug }),
		});
		return;
	}

	const response = await fetch("/api/highlights/add", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			slug: payload.slug,
			highlights: {
				title: payload.title,
				description: payload.description,
				highlightDocument: payload.highlightDocument,
				highlightSegments: payload.highlightSegments,
			},
		}),
	});
	const data = await response.json();
	if (data.error) console.error("[highlight] Server reported error:", data.error);
}

/** Fetch highlights for `slugOverride` (or the current page/report) and paint them. */
export async function fetchAndRestoreHighlights(
	slugOverride?: string,
): Promise<void> {
	const slug = slugOverride ?? getActiveHighlightSlug();
	if (!slug || slug === "/search") return;
	const gen = ++loadGeneration;
	const response = await fetch(
		`/api/highlights/get?slug=${encodeURIComponent(slug)}`,
	);
	const data = await response.json();
	if (gen !== loadGeneration) return;
	if (data.error) return;
	restoreHighlights({
		highlights: data.highlights ?? null,
		legacyHighlights: data.legacyHighlights ?? [],
	});
}

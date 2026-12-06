/**
 * Typed bridge between `AiModeApp` (research reports) and `HighlightLayout`.
 *
 * `AiModeApp` renders reports dynamically (including SPA switching between
 * reports on `/search?mode=research&research=...` and client hydration on
 * `/research/:slug`). Publishing context onto `globalThis` + a DOM custom event
 * avoids any script-load ordering race between the two module scripts.
 */

export const RESEARCH_HIGHLIGHT_CONTEXT_EVENT =
	"research-report-highlight-context";
export const RESEARCH_REVISE_SELECTION_EVENT =
	"research-report-revise-selection";

export interface ResearchReportHighlightContext {
	/** Canonical highlight slug for the active report, or null when none is open. */
	slug: string | null;
	title: string;
	description: string;
	/** True while previewing an older version or while a revision is running. */
	readOnly: boolean;
	/** True when the Revise selection action should be folded into the menu. */
	canRevise: boolean;
}

export interface ResearchReviseSelectionDetail {
	range: Range;
	text: string;
}

const BRIDGE_GLOBAL_KEY = "__wotbResearchHighlightContext";

export function publishResearchReportHighlightContext(
	ctx: ResearchReportHighlightContext,
	doc: Document | null | undefined = typeof document !== "undefined"
		? document
		: null,
): void {
	(globalThis as Record<string, unknown>)[BRIDGE_GLOBAL_KEY] = ctx;
	if (!doc || typeof CustomEvent === "undefined") return;
	doc.dispatchEvent(
		new CustomEvent<ResearchReportHighlightContext>(
			RESEARCH_HIGHLIGHT_CONTEXT_EVENT,
			{ detail: ctx },
		),
	);
}

export function getResearchReportHighlightContext(): ResearchReportHighlightContext | null {
	const value = (globalThis as Record<string, unknown>)[BRIDGE_GLOBAL_KEY];
	return value && typeof value === "object"
		? (value as ResearchReportHighlightContext)
		: null;
}

export function dispatchResearchReviseSelection(
	detail: ResearchReviseSelectionDetail,
	doc: Document | null | undefined = typeof document !== "undefined"
		? document
		: null,
): void {
	if (!doc || typeof CustomEvent === "undefined") return;
	doc.dispatchEvent(
		new CustomEvent<ResearchReviseSelectionDetail>(
			RESEARCH_REVISE_SELECTION_EVENT,
			{ detail },
		),
	);
}

/**
 * Canonical highlight slug for a rendered Research report turn, or null if the
 * turn cannot be stably addressed.
 */
export function resolveResearchReportHighlightSlug(input: {
	shareMode: boolean;
	shareSlug?: string | null;
	researchJobId?: string | null;
	fromSample?: boolean;
	sampleSlug?: string | null;
}): string | null {
	const shareSlug = (input.shareSlug || "").trim().toLowerCase();
	if (input.shareMode && shareSlug && !shareSlug.includes("/")) {
		return `/research/${shareSlug}`;
	}
	const sampleSlug = (input.sampleSlug || "").trim().toLowerCase();
	if (input.fromSample && sampleSlug) {
		return `/search?mode=research&sample=${encodeURIComponent(sampleSlug)}`;
	}
	const jobId = (input.researchJobId || "").replace(/\s+/g, "").trim();
	if (jobId) {
		return `/search?mode=research&research=${encodeURIComponent(jobId)}`;
	}
	return null;
}

const REPORT_ALWAYS_EXCLUDED_SELECTOR =
	".ai-report-diagram, .ai-report-mermaid, .popover-content, .tm-popover-overlay, .bottom-popover, .highlight-menu, .note-card";

function elementOf(node: Node): Element | null {
	return node.nodeType === Node.ELEMENT_NODE
		? (node as Element)
		: node.parentElement;
}

/**
 * Resolve the active report's `.ai-answer-body` container, preferring the
 * latest turn when multiple turns exist in `#ai-thread`.
 */
export function activeReportAnswerBody(
	root: ParentNode | null | undefined,
): HTMLElement | null {
	if (!root) return null;
	return (
		root.querySelector<HTMLElement>(
			".ai-turn:last-child .ai-report .ai-answer-body",
		) ?? root.querySelector<HTMLElement>(".ai-report .ai-answer-body")
	);
}

function selectedSliceOfTextNode(range: Range, node: Text): string {
	const value = node.nodeValue ?? "";
	if (!value) return "";
	const start = node === range.startContainer ? range.startOffset : 0;
	const end = node === range.endContainer ? range.endOffset : value.length;
	if (end <= start) return "";
	return value.slice(start, end);
}

function classifyReportTextNode(
	node: Text,
): { body: HTMLElement | null; skip: boolean; reject: boolean } {
	const el = node.parentElement;
	if (!el) return { body: null, skip: false, reject: true };
	const body = el.closest<HTMLElement>(".ai-report .ai-answer-body");
	if (!body) return { body: null, skip: false, reject: true };
	if (el.closest(REPORT_ALWAYS_EXCLUDED_SELECTOR)) {
		return { body, skip: false, reject: true };
	}
	if (el.closest(".ai-change-removed")) {
		// Hidden diff ghosts stay in the DOM while "Show changes" is off;
		// ignore them so selections spanning paragraphs still work.
		const changesVisible = Boolean(body.closest(".ai-report.is-show-changes"));
		return { body, skip: !changesVisible, reject: changesVisible };
	}
	return { body, skip: false, reject: false };
}

/**
 * Returns the `.ai-report .ai-answer-body` container if the entire selection
 * lies inside highlightable prose of one research report, else null.
 *
 * Inspects the text nodes actually contributing non-whitespace characters to
 * `range`, so browser triple-click / boundary-offset quirks (`endOffset === 0`
 * on the next sibling or parent) and hidden `.ai-change-removed` diff ghosts
 * do not falsely reject valid prose selections.
 */
export function selectionWithinReportBody(range: Range): HTMLElement | null {
	if (range.collapsed) return null;

	// Fast path: selection lies inside a single Text node.
	if (
		range.startContainer === range.endContainer &&
		range.startContainer.nodeType === Node.TEXT_NODE
	) {
		const textNode = range.startContainer as Text;
		if (!selectedSliceOfTextNode(range, textNode).trim()) return null;
		const status = classifyReportTextNode(textNode);
		return status.reject || status.skip ? null : status.body;
	}

	const ancestor = range.commonAncestorContainer;
	const doc = ancestor.ownerDocument;
	if (!doc || typeof doc.createTreeWalker !== "function") return null;

	const walker = doc.createTreeWalker(ancestor, 4 /* NodeFilter.SHOW_TEXT */);
	let body: HTMLElement | null = null;
	let matchedText = false;

	let current = walker.nextNode();
	while (current) {
		const textNode = current as Text;
		let intersects = false;
		try {
			intersects = range.intersectsNode(textNode);
		} catch {
			intersects = false;
		}
		if (intersects && selectedSliceOfTextNode(range, textNode).trim()) {
			const status = classifyReportTextNode(textNode);
			if (status.reject) return null;
			if (!status.skip) {
				if (!status.body) return null;
				if (!body) body = status.body;
				else if (body !== status.body) return null;
				matchedText = true;
			}
		}
		current = walker.nextNode();
	}

	return matchedText ? body : null;
}

/**
 * True when `#highlight-menu` owns text selections on the active research
 * report (signed-in user on a highlightable report), so the standalone
 * `[data-ai-revise-float]` chip should stay hidden to avoid overlap.
 */
export function highlightMenuOwnsReportSelection(
	doc: Document | null | undefined = typeof document !== "undefined"
		? document
		: null,
): boolean {
	if (!doc) return false;
	const root = doc.getElementById("highlight-root");
	if (!root) return false;
	if (root.dataset.highlightScope !== "report") return false;
	if (root.dataset.authenticated !== "true") return false;
	const ctx = getResearchReportHighlightContext();
	return Boolean(ctx?.slug);
}

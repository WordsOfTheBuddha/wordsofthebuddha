import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JSDOM } from "jsdom";
import {
	activeReportAnswerBody,
	dispatchResearchReviseSelection,
	getResearchReportHighlightContext,
	highlightMenuOwnsReportSelection,
	publishResearchReportHighlightContext,
	RESEARCH_HIGHLIGHT_CONTEXT_EVENT,
	RESEARCH_REVISE_SELECTION_EVENT,
	resolveResearchReportHighlightSlug,
	selectionWithinReportBody,
} from "./researchHighlightBridge";
import { updateMenuPosition } from "../service/selectionHandler";

function installDom(html: string): Document {
	const dom = new JSDOM(`<!DOCTYPE html><html><body>${html}</body></html>`);
	const { window } = dom;
	globalThis.window = window as unknown as Window & typeof globalThis;
	globalThis.document = window.document;
	globalThis.Node = window.Node;
	globalThis.Element = window.Element;
	globalThis.HTMLElement = window.HTMLElement;
	globalThis.Range = window.Range;
	globalThis.CustomEvent = window.CustomEvent;
	return window.document;
}

describe("researchHighlightBridge", () => {
	it("resolves canonical highlight slugs for shared, job, and sample reports", () => {
		assert.equal(
			resolveResearchReportHighlightSlug({
				shareMode: true,
				shareSlug: "Five-Aggregates",
				researchJobId: "job_1",
			}),
			"/research/five-aggregates",
		);
		assert.equal(
			resolveResearchReportHighlightSlug({
				shareMode: false,
				researchJobId: "job_abc",
			}),
			"/search?mode=research&research=job_abc",
		);
		assert.equal(
			resolveResearchReportHighlightSlug({
				shareMode: false,
				fromSample: true,
				sampleSlug: "jhana-factors",
			}),
			"/search?mode=research&sample=jhana-factors",
		);
		assert.equal(
			resolveResearchReportHighlightSlug({
				shareMode: false,
			}),
			null,
		);
	});

	it("accepts selections inside report prose and rejects chrome or diff ghosts", () => {
		const doc = installDom(`
			<div id="highlight-root" data-highlight-scope="report" data-authenticated="true">
				<p id="outside">Search result snippet</p>
				<div class="ai-answer ai-report">
					<div class="ai-answer-body">
						<p id="prose">Dependent co-arising describes conditionality.</p>
						<details class="ai-change-removed"><p id="removed">Removed text</p></details>
						<div class="ai-report-mermaid"><p id="diagram">Mermaid node</p></div>
					</div>
				</div>
			</div>
		`);

		const rangeOf = (id: string) => {
			const el = doc.getElementById(id)!;
			const range = doc.createRange();
			range.selectNodeContents(el.firstChild!);
			return range;
		};

		assert.ok(selectionWithinReportBody(rangeOf("prose")));
		assert.equal(selectionWithinReportBody(rangeOf("outside")), null);
		assert.equal(selectionWithinReportBody(rangeOf("removed")), null);
		assert.equal(selectionWithinReportBody(rangeOf("diagram")), null);
	});

	it("allows prose selections spanning hidden diff ghosts and triple-click boundary offsets", () => {
		const doc = installDom(`
			<div id="highlight-root" data-highlight-scope="report" data-authenticated="true">
				<div class="ai-answer ai-report" id="report">
					<div class="ai-answer-body" id="body">
						<p id="p1">First paragraph on impermanence.</p>
						<details class="ai-change-removed" id="ghost"><p id="ghost-text">Removed line</p></details>
						<p id="p2">Second paragraph with similes.</p>
						<div class="ai-report-mermaid" id="mermaid"><p>Diagram</p></div>
						<p id="p3">Final paragraph before footer.</p>
					</div>
					<div class="ai-report-foot" id="foot"><button>Copy</button></div>
				</div>
			</div>
		`);

		const body = doc.getElementById("body")!;
		const p1Text = doc.getElementById("p1")!.firstChild!;
		const p2Text = doc.getElementById("p2")!.firstChild!;
		const p3Text = doc.getElementById("p3")!.firstChild!;

		// Selection across p1 and p2 spanning a hidden .ai-change-removed ghost
		const spanHidden = doc.createRange();
		spanHidden.setStart(p1Text, 0);
		spanHidden.setEnd(p2Text, p2Text.nodeValue!.length);
		assert.equal(selectionWithinReportBody(spanHidden), body);

		// When "Show changes" is enabled, spanning the visible removed block is rejected
		doc.getElementById("report")!.classList.add("is-show-changes");
		assert.equal(selectionWithinReportBody(spanHidden), null);
		doc.getElementById("report")!.classList.remove("is-show-changes");

		// Triple-click on p1 where browser puts endContainer on the next sibling at offset 0
		const tripleBeforeGhost = doc.createRange();
		tripleBeforeGhost.setStart(p1Text, 0);
		tripleBeforeGhost.setEnd(doc.getElementById("ghost")!, 0);
		assert.equal(selectionWithinReportBody(tripleBeforeGhost), body);

		// Triple-click on p2 where browser puts endContainer on .ai-report-mermaid at offset 0
		const tripleBeforeDiagram = doc.createRange();
		tripleBeforeDiagram.setStart(p2Text, 0);
		tripleBeforeDiagram.setEnd(doc.getElementById("mermaid")!, 0);
		assert.equal(selectionWithinReportBody(tripleBeforeDiagram), body);

		// Spanning across a Mermaid diagram is still rejected
		const spanDiagram = doc.createRange();
		spanDiagram.setStart(p2Text, 0);
		spanDiagram.setEnd(p3Text, 5);
		assert.equal(selectionWithinReportBody(spanDiagram), null);

		// Triple-click on last prose where endContainer lands on .ai-report-foot at offset 0
		const tripleToFoot = doc.createRange();
		tripleToFoot.setStart(p3Text, 0);
		tripleToFoot.setEnd(doc.getElementById("foot")!, 0);
		assert.equal(selectionWithinReportBody(tripleToFoot), body);
	});

	it("resolves the latest turn's report body when multiple turns exist", () => {
		const doc = installDom(`
			<div id="highlight-root">
				<div class="ai-turn"><div class="ai-report"><div class="ai-answer-body" id="old">Old</div></div></div>
				<div class="ai-turn"><div class="ai-report"><div class="ai-answer-body" id="latest">Latest</div></div></div>
			</div>
		`);
		assert.equal(
			activeReportAnswerBody(doc.getElementById("highlight-root")),
			doc.getElementById("latest"),
		);
	});

	it("updateMenuPosition falls back to range.getClientRects when collapsed end rect has zero height", () => {
		const doc = installDom(`
			<div id="highlight-root">
				<p id="p">Impermanence in the Pali canon</p>
				<div id="highlight-menu"></div>
			</div>
		`);
		const root = doc.getElementById("highlight-root")!;
		const menu = doc.getElementById("highlight-menu")!;
		const pText = doc.getElementById("p")!.firstChild!;
		root.getBoundingClientRect = () =>
			({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }) as DOMRect;
		Object.defineProperty(menu, "offsetWidth", { value: 240, configurable: true });

		const zeroRect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
		const lineRect = { left: 40, top: 100, right: 260, bottom: 120, width: 220, height: 20 } as DOMRect;

		// Patch doc.createRange so the collapsed endRange returns a 0-height rect
		const origCreateRange = doc.createRange.bind(doc);
		const range = origCreateRange();
		range.setStart(pText, 0);
		range.setEnd(pText, 12);
		range.getClientRects = () => [lineRect, zeroRect] as unknown as DOMRectList;
		range.getBoundingClientRect = () => lineRect;

		doc.createRange = () => {
			const r = origCreateRange();
			r.getClientRects = () => [zeroRect] as unknown as DOMRectList;
			return r;
		};

		assert.equal(updateMenuPosition(range, menu, root), true);
		assert.equal(menu.style.left, "265px");
		assert.equal(menu.style.top, "120px");
	});

	it("hands selection ownership to #highlight-menu only for signed-in report views", () => {
		const doc = installDom(
			`<div id="highlight-root" data-highlight-scope="report" data-authenticated="false"></div>`,
		);
		publishResearchReportHighlightContext(
			{
				slug: "/research/five-aggregates",
				title: "Five Aggregates",
				description: "",
				readOnly: false,
				canRevise: true,
			},
			doc,
		);
		assert.equal(highlightMenuOwnsReportSelection(doc), false);

		doc.getElementById("highlight-root")!.dataset.authenticated = "true";
		assert.equal(highlightMenuOwnsReportSelection(doc), true);

		publishResearchReportHighlightContext(
			{
				slug: null,
				title: "",
				description: "",
				readOnly: false,
				canRevise: false,
			},
			doc,
		);
		assert.equal(highlightMenuOwnsReportSelection(doc), false);
	});

	it("publishes context and dispatches revise selection events", () => {
		const doc = installDom(`<p id="p">Selected passage here</p>`);
		let receivedSlug: string | null = null;
		doc.addEventListener(RESEARCH_HIGHLIGHT_CONTEXT_EVENT, (event) => {
			receivedSlug = (event as CustomEvent<{ slug: string | null }>).detail.slug;
		});
		publishResearchReportHighlightContext(
			{
				slug: "/search?mode=research&research=job_99",
				title: "Report",
				description: "Question",
				readOnly: false,
				canRevise: true,
			},
			doc,
		);
		assert.equal(receivedSlug, "/search?mode=research&research=job_99");
		assert.equal(
			getResearchReportHighlightContext()?.slug,
			"/search?mode=research&research=job_99",
		);

		let revisedText = "";
		doc.addEventListener(RESEARCH_REVISE_SELECTION_EVENT, (event) => {
			revisedText = (event as CustomEvent<{ text: string }>).detail.text;
		});
		const range = doc.createRange();
		range.selectNodeContents(doc.getElementById("p")!);
		dispatchResearchReviseSelection({ range, text: "Selected passage" }, doc);
		assert.equal(revisedText, "Selected passage");
	});
});

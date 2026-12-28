import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { embedFileName } from "./embedData";

const source = readFileSync(new URL("../../public/embed/v1/card.js", import.meta.url), "utf8");
const SITE = "https://www.wordsofthebuddha.org";

const quote = (english: string, pali?: string) => ({
	id: "sn12.2", ref: "SN 12.2", title: "Analysis", url: `${SITE}/sn12.2#9`, english, marks: [[12, 19]], pali,
});
const FILES: Record<string, unknown> = {
	"on/craving": {
		id: "on/craving", kind: ["quality"], side: "dark", title: "Craving", url: `${SITE}/on/craving`,
		license: { entry: "CC-BY-4.0", quotes: "CC0-1.0" },
		pali: [{ text: "taṇhā" }], meaning: "A driving <b>thirst</b>.",
		quotes: [quote(`And what is craving? ${"Long. ".repeat(80)}`), quote("And what is craving?", "Katamā ca taṇhā?")],
		connections: { supportedBy: [{ id: "on/ignorance", title: "Ignorance", side: "dark" }] },
		discourses: Array.from({ length: 12 }, (_, i) => ({ id: `sn1.${i}`, ref: `SN 1.${i}`, title: "T" })),
	},
	"on/ignorance": { id: "on/ignorance", kind: ["quality"], side: "dark", title: "Ignorance", url: `${SITE}/on/ignorance`, meaning: "Not knowing." },
	"on/moggallana": { id: "on/moggallana", movedTo: "on/mahamoggallana" },
	"on/mahamoggallana": { id: "on/mahamoggallana", kind: ["person"], title: "Mahāmoggallāna", url: `${SITE}/on/mahamoggallana`, meaning: "Foremost in psychic power." },
	"encyclopedia/kayagata_sati": { id: "encyclopedia/kayagata + sati", kind: ["word"], title: "kāyagata + sati", url: `${SITE}/encyclopedia/x`, senses: [{ head: "mindfulness of the body", meaning: "awareness of the body", discourses: [] }] },
};

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

function page(attributes = "", bodyStyle = "") {
	const dom = new JSDOM(
		`<body style="${bodyStyle}">
			<a id="craving" href="${SITE}/on/craving">craving</a>
			<a id="old" href="https://wordsofthebuddha.org/on/moggallana/">Moggallāna</a>
			<a id="word" href="${SITE}/encyclopedia/kayagata%20%2B%20sati">kāyagatāsati</a>
			<a id="missing" href="${SITE}/on/missing">missing</a>
			<a id="discourse" href="${SITE}/sn12.2">SN 12.2</a>
			<a id="other" href="https://example.org/on/craving">other</a>
			<a id="left" data-wotb="off" href="${SITE}/on/craving">left alone</a>
			<span id="mark" data-wotb="craving">craving</span>
		</body>`,
		{ url: "https://blog.example/", runScripts: "outside-only", pretendToBeVisual: true },
	);
	const { window } = dom;
	const asked: string[] = [];
	Object.assign(window, {
		matchMedia: () => ({ matches: false }),
		fetch: async (url: URL) => {
			const id = url.pathname.replace("/embed/v1/", "").replace(/\.json$/, "");
			asked.push(`${url.host}/${id}`);
			return { ok: id in FILES, status: id in FILES ? 200 : 404, json: async () => FILES[id] };
		},
	});
	window.Element.prototype.getClientRects = () => [{ left: 10, top: 10, bottom: 30, right: 60 }] as never;
	const script = window.document.createElement("script");
	script.src = `${SITE}/embed/v1/card.js`;
	for (const [, name, value] of attributes.matchAll(/([\w-]+)="([^"]*)"/g)) script.setAttribute(name!, value!);
	Object.defineProperty(window.document, "currentScript", { value: script });
	window.eval(source);
	const $ = (id: string) => window.document.getElementById(id)!;
	const click = (node: Element, init: MouseEventInit = {}) => {
		const event = new window.MouseEvent("click", { bubbles: true, cancelable: true, composed: true, detail: 1, ...init });
		node.dispatchEvent(event);
		return event.defaultPrevented;
	};
	const hover = (node: Element, type: string) => {
		const event = new window.MouseEvent(type, { bubbles: true, composed: true });
		Object.defineProperty(event, "pointerType", { value: "mouse" });
		node.dispatchEvent(event);
	};
	const host = () => window.document.querySelector("[data-wotb-card]");
	const card = () => {
		const section = host()?.shadowRoot!.querySelector<HTMLElement>(".card");
		return section && !section.hidden ? section : null;
	};
	const button = (text: string) =>
		[...card()!.querySelectorAll("button")].find((node) => (node.getAttribute("aria-label") ?? node.textContent)!.includes(text))!;
	const key = (name: string, node: Element = window.document.body) =>
		node.dispatchEvent(new window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
	return { window, asked, $, click, hover, host, card, button, key };
}

test("a click opens the short card, as text and not as markup", async () => {
	const { $, click, card, asked } = page();
	assert.equal(click($("craving")), true);
	await wait();
	const text = card()!.textContent!;
	assert.deepEqual(asked, ["www.wordsofthebuddha.org/on/craving"]);
	assert.match(text, /Craving.*taṇhā.*Dark quality.*A driving <b>thirst<\/b>\./s);
	assert.equal(card()!.querySelectorAll("figure").length, 1);
	assert.equal(card()!.querySelector("mark")!.textContent, "craving");
	assert.doesNotMatch(text, /Long\.|Katamā|How it connects/);
	assert.equal($("craving").getAttribute("aria-expanded"), "true");
	assert.ok(card()!.querySelector(`a[href="${SITE}/on/craving"]`));
});

test("other links, and clicks that open a new tab, are left alone", async () => {
	const { $, click, card, asked } = page();
	for (const id of ["discourse", "other", "left"]) assert.equal(click($(id)), false, id);
	assert.equal(click($("craving"), { ctrlKey: true }), false);
	assert.equal(click($("craving"), { metaKey: true }), false);
	await wait();
	assert.equal(card(), null);
	assert.deepEqual(asked, []);
});

test("show more gives the whole entry, and a long list opens in steps", async () => {
	const { $, click, card, button } = page();
	click($("craving"));
	await wait();
	click(button("Show more"));
	assert.match(card()!.textContent!, /Katamā ca taṇhā\?.*Long\..*How it connects.*Supported by.*Ignorance.*In 12 discourses/s);
	assert.equal(card()!.querySelectorAll(".list li").length, 10);
	click(button("Show all 12"));
	assert.equal(card()!.querySelectorAll(".list li").length, 12);
	click(button("Show less"));
	assert.doesNotMatch(card()!.textContent!, /How it connects/);
});

test("a connection opens in the same card, and back returns", async () => {
	const { $, click, card, button } = page();
	click($("craving"));
	await wait();
	click(button("Show more"));
	click(button("Ignorance"));
	await wait();
	assert.match(card()!.textContent!, /Not knowing\./);
	click(button("Back"));
	assert.match(card()!.textContent!, /How it connects/);
});

test("an old address shows the entry that took its place", async () => {
	const { $, click, card } = page();
	click($("old"));
	await wait();
	assert.match(card()!.textContent!, /Mahāmoggallāna.*Person.*Foremost in psychic power/s);
});

test("a compound finds its file under the name the generator gives it", async () => {
	const { $, click, card, asked } = page();
	click($("word"));
	await wait();
	assert.equal(asked[0], `www.wordsofthebuddha.org/${embedFileName("encyclopedia/kayagata + sati")}`);
	assert.match(card()!.textContent!, /mindfulness of the body: awareness of the body/);
});

test("Escape and Close return the reader to the link", async () => {
	const { $, click, card, button, key, window } = page();
	click($("craving"));
	await wait();
	key("Escape");
	assert.equal(card(), null);
	assert.equal(window.document.activeElement, $("craving"));
	assert.equal($("craving").hasAttribute("aria-expanded"), false);
	click($("craving"));
	await wait();
	click(button("Close"));
	assert.equal(card(), null);
	click($("craving"));
	await wait();
	click(window.document.body);
	assert.equal(card(), null);
});

test("pointing opens a card that closes again, and a click keeps it", async () => {
	const { $, click, hover, card } = page();
	hover($("craving"), "pointerover");
	await wait(100);
	assert.equal(card(), null);
	await wait(200);
	assert.ok(card());
	hover($("craving"), "pointerout");
	await wait(300);
	assert.equal(card(), null);
	hover($("craving"), "pointerover");
	await wait(300);
	click($("craving"));
	hover($("craving"), "pointerout");
	await wait(300);
	assert.ok(card());
});

test("moving the mouse away does not undo a click that is still loading", async () => {
	const { $, click, hover, card } = page();
	hover($("craving"), "pointerover");
	click($("craving"));
	hover($("craving"), "pointerout");
	await wait(20);
	assert.ok(card());
});

test("a marked word works without a link, from the keyboard too", async () => {
	const { $, key, card } = page();
	await wait();
	assert.equal($("mark").tabIndex, 0);
	assert.equal($("mark").getAttribute("role"), "button");
	key("Enter", $("mark"));
	await wait();
	assert.match(card()!.textContent!, /Craving/);
});

test("a missing entry opens no card", async () => {
	const { $, hover, card, asked } = page();
	hover($("missing"), "pointerover");
	await wait(300);
	assert.equal(asked.length, 1);
	assert.equal(card(), null);
});

test("the site owner can leave out every link and turn off hover", async () => {
	const { $, click, hover, card, button } = page('data-link="off" data-hover="off"');
	hover($("craving"), "pointerover");
	await wait(300);
	assert.equal(card(), null);
	click($("craving"));
	await wait();
	click(button("Show more"));
	assert.equal(card()!.querySelectorAll("a").length, 0);
	assert.match(card()!.textContent!, /SN 12\.2 Analysis.*Words of the Buddha, CC BY 4\.0/s);
	click($("word"));
	await wait();
	assert.doesNotMatch(card()!.textContent!, /CC BY/);
});

test("the card's font settings each hold a value a browser accepts", () => {
	// "inherit" is not allowed inside the `font` shorthand, and voids all of it.
	assert.doesNotMatch(source, /[;{"]font:[^;}]*var\([^)]*inherit/);
	assert.match(source, /font-family:var\(--wotb-card-font,inherit\);font-size:16px;font-weight:400;line-height:1\.5/);
});

test("the card follows the page's background unless told otherwise", async () => {
	for (const [attributes, style, theme] of [
		["", "", "light"],
		["", "background-color: rgb(20, 33, 43)", "dark"],
		['data-theme="light"', "background-color: rgb(20, 33, 43)", "light"],
	] as const) {
		const { $, click, host } = page(attributes, style);
		click($("craving"));
		await wait();
		assert.equal(host()!.getAttribute("data-theme"), theme);
	}
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { paliWordsHtml } from "../paliWords";
import { createPadadipa, type DrawerHost } from "./drawer";
import { pageWordAttributes, pageWordView, readPageWord } from "./pageWord";

const SAID = { here: "a talk: with dhammiṁ, on the Dhamma", parts: "a + b", word: "kathā", also: ["how", "“in what way”"] };

function page(pali: string, attributes: (nth: number) => Record<string, string> | null) {
	const { window } = new JSDOM(`<p>${paliWordsHtml(pali, attributes)}</p><div id="body"></div>`, { url: "https://example.org/learn/vinaya" });
	Object.assign(globalThis, { window, document: window.document });
	const body = window.document.getElementById("body")!;
	const looked: string[] = [];
	const host: DrawerHost = {
		show: (html) => void (body.innerHTML = html),
		body: () => body,
		enter: () => {},
		back: () => {},
		backLabel: () => null,
		lookup: () => {},
		dictionaries: (word) => looked.push(word),
		hasDictionaryWord: async () => false,
		encyclopedia: async () => [],
		openEncyclopedia: () => {},
	};
	return { drawer: createPadadipa(host), body, looked, words: [...window.document.querySelectorAll(".pali-word")] };
}

test("a word keeps what the page says of it", () => {
	const { words } = page("dhammiṁ kathaṁ katvā", (nth) => (nth === 1 ? pageWordAttributes(SAID) : null));
	assert.deepEqual(words.map((word) => word.textContent), ["dhammiṁ", "kathaṁ", "katvā"]);
	assert.deepEqual(readPageWord(words[1]), SAID);
	assert.equal(readPageWord(words[0]), null);
	assert.equal(readPageWord(null), null);
});

test("a word without an entry opens its sense, and leads on to the dictionaries", () => {
	const { drawer, body, looked } = page("Kathaṁ", () => null);
	drawer.openSaid("Kathaṁ", SAID, false);
	assert.equal(body.querySelector(".pd-lead")!.textContent, "A talk");
	assert.match(body.textContent!, /From kathā/);
	assert.match(body.textContent!, /In other passages: how; “in what way”/);
	assert.ok(drawer.click(body.querySelector("[data-pd=page-dictionaries]")!));
	assert.deepEqual(looked, ["kathaṁ"]);
});

test("an entry opens with the sense the page gives", async () => {
	const { drawer, body, words } = page("bhikkhū", () => ({ "data-here": "the bhikkhus (the object)" }));
	const look = await drawer.settle(drawer.find("bhikkhū")!, words[0]);
	drawer.open(look, false);
	assert.equal(look.note, "the bhikkhus (the object)");
	assert.equal(body.querySelector(".pd-lead")!.textContent, "The bhikkhus (the object)");
	assert.match(body.textContent!, /From bhikkhu/);
	assert.ok(body.querySelector("[data-pd=more]"));
});

test("what a page says is text, and never markup", () => {
	const html = pageWordView("x", { here: "<b>a</b>", also: ["<i>"] }, "<u>");
	assert.doesNotMatch(html, /<b>a|<i>|<u>/);
	assert.doesNotMatch(paliWordsHtml("a <b> “c”", () => ({ "data-here": '"><script>' })), /<script|<b>/);
});

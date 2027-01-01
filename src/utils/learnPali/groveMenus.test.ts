import assert from "node:assert/strict";
import test from "node:test";
import { litMenu, type GroveMenus, type MenuName } from "./groveMenus";

const passage = { id: "a", title: "A", note: "" };
const menus = ({ due = 0, words = 0, going = 0, ready = 0 } = {}): GroveMenus => ({
	elsewhere: () => null,
	elsewhere: () => null,
	due: Array.from({ length: due }, () => passage),
	known: [],
	words,
	rest: "",
	summary: "",
	passages: Array.from({ length: going }, () => ({ ...passage, group: "growing" as const })),
	coming: 0,
	kinds: [],
	items: Array.from({ length: ready }, (_, i) => ({ id: `item-${i}`, title: "", how: "", state: "ready" as const, needs: [] })),
	writings: [],
});

test("the menu that is open is lit up, whatever else waits", () => {
	const all: MenuName[] = ["recall", "words", "plant", "add", "course", "writings"];
	for (const due of [0, 1, 4]) {
		for (const words of [0, 10]) {
			for (const going of [0, 2]) {
				for (const ready of [0, 2]) {
					for (const opened of all) {
						assert.equal(litMenu(menus({ due, words, going, ready }), opened), opened, `${due} ${words} ${going} ${ready}`);
					}
				}
			}
		}
	}
});

test("with no menu open, what to do first is lit up", () => {
	assert.equal(litMenu(menus({ due: 4, words: 10, going: 2, ready: 2 }), null), "recall");
	assert.equal(litMenu(menus({ words: 10, going: 2, ready: 2 }), null), "words");
	assert.equal(litMenu(menus({ going: 2, ready: 2 }), null), "plant");
	assert.equal(litMenu(menus({ ready: 2 }), null), "add");
	assert.equal(litMenu(menus(), null), "plant");
});

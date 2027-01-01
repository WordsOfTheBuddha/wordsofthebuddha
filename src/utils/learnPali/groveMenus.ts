/** The menus over the grove: what to recall, what to plant, and what else can come. */
import type { ThingId, TreeKind } from "./groveState";
import { paintItemPicture } from "./groveThings";

export type PassageChoice = {
	id: string;
	title: string;
	/** Where it is from, and how far along it is. */
	note: string;
	/** later: its groundwork is not learned yet, and the note says what that is. */
	group: "growing" | "waiting" | "new" | "later";
};

export type KindChoice = { id: TreeKind; name: string; open: boolean; how: string };

/** What to say when the clearing is full, and the next stretch of ground if it can be cleared now. */
export type NoRoom = { text: string; clear?: string };

export type ItemChoice = {
	id: string;
	title: string;
	how: string;
	/** ready: earned, and the learner may add it. here: it is in the grove. */
	state: "ready" | "near" | "far" | "soon" | "here";
	needs: { label: string; done: number; of: number }[];
	source?: { label: string; line?: string; suttaId?: string };
	/** It is here, and there is room for another. */
	more?: boolean;
	/** It is earned, but nothing of its size fits into the clearing. */
	noRoom?: NoRoom;
	/** What the learner can do about it now. */
	action?: string;
};

/** What the learner once wrote about a passage. */
export type Writing = { title: string; prompt: string; text: string };

export type GroveMenus = {
	/** Passages waiting to be recalled. */
	due: { id: string; title: string; note: string }[];
	/** Learned passages that aren't waiting, to practise any time. */
	known: { id: string; title: string; note: string }[];
	/** How many words to practise today. */
	words: number;
	/** What waits in the other groves, and the way there, or null when nothing does. */
	elsewhere: () => HTMLElement | null;
	/** What to say when nothing is due. */
	rest: string;
	/** How the grove is doing, in one line. */
	summary: string;
	passages: PassageChoice[];
	/** How many more passages are being written for this place. */
	coming: number;
	kinds: KindChoice[];
	/** No tree fits into the clearing any more. */
	noRoom?: NoRoom;
	items: ItemChoice[];
	writings: Writing[];
};

export type MenuEvents = {
	recall: (seedIds: string[]) => void;
	/** Say one from memory before it is due. */
	practise: (seedId: string) => void;
	/** Go on with a passage that already has its tree. */
	open: (seedId: string) => void;
	/** A passage and its kind of tree were chosen. */
	plant: (seedId: string, kind: TreeKind) => void;
	place: (id: ThingId) => void;
	/** Open a grammar guide. */
	/** Do what an item asks for. */
	go: (itemId: string) => void;
	close: () => void;
	suttaHref: (suttaId: string) => string;
};

type Child = Node | string;

export function make<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	className: string,
	...children: Child[]
): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	if (className) node.className = className;
	node.append(...children);
	return node;
}

export function button(label: Child | Child[], className: string, onClick: () => void): HTMLButtonElement {
	const node = make("button", className, ...(Array.isArray(label) ? label : [label]));
	node.type = "button";
	node.addEventListener("click", onClick);
	return node;
}

const ICONS = {
	map: "M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13m6-10.5v13",
	info: "M12 11v5.5M12 7.6v.1",
	recall: "M12 3.5c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z",
	plant:
		"M12 20.5V11m0 2C12 8.5 9 6.5 4.5 6.5 4.5 11 7.5 13 12 13Zm0-3c0-4 2.8-6 7.5-6 0 4.3-3 6-7.5 6ZM6.5 20.5h11",
	add: "M12 5v14M5 12h14",
	close: "M6 6l12 12M18 6 6 18",
	done: "M5 12.5l4.5 4.5L19 7.5",
	in: "M12 5.5v13M5.5 12h13",
	sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11",
	silent: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM16 9.5l5 5m0-5-5 5",
	out: "M5.5 12h13",
	full: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
	small: "M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5",
	book: "M12 6.5C10 5 7.5 4.5 3.5 4.5v13.5c4 0 6.5.5 8.5 2 2-1.5 4.5-2 8.5-2V4.5c-4 0-6.5.5-8.5 2Zm0 0V20",
	words:
		"M3.5 16.5c-.8-4 2.5-7 7-7.5 5-.5 9.5 2.5 10 6.5.3 2.5-1.5 3.5-4 3.5H7c-2 0-3.2-.8-3.5-2.5ZM8 12.5c1-1 2.5-1.5 4-1.5",
	leaf: "M5 19c0-8 4-13 14-14 0 10-5 14-12 13m-2 1c2-5 5-8 9-10",
} as const;

export function icon(name: keyof typeof ICONS): SVGSVGElement {
	const space = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(space, "svg");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("aria-hidden", "true");
	const path = document.createElementNS(space, "path");
	path.setAttribute("d", ICONS[name]);
	svg.append(path);
	return svg;
}

/** Every panel and card closes with this cross. */
export function closeButton(onClick: () => void): HTMLButtonElement {
	const node = button(icon("close"), "lp-story-round", onClick);
	node.setAttribute("aria-label", "Close");
	return node;
}

const picture = (id: string): HTMLCanvasElement => {
	const canvas = make("canvas", "");
	paintItemPicture(canvas, id, stone);
	return canvas;
};

let stone: { relief: HTMLImageElement; placeId: string } | undefined;
/** The carved image of this grove, once the field has loaded it. */
export const useRelief = (relief: HTMLImageElement, placeId: string): void => {
	stone = { relief, placeId };
};

/* ---------- the bar ---------- */

/** The writings open from a seat, the course from its own button, and the others from the bar. */
export type MenuName = "recall" | "words" | "plant" | "add" | "writings" | "course";

const readyIn = ({ items }: GroveMenus) => items.filter(({ state }) => state === "ready").length;
const goingIn = ({ passages }: GroveMenus) =>
	passages.filter(({ group }) => group === "growing" || group === "waiting").length;

/**
 * The menu that is lit up in the bar: the one that is open, whatever else waits. With none
 * open, it is what to do first. The course and the writings are open without a button here.
 */
export function litMenu(menus: GroveMenus, opened: MenuName | null): MenuName {
	if (opened) return opened;
	if (menus.due.length) return "recall";
	if (menus.words) return "words";
	return !goingIn(menus) && readyIn(menus) ? "add" : "plant";
}

/** The things a learner can always do here. The one that is open stands out, or the one that matters most now. */
export function menuBar(
	menus: GroveMenus,
	opened: MenuName | null,
	open: (menu: MenuName) => void,
): HTMLElement {
	const ready = readyIn(menus);
	const going = goingIn(menus);
	const lit = litMenu(menus, opened);
	const entry = (
		name: Exclude<MenuName, "writings" | "course">,
		label: string,
		count: number,
		about: string,
	) => {
		const node = button(
			[icon(name), make("span", "", label)],
			`lp-bar-button ${lit === name ? "is-lit" : ""}`,
			() => open(name),
		);
		if (count) node.append(make("b", "", String(count)));
		node.setAttribute("aria-label", count ? `${label}: ${about}` : label);
		if (opened === name) node.setAttribute("aria-current", "true");
		return node;
	};
	const bar = make(
		"nav",
		"lp-bar",
		entry("recall", "Recall", menus.due.length, `${menus.due.length} waiting`),
		entry("words", "Words", menus.words, `${menus.words} to practise`),
		entry("plant", "Plant", going, `${going} to go on with`),
		entry("add", "Add", ready, `${ready} yours to add`),
	);
	bar.setAttribute("aria-label", "What to do in the grove");
	return bar;
}

/* ---------- panels ---------- */

function panel(title: string, about: string, events: MenuEvents, onBack?: () => void) {
	const heading = make("h2", "", title);
	heading.tabIndex = -1;
	const head = make("header", "");
	if (onBack) {
		const back = button("‹", "lp-story-round", onBack);
		back.setAttribute("aria-label", "Back to the passages");
		head.append(back);
	}
	head.append(make("div", "", heading, ...(about ? [make("p", "", about)] : [])), closeButton(events.close));
	const body = make("div", "lp-story-body");
	const node = make("section", "lp-story lp-menu", head, body);
	node.setAttribute("aria-label", title);
	node.addEventListener("keydown", (event) => {
		if (event.key === "Escape") events.close();
	});
	return { node, body };
}

/** Which passages to recall now: one of them, or all of them mixed. */
export function recallPanel({ due, elsewhere }: GroveMenus, events: MenuEvents): HTMLElement {
	const { node, body } = panel("What will you recall?", "Each one you say from memory gets water.", events);
	body.append(
		make(
			"ul",
			"",
			...due.map(({ id, title, note }) =>
				make(
					"li",
					"",
					button([make("b", "", title), make("small", "", note)], "", () => events.recall([id])),
				),
			),
		),
		elsewhere() ?? "",
	);
	node.append(
		make(
			"footer",
			"",
			button(due.length === 2 ? "Both, mixed" : `All ${due.length}, mixed`, "lp-btn lp-field-gold", () =>
				events.recall(due.map(({ id }) => id)),
			),
		),
	);
	return node;
}

/** Nothing is due, so here is what the learner may practise all the same. */
export function practicePanel({ known, rest, elsewhere }: GroveMenus, events: MenuEvents): HTMLElement {
	const { node, body } = panel(known.length ? "Practise from memory" : "Nothing to recall here", rest, events);
	body.append(elsewhere() ?? "");
	if (!known.length) return node;
	body.append(
		make("p", "", "You can say any of these again. It’s practice, so nothing in your grove changes."),
		make(
			"ul",
			"",
			...known.map(({ id, title, note }) =>
				make(
					"li",
					"",
					button([make("b", "", title), make("small", "", note)], "", () => events.practise(id)),
				),
			),
		),
	);
	return node;
}

/** What the learner wrote, to read again at a seat. */
export function writingsPanel({ writings }: GroveMenus, events: MenuEvents): HTMLElement {
	const { node, body } = panel(
		"In your own words",
		"What you wrote about the passages of this grove.",
		events,
	);
	for (const { title, prompt, text } of writings) {
		body.append(make("h3", "", title), make("p", "lp-menu-how", prompt), make("p", "lp-said", text));
	}
	return node;
}

const PASSAGE_GROUPS: Record<PassageChoice["group"], string> = {
	growing: "Go on with",
	waiting: "Learned, and waiting for a tree",
	new: "New passages",
	later: "After some groundwork",
};

/** First the passage, then the kind of tree. The spot is chosen on the ground. */
/** With a passage given, it goes straight to the choice of a tree. */
export function plantPanel(menus: GroveMenus, chosen: string | null, events: MenuEvents): HTMLElement {
	const root = make("div", "lp-menu-holder");
	const passages = () => {
		const { node, body } = panel("Plant a seed", "Choose a passage. Its tree grows as you learn it.", events);
		for (const group of ["growing", "waiting", "new", "later"] as const) {
			const list = menus.passages.filter((entry) => entry.group === group);
			if (!list.length) continue;
			const rows = list.map((entry) => {
				const text = [make("b", "", entry.title), make("small", "", entry.note)];
				if (group === "later") return make("li", "lp-menu-later", ...text);
				return make(
					"li",
					"",
					button(text, "", () => (group === "growing" ? events.open(entry.id) : kinds(entry))),
				);
			});
			body.append(make("h3", "", PASSAGE_GROUPS[group]), make("ul", "", ...rows));
		}
		if (!menus.passages.length) body.append(make("p", "", "Every passage of this grove so far is planted."));
		if (menus.coming)
			body.append(
				make("p", "lp-menu-how", `${menus.coming} more passages are still being written for this grove.`),
			);
		root.replaceChildren(node);
	};
	const kinds = (passage: PassageChoice) => {
		const { node, body } = panel("Which seed?", passage.title, events, () => {
			passages();
			root.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
		});
		const how = make("p", "lp-menu-how", "Choose the kind of tree. Next, you choose where it stands.");
		how.setAttribute("role", "status");
		const grid = make("div", "lp-tiles");
		for (const kind of [...menus.kinds].sort((a, b) => Number(b.open) - Number(a.open))) {
			const tile = button([picture(`tree-${kind.id}`), make("span", "", kind.name)], "lp-tile", () => {
				if (kind.open) events.plant(passage.id, kind.id);
				else tell();
			});
			const tell = () =>
				(how.textContent = kind.open ? `${kind.name}: yours to plant.` : `${kind.name}: ${kind.how}`);
			tile.classList.toggle("is-far", !kind.open);
			tile.addEventListener("pointerenter", tell);
			tile.addEventListener("focus", tell);
			grid.append(tile);
		}
		body.append(grid, how);
		if (menus.noRoom) {
			body.append(make("p", "", menus.noRoom.text));
			if (menus.noRoom.clear) body.append(clearButton(menus.noRoom.clear, events));
		}
		root.replaceChildren(node);
		root.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
	};
	const passage = menus.passages.find(
		({ id, group }) => id === chosen && (group === "new" || group === "waiting"),
	);
	if (passage) kinds(passage);
	else passages();
	return root;
}

const clearButton = (id: string, events: MenuEvents) =>
	button("Clear more ground", "lp-btn lp-btn-small lp-btn-primary", () => events.go(id));

const ITEM_GROUPS: [string, ItemChoice["state"][]][] = [
	["Available to add", ["ready"]],
	["Within reach", ["near"]],
	["Farther off", ["far", "soon"]],
	["In your grove", ["here"]],
];

/** Tapping it is enough to go and place it. */
const canPlace = ({ state, action, noRoom }: ItemChoice) => state === "ready" && !action && !noRoom;

/** Everything that can come to the grove. An earned thing goes straight to its place. Any other shows what it asks for. */
export function addPanel(menus: GroveMenus, chosen: string | null, events: MenuEvents): HTMLElement {
	const { node, body } = panel("Add to your grove", menus.summary, events);
	const detail = make("div", "lp-menu-detail");
	detail.setAttribute("aria-live", "polite");
	const tiles = new Map<string, HTMLButtonElement>();
	let current = "";

	const show = (item: ItemChoice) => {
		if (current === item.id) return;
		current = item.id;
		for (const [id, tile] of tiles) tile.setAttribute("aria-pressed", String(id === item.id));
		const isEarned = item.state === "ready" || item.state === "here";
		detail.replaceChildren(
			make("h3", "", item.title),
			isEarned && !item.action
				? make("p", "lp-menu-earned", icon("done"), make("span", "lp-sr-only", "Earned: "), item.how)
				: make("p", "", item.how),
		);
		if (item.state === "soon") {
			detail.append(make("p", "lp-menu-note", "Its lessons are still being written."));
		} else {
			for (const { label, done, of } of item.needs) {
				// Something earned under earlier rules has nothing left to show.
				if (isEarned && done < of) continue;
				const bar = make("progress", "");
				bar.max = of;
				bar.value = Math.min(done, of);
				bar.setAttribute("aria-hidden", "true");
				detail.append(
					make(
						"div",
						"lp-menu-need",
						make("span", "", label),
						make("b", "", `${Math.min(done, of)} of ${of}`),
						bar,
					),
				);
			}
		}
		if (item.source?.line) {
			const { label, line, suttaId } = item.source;
			const from = suttaId ? make("a", "lp-link", label) : make("span", "", label);
			if (suttaId && from instanceof HTMLAnchorElement) {
				from.href = events.suttaHref(suttaId);
				from.target = "_blank";
				from.rel = "noopener noreferrer";
			}
			detail.append(make("p", "lp-menu-note", `“${line}” `, from));
		}
		const row = make("div", "lp-field-row");
		if (item.noRoom) {
			detail.append(make("p", "", item.noRoom.text));
			if (item.noRoom.clear) row.append(clearButton(item.noRoom.clear, events));
		} else if (item.more) {
			row.append(
				button("Place another", "lp-btn lp-btn-small lp-btn-primary", () => events.place(item.id as ThingId)),
			);
		} else if (item.action) {
			row.append(button(item.action, "lp-btn lp-btn-small lp-btn-primary", () => events.go(item.id)));
		}
		if (row.childElementCount) detail.append(row);
		// The details take room from the list, so keep the chosen one in view.
		tiles.get(item.id)?.scrollIntoView({ block: "nearest" });
	};

	for (const [title, states] of ITEM_GROUPS) {
		const list = menus.items.filter(({ state }) => states.includes(state));
		if (!list.length) continue;
		const grid = make("div", "lp-tiles");
		for (const item of list) {
			if (canPlace(item)) {
				const earned = make(
					"small",
					"lp-menu-earned",
					icon("done"),
					make("span", "lp-sr-only", "Earned: "),
					item.how,
				);
				grid.append(
					button([picture(item.id), make("span", "", item.title, earned)], "lp-tile is-yours", () =>
						events.place(item.id as ThingId),
					),
				);
				continue;
			}
			const tile = button([picture(item.id), make("span", "", item.title)], "lp-tile", () => show(item));
			tile.classList.toggle("is-far", states.includes("far"));
			tile.title = item.how;
			tile.setAttribute("aria-pressed", "false");
			tiles.set(item.id, tile);
			grid.append(tile);
		}
		body.append(make("h3", "", title), grid);
	}
	node.append(detail);
	const asked = menus.items.find(({ id }) => id === chosen);
	if (asked && !canPlace(asked)) show(asked);
	return node;
}

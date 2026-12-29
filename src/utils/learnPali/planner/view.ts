/** The planner at /admin/unlocks: a board of what unlocks what, and an editor beside it. */
import {
	COUNTS,
	DEPTHS,
	DHAMMA_KINDS,
	ITEM_KINDS,
	belongsTo,
	countsPlaces,
	findProblems,
	findSharedQuests,
	isAny,
	isCount,
	isItem,
	isUnlockRules,
	itemsNeeded,
	itemsOpened,
	type CountId,
	type CountNeed,
	type Need,
	type SimpleNeed,
	type Status,
	type UnlockItem,
	type UnlockRules,
} from "../unlocks";
import { ACTIONS, countsPassages, describeNeed, type Names, type Passage } from "./describe";
import { MOMENTS, grovesBefore, tryLearner, type Learner, type Tried } from "./learner";
import { buildsOn, findStuckPassages, findTooFew, openersOf, passagesAfter, passagesBefore, thingsBefore, type Guide, type PassageState } from "./passages";

const API = "/api/admin/unlocks";
const STATUS_NAMES: Record<Status, string> = { live: "In the grove", next: "To build", idea: "Later idea" };
const GIVES_NAMES = {
	place: "Something to place by hand",
	itself: "It appears by itself",
	kind: "A kind to plant from then on",
	choice: "An offer they can take up",
};
const PASSAGE_STATES: Record<PassageState["state"], string> = {
	learned: "Learned",
	open: "Can be picked now",
	near: "Within reach",
	far: "Another grove comes first",
};
type Panel = "item" | "learner" | "problems";

const esc = (text: unknown) =>
	String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const option = (value: string, name: string, chosen: string) =>
	`<option value="${esc(value)}"${value === chosen ? " selected" : ""}>${esc(name)}</option>`;

export async function startPlanner(root: HTMLElement): Promise<void> {
	const start = JSON.parse(root.dataset.start ?? "{}") as { rules: UnlockRules; passages: Passage[]; guides: Guide[] };
	const canSave = root.dataset.canSave !== undefined;
	const { passages, guides } = start;
	const passageById = new Map(passages.map((passage) => [passage.id, passage]));
	const guideById = new Map(guides.map((guide) => [guide.id, guide]));

	let rules = start.rules;
	let version = "";
	let saved = JSON.stringify(rules);
	let past: string[] = [];
	let future: string[] = [];
	let placeId = rules.places[0]?.id ?? "";
	let search = "";
	const shown = new Set<Status>(["live", "next", "idea"]);
	let chosen: string | null = null;
	/** Set while the board shows only one item and what it is connected to. */
	let focus: string | null = null;
	/** The board shows either what unlocks what, or which passage comes before which. */
	let onPassages = false;
	let picked: string | null = null;
	let panel: Panel = "item";
	let learner: Learner = { ...MOMENTS[2].learner };
	let notice = "";

	const names = (): Names => ({ rules, passages: passageById });
	const dirty = () => JSON.stringify(rules) !== saved;
	const find = (id: string | null) => rules.items.find((item) => item.id === id);
	const placeName = (id: string) => rules.places.find((place) => place.id === id)?.name ?? id;
	const passageName = (id: string) => passageById.get(id)?.title ?? id;
	const selected = () => (onPassages ? picked : chosen);
	const before = (id: string): string[] => {
		if (onPassages) return passagesBefore(rules, passageById.get(id) as Passage);
		const item = find(id);
		return item ? itemsNeeded(rules, item) : [];
	};
	const after = (id: string): string[] =>
		onPassages ? passagesAfter(rules, passages, id) : itemsOpened(rules, id).map((item) => item.id);
	const problems = () => [
		...findProblems(rules),
		...findSharedQuests(rules).flatMap((items) =>
			items.map((item) => ({
				itemId: item.id,
				text: `It has the same quest as ${items.filter((other) => other !== item).map(({ title }) => `“${title}”`).join(", ")}, so they come together.`,
			})),
		),
		...findTooFew(rules, passages).map(({ item, placeId: place, wanted, found }) => ({
			itemId: item.id,
			text: `It asks for ${wanted} passages, but ${placeName(place)} has only ${found} it can count, so nobody can earn it there.`,
		})),
		...findStuckPassages(rules, passages, (id) => grovesBefore(rules, id)).map(({ title, place }) => ({
			itemId: rules.items.find(({ opens }) => opens === place)?.id ?? "",
			text: `“${title}” is a core passage of ${placeName(place)}, but something it waits for comes later.`,
		})),
	];

	async function load(): Promise<boolean> {
		const answer = await fetch(API).catch(() => null);
		if (!answer?.ok) return false;
		const data = (await answer.json()) as { rules: unknown; version: string };
		if (!isUnlockRules(data.rules)) return false;
		({ rules, version } = { rules: data.rules, version: data.version });
		saved = JSON.stringify(rules);
		return true;
	}
	if (canSave && !(await load())) {
		notice = "The rules file could not be read for saving. Open this page at localhost, not at a network address.";
	}

	/** Every change goes through here, so each one can be undone. */
	function change(edit: () => void): void {
		const before = JSON.stringify(rules);
		edit();
		if (JSON.stringify(rules) === before) return;
		past.push(before);
		future = [];
		notice = "";
	}
	function step(from: string[], to: string[]): void {
		const next = from.pop();
		if (next === undefined) return;
		to.push(JSON.stringify(rules));
		rules = JSON.parse(next) as UnlockRules;
		if (!find(chosen)) chosen = null;
		if (!find(focus)) focus = null;
		render();
	}

	/** What the board shows for the place, status and words chosen above it. */
	function visible(): UnlockItem[] {
		if (focus) {
			const near = related(focus);
			return rules.items.filter(({ id }) => near.has(id));
		}
		const word = search.trim().toLowerCase();
		return rules.items.filter((item) => {
			if (!shown.has(item.status)) return false;
			if (word && ![item.title, item.how, item.note, item.id].some((text) => text?.toLowerCase().includes(word))) return false;
			if (!placeId || word) return true;
			if (!item.opens) return belongsTo(item, placeId);
			const own = find(rules.items.find(({ opens }) => opens === placeId)?.id ?? null);
			return item.opens === placeId || Boolean(own && itemsNeeded(rules, item).includes(own.id));
		});
	}

	/** The passages of the chosen grove, and those of other groves they are connected to. */
	function visiblePassages(): Passage[] {
		const word = search.trim().toLowerCase();
		if (word) return passages.filter(({ title, source, id }) => [title, source, id].some((text) => text.toLowerCase().includes(word)));
		if (!placeId) return passages;
		const mine = passages.filter(({ place }) => place === placeId).map(({ id }) => id);
		const near = new Set(mine.flatMap((id) => [id, ...before(id), ...after(id)]));
		return passages.filter(({ id }) => near.has(id));
	}

	/** Each card stands one column after the last thing it needs. */
	function columns(ids: string[]): Map<string, number> {
		const here = new Set(ids);
		const at = new Map<string, number>();
		const visit = (id: string, path: string[]): number => {
			const known = at.get(id);
			if (known !== undefined) return known;
			if (path.includes(id)) return 0;
			const column = Math.max(0, ...before(id).filter((first) => here.has(first)).map((first) => visit(first, [...path, id]) + 1));
			at.set(id, column);
			return column;
		};
		for (const id of ids) visit(id, []);
		return at;
	}

	/** Everything before and after one card, however far. */
	function related(id: string): Set<string> {
		const all = new Set([id]);
		const follow = (from: string, next: (id: string) => string[], seen = new Set<string>()) => {
			for (const one of next(from)) {
				if (seen.has(one)) continue;
				seen.add(one);
				all.add(one);
				follow(one, next, seen);
			}
		};
		follow(id, before);
		follow(id, after);
		return all;
	}

	const here = () => placeId || rules.places[0].id;
	const tried = (): Tried => tryLearner(rules, passages, guides, learner, here());

	type Card = { id: string; lane: string; html: string };
	/** Cards in a lane for each kind or grove, and a column for how much comes before them. */
	function gridHtml(cards: Card[], lanes: readonly { id: string; name: string }[], first: string): string {
		if (!cards.length) return `<p class="up-empty">Nothing matches. Clear the search or show more above.</p>`;
		const at = columns(cards.map(({ id }) => id));
		const count = Math.max(...at.values()) + 1;
		const heads = Array.from({ length: count }, (_, i) =>
			`<div class="up-head">${i === 0 ? first : i === 1 ? "After one other" : `After ${i} in a row`}</div>`).join("");
		const rows = lanes.map(({ id, name }) => {
			const mine = cards.filter(({ lane }) => lane === id);
			if (!mine.length) return "";
			const cells = Array.from({ length: count }, (_, i) =>
				`<div class="up-cell">${mine.filter((card) => at.get(card.id) === i).map(({ html }) => html).join("")}</div>`).join("");
			return `<div class="up-lane-name">${esc(name)}</div>${cells}`;
		}).join("");
		// The first column usually holds the most, so its cards stand two by two.
		const crowded = lanes.some(({ id }) => cards.filter((card) => card.lane === id && !at.get(card.id)).length > 3);
		const widths = ["7rem", crowded ? "26.5rem" : "13rem", ...Array<string>(count - 1).fill("13rem")].join(" ");
		return `<div class="up-grid"${crowded ? " data-crowded" : ""} style="grid-template-columns:${widths}"><svg class="up-lines" aria-hidden="true"></svg><div class="up-corner"></div>${heads}${rows}</div>`;
	}

	/** The cards around the selected one, while its own panel is open. */
	const highlighted = () => {
		const id = selected();
		return id && panel === "item" ? related(id) : null;
	};

	function boardHtml(): string {
		const near = highlighted();
		const state = panel === "learner" ? tried() : null;
		if (onPassages) return passageBoardHtml(near, state);
		const wrong = new Set(problems().map(({ itemId }) => itemId));
		const card = (item: UnlockItem) => {
			const now = state?.items.get(item.id);
			const needs = item.needs.map((need) => describeNeed(need, names()));
			const left = now?.progress.filter(({ met }) => !met).map(({ need }) => describeNeed(need, names()));
			const text = now ? (now.state === "open" ? "Open" : (left ?? []).join(" · ") || "Its grove opens first") : needs.join(" · ") || "From the start";
			return `<button type="button" class="up-card" data-item="${esc(item.id)}" data-status="${item.status}"${
				now ? ` data-state="${now.state}"` : ""
			}${near && !near.has(item.id) ? " data-dim" : ""} aria-pressed="${item.id === chosen}">
				<span class="up-card-title">${esc(item.title)}${wrong.has(item.id) ? `<span class="up-mark" title="Has a problem">!</span>` : ""}</span>
				<span class="up-card-needs">${esc(text)}</span>
			</button>`;
		};
		return gridHtml(visible().map((item) => ({ id: item.id, lane: item.kind, html: card(item) })), ITEM_KINDS, "Needs only practice");
	}

	function passageBoardHtml(near: Set<string> | null, state: Tried | null): string {
		const card = (passage: Passage) => {
			const now = state?.passages.get(passage.id);
			const waits = now ? stillWaits(passage, now) : waitsFor(passage);
			const text = now && !waits.length ? PASSAGE_STATES[now.state] : waits.join(" · ") || "Once its grove is open";
			return `<button type="button" class="up-card" data-item="${esc(passage.id)}" data-core="${passage.core}"${
				now ? ` data-state="${now.state}"` : ""
			}${near && !near.has(passage.id) ? " data-dim" : ""} aria-pressed="${passage.id === picked}">
				<span class="up-card-title">${esc(passage.title)}</span>
				<span class="up-card-needs">${esc(text)}</span>
			</button>`;
		};
		return gridHtml(visiblePassages().map((passage) => ({ id: passage.id, lane: passage.place, html: card(passage) })), rules.places, "Needs no other passage");
	}
	const titles = (ids: string[]) => ids.map((id) => `“${passageName(id)}”`).join(", ");
	const have = (ids: string[]) => ids.map((id) => `After “${find(id)?.title ?? id}”`);
	const waitsFor = (passage: Passage): string[] => {
		const recall = buildsOn(rules, passage.id);
		return [
			passage.wordsFrom.length ? `Learn ${titles(passage.wordsFrom)}` : "",
			recall.length ? `Recall ${titles(recall)}` : "",
			...have(thingsBefore(rules, passage.id)),
			passage.guides.length > 1 ? `Read ${passage.guides.length - 1} of ${passage.guides.length} guides` : "",
		].filter(Boolean);
	};
	const stillWaits = (passage: Passage, now: PassageState): string[] => {
		if (now.state === "learned" || now.state === "open") return [];
		return [
			now.closed ? `${placeName(passage.place)} opens first` : "",
			now.learn.length ? `Learn ${titles(now.learn)}` : "",
			now.recall.length ? `Recall ${titles(now.recall)}` : "",
			...have(now.things),
			now.guides.length ? `Read ${plural(now.guides.length - 1, "guide")} first` : "",
		].filter(Boolean);
	};

	/** The lines are drawn from where the cards ended up. */
	function drawLines(): void {
		const grid = root.querySelector<HTMLElement>(".up-grid");
		const svg = grid?.querySelector("svg");
		if (!grid || !svg) return;
		const box = grid.getBoundingClientRect();
		svg.setAttribute("width", String(grid.scrollWidth));
		svg.setAttribute("height", String(grid.scrollHeight));
		const cards = new Map([...grid.querySelectorAll<HTMLElement>("[data-item]")].map((card) => [card.dataset.item, card]));
		const near = highlighted();
		const lines: string[] = [];
		for (const [own = "", card] of cards) {
			const to = card.getBoundingClientRect();
			for (const id of before(own)) {
				const from = cards.get(id)?.getBoundingClientRect();
				if (!from) continue;
				const [x1, y1] = [from.right - box.left, from.top + from.height / 2 - box.top];
				const [x2, y2] = [to.left - box.left, to.top + to.height / 2 - box.top];
				const bend = Math.max(18, (x2 - x1) / 2);
				const tone = near ? (near.has(id) && near.has(own) ? "on" : "off") : "";
				lines.push(`<path data-tone="${tone}" d="M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}"/>`);
			}
		}
		svg.innerHTML = lines.join("");
	}

	/** One rule, as controls that read like a sentence. */
	function needHtml(need: Need, path: string): string {
		const remove = `<button type="button" class="up-x" data-do="remove-need" data-path="${path}" aria-label="Remove this rule">×</button>`;
		if (isAny(need)) {
			return `<li class="up-need up-any"><div class="up-need-row"><strong>Any one of these</strong>${remove}</div>
				<ul>${need.any.map((one, i) => needHtml(one, `${path}.${i}`)).join("")}</ul>${addHtml(path)}</li>`;
		}
		const type = isItem(need) ? "item" : isCount(need) ? need.count : "clear";
		const types = [
			`<optgroup label="Practice">${Object.keys(COUNTS).map((id) => option(id, ACTIONS[id as CountId], type)).join("")}${option("clear", "Have nothing left to recall today", type)}</optgroup>`,
			`<optgroup label="Something else first">${option("item", "Have another item", type)}</optgroup>`,
		].join("");
		const field = (name: string, label: string, control: string) =>
			`<label class="up-field up-inline"><span>${label}</span>${control.replace("<select", `<select data-need="${name}" data-path="${path}"`).replace("<input", `<input data-need="${name}" data-path="${path}"`)}</label>`;
		const rows: string[] = [];
		if (isItem(need)) {
			const groups = ITEM_KINDS.map(({ id, name }) => {
				const mine = rules.items.filter((item) => item.kind === id && item.id !== chosen);
				return mine.length ? `<optgroup label="${name}">${mine.map((item) => option(item.id, item.title, need.item)).join("")}</optgroup>` : "";
			}).join("");
			const gone = find(need.item) ? "" : option(need.item, `${need.item} (missing)`, need.item);
			rows.push(field("item", "Which", `<select>${gone}${groups}</select>`));
			rows.push(field("daysAfter", "Days earlier", `<input type="number" min="0" value="${need.daysAfter ?? 0}">`));
		} else if (isCount(need)) {
			const { count, of = "here" } = need;
			const list = Array.isArray(of) ? of : null;
			const by = countsPassages(count) ? "passage" : countsPlaces(count) ? "place" : count === "answered" ? "visitor" : null;
			if (by) {
				const sets: [string, string][] =
					by === "passage"
						? [["here", "This grove"], ["core", "This grove’s core"], ["any", "Any grove"], ["list", "Chosen passages"]]
						: by === "place"
							? [["here", "This grove"], ["any", "Any grove"], ["list", "Chosen groves"]]
							: [["any", "Any visitors"], ["list", "Chosen visitors"]];
				rows.push(field("of", "Which", `<select>${sets.map(([id, name]) => option(id, name, list ? "list" : by === "visitor" ? "any" : String(of))).join("")}</select>`));
			}
			if (count === "days") {
				rows.push(field("of", "Which", `<select>${option("any", "All days", String(need.of ?? "any"))}${option("here", "Since this grove’s first tree", String(need.of ?? "any"))}</select>`));
			}
			if (list) {
				const title = (id: string) => 
					by === "place" ? placeName(id) : ((by === "visitor" ? find(id)?.title : passageById.get(id)?.title) ?? id);
				const chips = list.map((id) =>
					`<span class="up-chip">${esc(title(id))}<button type="button" data-do="unlist" data-path="${path}" data-id="${esc(id)}" aria-label="Remove ${esc(title(id))}">×</button></span>`).join("");
				const rest = by === "visitor"
					? rules.items.filter(({ id, kind }) => kind === "visitor" && id !== chosen && !list.includes(id)).map(({ id, title: name }) => option(id, name, "")).join("")
					: by === "place"
					? rules.places.filter(({ id }) => !list.includes(id)).map(({ id, name }) => option(id, name, "")).join("")
					: rules.places.map((place) => {
							const mine = passages.filter((passage) => passage.place === place.id && !list.includes(passage.id));
							return mine.length ? `<optgroup label="${esc(place.name)}">${mine.map(({ id, title: name }) => option(id, name, "")).join("")}</optgroup>` : "";
						}).join("");
				rows.push(`<div class="up-chips">${chips}<select data-need="list" data-path="${path}" aria-label="Add one"><option value="">Add…</option>${rest}</select></div>`);
			}
			if (by !== "place" || list) {
				const all = need.atLeast === "all";
				rows.push(`<div class="up-need-row">${field("atLeast", "How many", `<input type="number" min="1" value="${all ? "" : need.atLeast}"${all ? " disabled" : ""}>`)}${
					by ? `<label class="up-check"><input type="checkbox" data-need="all" data-path="${path}"${all ? " checked" : ""}> All of them</label>` : ""
				}</div>`);
			}
			if (count === "recalled") rows.push(field("times", "Times each", `<input type="number" min="1" value="${need.times ?? 1}">`));
			if (by === "passage" && !list) {
				rows.push(`<div class="up-need-row">${field("dhamma", "About", `<select>${option("", "Any subject", need.dhamma ?? "")}${DHAMMA_KINDS.map((id) => option(id, id, need.dhamma ?? "")).join("")}</select>`)}${
					field("depth", "Depth", `<select>${option("", "Any depth", String(need.depth ?? ""))}${Object.entries(DEPTHS).map(([id, name]) => option(id, name, String(need.depth ?? ""))).join("")}</select>`)}</div>`);
			}
		}
		return `<li class="up-need"><div class="up-need-row"><select data-need="type" data-path="${path}" aria-label="What is needed">${types}</select>${remove}</div>${rows.join("")}</li>`;
	}
	const addHtml = (path: string) =>
		`<div class="up-need-row"><button type="button" class="up-link" data-do="add-need" data-path="${path}">Add a rule</button>${
			path ? "" : `<button type="button" class="up-link" data-do="add-any">Add “any one of these”</button>`
		}</div>`;

	function itemHtml(): string {
		const item = find(chosen);
		if (!item) {
			return `<div class="up-hint"><h2>Choose an item</h2><p>Click a card to see everything it needs and everything it leads to, and to change its rules here. Press Save, and the grove follows the new rules.</p><p>What is marked “In the grove” or “To build” counts for learners. A later idea is only a plan. A new thing must also be drawn before it can appear.</p><p>The lines run from what comes first to what it opens. Cards in the first column need only practice.</p></div>`;
		}
		const text = (name: string, label: string, value = "", rows = 0, hint = "") =>
			`<label class="up-field"><span>${label}</span>${
				rows ? `<textarea rows="${rows}" data-text="${name}">${esc(value)}</textarea>` : `<input data-text="${name}" value="${esc(value)}">`
			}${hint ? `<small>${hint}</small>` : ""}</label>`;
		const next = itemsOpened(rules, item.id);
		const wrong = problems().filter(({ itemId }) => itemId === item.id);
		const opens = (item.passages ?? []).filter((id) => passageById.has(id));
		const everywhere = !item.places;
		return `<div class="up-item">
			${wrong.map((problem) => `<p class="up-problem">${esc(problem.text)}</p>`).join("")}
			<input class="up-title" data-text="title" value="${esc(item.title)}" aria-label="Name">
			<div class="up-segments" role="group" aria-label="How far it is">${(Object.keys(STATUS_NAMES) as Status[]).map((status) =>
				`<button type="button" data-do="status" data-id="${status}" aria-pressed="${item.status === status}">${STATUS_NAMES[status]}</button>`).join("")}</div>
			<label class="up-check"><input type="checkbox" data-set="focus"${focus ? " checked" : ""}> Show only what it is connected to</label>
			<h3>What it needs</h3>
			<ul class="up-needs">${item.needs.map((need, i) => needHtml(need, String(i))).join("") || "<li class=\"up-quiet\">Nothing. It is there from the start.</li>"}</ul>
			${addHtml("")}
			<h3>What it leads to</h3>
			<ul class="up-next">${next.map((one) => `<li><button type="button" class="up-link" data-do="go" data-id="${esc(one.id)}">${esc(one.title)}</button></li>`).join("")}${opens.map((id) => `<li>The passage ${passageLink(id)}</li>`).join("")}${next.length || opens.length ? "" : "<li class=\"up-quiet\">Nothing yet.</li>"}</ul>
			<button type="button" class="up-link" data-do="add-after">Add something that comes after this</button>
			<h3>In the grove</h3>
			${text("how", "What the learner is told", item.how, 2)}
			<label class="up-field"><span>Kind</span><select data-set="kind">${ITEM_KINDS.map(({ id, name }) => option(id, name, item.kind)).join("")}</select></label>
			<label class="up-field"><span>What the learner gets</span><select data-set="gives">${Object.entries(GIVES_NAMES).map(([id, name]) => option(id, name, item.gives)).join("")}</select></label>
			<label class="up-field"><span>How often</span><select data-set="scope">${option("all", "Earned once, then used in every grove", item.scope)}${option("grove", "Earned again in each grove", item.scope)}</select></label>
			<label class="up-check"><input type="checkbox" data-set="while"${item.while ? " checked" : ""}> It leaves when its rules no longer hold</label>
			<label class="up-check"><input type="checkbox" data-set="everywhere"${everywhere ? " checked" : ""}> It can be earned in every grove</label>
			${everywhere ? "" : `<div class="up-places">${rules.places.map(({ id, name }) =>
				`<label class="up-check"><input type="checkbox" data-set="place" value="${esc(id)}"${item.places?.includes(id) ? " checked" : ""}> ${esc(name)}</label>`).join("")}</div>`}
			<h3>Where it comes from</h3>
			${text("label", "Discourse", item.source?.label, 0)}
			${text("suttaId", "Its page on the site, such as mn26", item.source?.suttaId, 0)}
			${text("line", "Its line", item.source?.line, 2)}
			${text("note", "Notes for us. Learners never see them.", item.note, 4)}
			<div class="up-need-row up-foot"><button type="button" class="up-button" data-do="copy">Duplicate</button><button type="button" class="up-button" data-do="delete">Delete</button><code>${esc(item.id)}</code></div>
		</div>`;
	}

	const passageLink = (id: string) =>
		`<button type="button" class="up-link" data-do="go-passage" data-id="${esc(id)}">${esc(passageName(id))}</button>`;

	function passageHtml(): string {
		const passage = passageById.get(picked ?? "");
		if (!passage) {
			return `<div class="up-hint"><h2>Choose a passage</h2><p>Click a card to see what it waits for and what learning it opens.</p><p>A line runs from a passage to one that uses its words or builds on it. A thicker edge marks the core of a grove.</p></div>`;
		}
		const list = (rows: string[], none: string) =>
			`<ul class="up-next">${rows.map((row) => `<li>${row}</li>`).join("") || `<li class="up-quiet">${none}</li>`}</ul>`;
		const place = rules.items.find(({ opens }) => opens === passage.place);
		const recall = buildsOn(rules, passage.id);
		const from = (id: string) => {
			const other = passageById.get(id)?.place;
			return other && other !== passage.place ? ` <span class="up-quiet">${esc(placeName(other))}</span>` : "";
		};
		const link = (id: string) => passageLink(id) + from(id);
		const next = after(passage.id);
		const rule = openersOf(rules, passage.id);
		return `<div class="up-item">
			<h2>${esc(passage.title)}</h2>
			<p class="up-quiet">${esc([passage.source, `${DEPTHS[passage.depth as keyof typeof DEPTHS]}, about ${passage.kind}`, passage.core ? "core of its grove" : ""].filter(Boolean).join(" · "))}</p>
			<h3>What it waits for</h3>
			${list([
				place ? `Its grove, <button type="button" class="up-link" data-do="go" data-id="${esc(place.id)}">${esc(placeName(passage.place))}</button>` : "",
				...passage.wordsFrom.map((id) => `Learn ${link(id)}`),
				...recall.map((id) => `Recall ${link(id)} once`),
				...thingsBefore(rules, passage.id).map((id) => `Have <button type="button" class="up-link" data-do="go" data-id="${esc(id)}">${esc(find(id)?.title ?? id)}</button>`),
			].filter(Boolean), "Nothing.")}
			${rule.map(({ id }) => `<button type="button" class="up-link" data-do="go" data-id="${esc(id)}">Change what comes first</button>`).join("")}
			<h3>Grammar guides it rests on</h3>
			${list(passage.guides.map((id) => `${esc(guideById.get(id)?.title ?? id)}${guideById.get(id)?.onSite ? "" : ` <span class="up-quiet">not written yet</span>`}`), "None.")}
			<p class="up-quiet">One of them may still be unread. It then opens the lesson.</p>
			<h3>What learning it opens</h3>
			${list(next.map(link), "No other passage waits for it.")}
			<p class="up-quiet up-foot">The words and guides are kept in the course list, course.json.</p>
		</div>`;
	}

	function learnerHtml(): string {
		const { items, passages: state, order } = tried();
		const mine = order.length;
		const later = passages.filter(({ place, id }) => place === here() && !order.includes(id));
		const near = rules.items.filter((item) => items.get(item.id)?.state === "near");
		const opened = rules.items.filter((item) => items.get(item.id)?.state === "open").length;
		const finished = grovesBefore(rules, here()).size;
		const inState = (wanted: PassageState["state"]) => passages.filter(({ id }) => state.get(id)?.state === wanted);
		const [pickable, waiting] = [inState("open"), inState("near")];
		const slide = (key: keyof Learner, label: string, max: number) =>
			`<label class="up-slide"><span>${label}</span><output>${Math.min(max, Number(learner[key]))}</output><input type="range" min="${key === "times" ? 1 : 0}" max="${max}" value="${Number(learner[key])}" data-learner="${key}"></label>`;
		const tick = (key: "wall" | "tasks" | "quest" | "recited" | "clear", label: string) =>
			`<label class="up-check"><input type="checkbox" data-learner="${key}"${learner[key] ? " checked" : ""}> ${label}</label>`;
		return `<div class="up-learner">
			<h2>A learner in ${esc(placeName(here()))}</h2>
			<p class="up-quiet">${finished ? `They have finished the ${plural(finished, "grove")} before it. ` : ""}Move the sliders and watch the board. ${opened} unlocks are open and ${near.length} are within reach.</p>
			<div class="up-segments" role="group" aria-label="Start from">${MOMENTS.map(({ name }, i) => `<button type="button" data-do="moment" data-id="${i}" aria-pressed="${JSON.stringify(MOMENTS[i].learner) === JSON.stringify(learner)}">${name}</button>`).join("")}</div>
			<p class="up-quiet">The days are for 10 minutes on five days a week, from the simulation in the unlock design.</p>
			${slide("days", "Days of practice", 40)}
			${slide("learned", "Passages learned here", mine)}
			${later.length ? `<p class="up-quiet">${esc(titles(later.map(({ id }) => id)))} ${later.length === 1 ? "waits" : "wait"} for a later grove.</p>` : ""}
			${slide("recalled", "Of these, recalled", mine)}
			${slide("times", "Times each was recalled", 4)}
			${slide("read", "New lines read", mine)}
			${slide("own", "Said in their own words", mine)}
			${slide("life", "Used in daily life", mine)}
			${slide("fruit", "Trees in fruit", mine)}
			${slide("evergreen", "Evergreen trees", mine)}
			${slide("guides", "Grammar guides finished", 15)}
			${slide("answered", "Visitors answered", 12)}
			${tick("wall", "This grove’s wall is finished")}
			${tick("tasks", "This grove’s tasks are matched")}
			${tick("quest", "This grove’s quest is done")}
			${tick("recited", "This grove was recited in one sitting")}
			${tick("clear", "Nothing is left to recall today")}
			<h3>Passages they can pick now</h3>
			<ul class="up-next">${pickable.map(({ id, place }) => `<li>${passageLink(id)}${place === here() ? "" : ` <span class="up-quiet">${esc(placeName(place))}</span>`}</li>`).join("") || "<li class=\"up-quiet\">None.</li>"}</ul>
			<h3>Passages within reach</h3>
			<ul class="up-next">${waiting.map((passage) => `<li>${passageLink(passage.id)} <span class="up-quiet">${esc(stillWaits(passage, state.get(passage.id) as PassageState).join(" · "))}</span></li>`).join("") || "<li class=\"up-quiet\">None.</li>"}</ul>
			<h3>Unlocks within reach</h3>
			<ul class="up-next">${near.map((item) => `<li><button type="button" class="up-link" data-do="go" data-id="${esc(item.id)}">${esc(item.title)}</button> <span class="up-quiet">${esc(item.how)}</span></li>`).join("") || "<li class=\"up-quiet\">Nothing.</li>"}</ul>
		</div>`;
	}

	function problemsHtml(): string {
		const found = problems();
		if (!found.length) return `<div class="up-hint"><h2>No problems</h2><p>Every item can be reached, nothing waits for itself, nothing being built depends on an idea, no two things in a grove share a quest, every grove has enough passages for its rules, and every core passage can be learned in its own grove.</p></div>`;
		return `<h2>${plural(found.length, "problem")}</h2><ul class="up-next">${found.map(({ itemId, text }) =>
			`<li><button type="button" class="up-link" data-do="go" data-id="${esc(itemId)}">${esc(find(itemId)?.title || itemId)}</button> <span class="up-quiet">${esc(text)}</span></li>`).join("")}</ul>`;
	}

	root.innerHTML = `
		<header class="up-top"><h1>Unlock planner</h1><p class="up-notice" role="status"></p><div class="up-actions"></div></header>
		<div class="up-tools"></div>
		<div class="up-body"><div class="up-board" tabindex="-1"></div>
			<aside class="up-side"><div class="up-tabs" role="tablist"></div><div class="up-panel" role="tabpanel"></div></aside></div>`;
	const part = (name: string) => root.querySelector<HTMLElement>(`.up-${name}`) as HTMLElement;

	function renderTop(): void {
		const { length } = problems();
		part("notice").textContent = notice || (dirty() ? "Not saved yet" : "");
		part("actions").innerHTML = `
			<button type="button" class="up-button" data-do="undo"${past.length ? "" : " disabled"}>Undo</button>
			<button type="button" class="up-button" data-do="redo"${future.length ? "" : " disabled"}>Redo</button>
			${canSave ? `<button type="button" class="up-button up-main" data-do="save"${dirty() ? "" : " disabled"}>Save</button>` : `<button type="button" class="up-button up-main" data-do="copy-rules">Copy the rules</button>`}`;
		const tab = (id: Panel, name: string) =>
			`<button type="button" role="tab" data-do="panel" data-id="${id}" aria-selected="${panel === id}">${name}</button>`;
		part("tabs").innerHTML = tab("item", onPassages ? "Passage" : "Item") + tab("learner", "Try a learner") + tab("problems", length ? `Problems (${length})` : "Problems");
	}
	function renderTools(): void {
		const count = (status: Status) => rules.items.filter((item) => item.status === status).length;
		const boards = `<div class="up-segments" role="group" aria-label="Board">${[["", "Unlocks"], ["passages", "Passages"]].map(([id, name]) =>
			`<button type="button" data-do="board" data-id="${id}" aria-pressed="${onPassages === Boolean(id)}">${name}</button>`).join("")}</div>`;
		const place = `<label class="up-field up-inline"><span>Place</span><select data-tool="place">${option("", "Every place", placeId)}${rules.places.map(({ id, name }) => option(id, name, placeId)).join("")}</select></label>`;
		const finder = `<label class="up-field up-inline"><span>Find</span><input type="search" data-tool="search" value="${esc(search)}"></label>`;
		if (onPassages) {
			part("tools").innerHTML = boards + place + finder;
			return;
		}
		if (focus) {
			part("tools").innerHTML = `<p>Showing only what “${esc(find(focus)?.title)}” is connected to</p><button type="button" class="up-button" data-do="unfocus">Show everything again</button>`;
			return;
		}
		part("tools").innerHTML = `
			${boards}${place}
			<div class="up-filters" role="group" aria-label="Show">${(Object.keys(STATUS_NAMES) as Status[]).map((status) =>
				`<button type="button" data-do="show" data-id="${status}" data-status="${status}" aria-pressed="${shown.has(status)}">${STATUS_NAMES[status]} <span>${count(status)}</span></button>`).join("")}</div>
			${finder}
			<button type="button" class="up-button" data-do="add">Add an item</button>`;
	}
	function renderBoard(): void {
		const board = part("board");
		const { scrollLeft, scrollTop } = board;
		board.innerHTML = boardHtml();
		board.scrollTo(scrollLeft, scrollTop);
		if (panel === "learner") board.dataset.trying = "";
		else delete board.dataset.trying;
		drawLines();
	}
	function renderPanel(): void {
		const box = part("panel");
		const { scrollTop } = box;
		box.innerHTML = panel === "item" ? (onPassages ? passageHtml() : itemHtml()) : panel === "learner" ? learnerHtml() : problemsHtml();
		box.scrollTop = scrollTop;
	}
	function render(): void {
		renderTop();
		renderTools();
		renderBoard();
		renderPanel();
	}

	/** A place, status or search may hide the item someone asked to see. */
	function go(id: string): void {
		const item = find(id);
		if (!item) return;
		onPassages = false;
		chosen = id;
		panel = "item";
		shown.add(item.status);
		if (!visible().includes(item)) focus = null;
		if (!visible().includes(item)) {
			search = "";
			if (!visible().includes(item)) placeId = item.opens ?? item.places?.[0] ?? "";
		}
		render();
		part("panel").scrollTop = 0;
		root.querySelector(`[data-item="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}

	function goPassage(id: string): void {
		if (!passageById.has(id)) return;
		onPassages = true;
		picked = id;
		panel = "item";
		if (!visiblePassages().some((passage) => passage.id === id)) {
			search = "";
			if (placeId) placeId = passageById.get(id)?.place ?? "";
		}
		render();
		part("panel").scrollTop = 0;
		root.querySelector(`[data-item="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}

	function freeId(title: string): string {
		const base =
			title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
		let id = base;
		for (let n = 2; find(id); n++) id = `${base}-${n}`;
		return id;
	}
	function add(extra: Partial<UnlockItem>): void {
		const item: UnlockItem = {
			id: freeId(extra.title ?? "New item"), title: "New item", kind: "event", status: "idea", scope: "all",
			...(placeId ? { places: [placeId] } : {}), gives: "itself", needs: [], how: "", ...extra,
		};
		change(() => rules.items.push(item));
		go(item.id);
		root.querySelector<HTMLInputElement>(".up-title")?.select();
	}

	/** Finds the list a rule is in, and where, from a path such as "2" or "2.0". */
	function at(path: string): { list: Need[]; index: number } {
		const needs = (find(chosen) as UnlockItem).needs;
		const [outer, inner] = path.split(".").map(Number);
		const parent = needs[outer];
		return inner !== undefined && isAny(parent) ? { list: parent.any, index: inner } : { list: needs, index: outer };
	}

	async function save(): Promise<void> {
		const answer = await fetch(API, {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ rules, version }),
		}).catch(() => null);
		const data = (await answer?.json().catch(() => null)) as { version?: string; error?: string } | null;
		if (answer?.ok && data?.version) {
			version = data.version;
			saved = JSON.stringify(rules);
			notice = "Saved";
		} else if (answer?.status === 409) {
			notice = "The rules file changed since you opened this page. Copy the rules you need, then reload to get the new ones.";
		} else {
			notice = data?.error ?? "It could not be saved. Check that the site is running.";
		}
		renderTop();
	}

	const actions: Record<string, (id: string, path: string) => void> = {
		undo: () => step(past, future),
		redo: () => step(future, past),
		save: () => void save(),
		"copy-rules": () => {
			void navigator.clipboard.writeText(`${JSON.stringify(rules, null, "\t")}\n`).then(() => {
				notice = "Copied";
				renderTop();
			});
		},
		panel: (id) => {
			panel = id as Panel;
			render();
			part("panel").scrollTop = 0;
		},
		show: (id) => {
			const status = id as Status;
			if (!shown.delete(status)) shown.add(status);
			render();
		},
		unfocus: () => {
			focus = null;
			render();
			if (chosen) go(chosen);
		},
		board: (id) => {
			onPassages = Boolean(id);
			search = "";
			render();
			part("board").scrollTo(0, 0);
		},
		go: (id) => go(id),
		"go-passage": (id) => goPassage(id),
		add: () => add({}),
		"add-after": () => add({ needs: [{ item: chosen as string }] }),
		copy: () => {
			const item = structuredClone(find(chosen) as UnlockItem);
			delete item.opens;
			delete item.passages;
			add({ ...item, id: freeId(item.id), title: `${item.title} (copy)` });
		},
		delete: () => {
			change(() => {
				rules.items = rules.items.filter(({ id }) => id !== chosen);
			});
			chosen = null;
			focus = null;
			render();
		},
		status: (id) => {
			change(() => {
				(find(chosen) as UnlockItem).status = id as Status;
			});
			shown.add(id as Status);
			render();
		},
		"add-need": (_, path) => {
			const made: SimpleNeed = { count: "learned", atLeast: 1 };
			change(() => {
				const { needs } = find(chosen) as UnlockItem;
				const parent = path ? needs[Number(path)] : undefined;
				(parent && isAny(parent) ? parent.any : needs).push(made);
			});
			render();
		},
		"add-any": () => {
			change(() => (find(chosen) as UnlockItem).needs.push({ any: [{ count: "learned", atLeast: 1 }] }));
			render();
		},
		"remove-need": (_, path) => {
			change(() => {
				const { list, index } = at(path);
				list.splice(index, 1);
			});
			render();
		},
		unlist: (id, path) => {
			change(() => {
				const { list, index } = at(path);
				const need = list[index] as CountNeed;
				need.of = (need.of as string[]).filter((one) => one !== id);
			});
			render();
		},
		moment: (id) => {
			learner = { ...MOMENTS[Number(id)].learner };
			render();
		},
	};

	root.addEventListener("click", (event) => {
		const target = event.target as HTMLElement;
		const card = target.closest<HTMLElement>("[data-item]");
		if (card?.dataset.item) {
			const id = panel === "item" && selected() === card.dataset.item ? null : card.dataset.item;
			if (onPassages) picked = id;
			else chosen = id;
			panel = "item";
			render();
			part("panel").scrollTop = 0;
			root.querySelector<HTMLElement>(`[data-item="${CSS.escape(card.dataset.item)}"]`)?.focus({ preventScroll: true });
			return;
		}
		const button = target.closest<HTMLButtonElement>("[data-do]");
		if (button) actions[button.dataset.do ?? ""]?.(button.dataset.id ?? "", button.dataset.path ?? "");
	});

	let held = false;
	window.addEventListener("pointerdown", () => { held = true; }, true);
	window.addEventListener("pointerup", () => { held = false; }, true);

	/**
	 * Text and numbers leave the panel as it is, so that Tab still lands. When a
	 * click on a card or button ended the edit, those stay until it is through.
	 */
	function refresh(all: boolean): void {
		if (all) return render();
		const update = () => {
			renderTop();
			renderBoard();
		};
		if (held) window.addEventListener("pointerup", () => setTimeout(update), { once: true });
		else update();
	}

	function setNeed(control: HTMLInputElement | HTMLSelectElement): void {
		const { need: field = "", path = "" } = control.dataset;
		const { list, index } = at(path);
		const { value } = control;
		const number = Math.max(1, Math.round(Number(value)) || 1);
		change(() => {
			if (field === "type") {
				const first = rules.items.find(({ id }) => id !== chosen)?.id ?? "";
				list[index] = value === "item" ? { item: first } : value === "clear" ? { clear: true } : { count: value as CountId, atLeast: 1 };
				return;
			}
			const need = list[index];
			if (isAny(need)) return;
			if (isItem(need)) {
				if (field === "item") need.item = value;
				else if (Number(value) > 0) need.daysAfter = Math.round(Number(value));
				else delete need.daysAfter;
			} else if (isCount(need)) {
				if (field === "of") {
					delete need.at;
					if (need.count === "days") {
						if (value === "here") need.of = value;
						else delete need.of;
					} else if (value === "list") {
						need.of = [];
						delete need.dhamma;
						delete need.depth;
					} else if (value === "here") delete need.of;
					else need.of = value as "core" | "any";
				} else if (field === "list" && Array.isArray(need.of)) need.of.push(value);
				else if (field === "atLeast") need.atLeast = number;
				else if (field === "all") need.atLeast = (control as HTMLInputElement).checked ? "all" : 1;
				else if (field === "times") {
					if (number > 1) need.times = number;
					else delete need.times;
				} else if (field === "dhamma") {
					if (value) need.dhamma = value as CountNeed["dhamma"];
					else delete need.dhamma;
				} else if (field === "depth") {
					if (value) need.depth = Number(value) as CountNeed["depth"];
					else delete need.depth;
				}
			}
		});
		refresh(control instanceof HTMLSelectElement || field === "all");
	}

	function setItem(control: HTMLInputElement | HTMLSelectElement): void {
		const item = find(chosen) as UnlockItem;
		const on = (control as HTMLInputElement).checked;
		if (control.dataset.set === "focus") {
			focus = on ? chosen : null;
			render();
			part("board").scrollTo(0, 0);
			return;
		}
		const { value } = control;
		change(() => {
			switch (control.dataset.set) {
				case "kind":
					item.kind = value as UnlockItem["kind"];
					break;
				case "gives":
					item.gives = value as UnlockItem["gives"];
					break;
				case "scope":
					item.scope = value as UnlockItem["scope"];
					break;
				case "while":
					if (on) item.while = true;
					else delete item.while;
					break;
				case "everywhere":
					if (on) delete item.places;
					else item.places = [placeId || rules.places[0].id];
					break;
				case "place":
					item.places = rules.places
						.map(({ id }) => id)
						.filter((id) => (id === value ? on : item.places?.includes(id)));
			}
		});
		render();
	}

	function setText(control: HTMLInputElement | HTMLTextAreaElement): void {
		const item = find(chosen) as UnlockItem;
		const value = control.value.trim();
		change(() => {
			const field = control.dataset.text;
			if (field === "title" || field === "how") item[field] = value;
			else if (field === "note") {
				if (value) item.note = value;
				else delete item.note;
			} else {
				const source = { label: "", ...item.source, [field as string]: value };
				if (!source.suttaId) delete source.suttaId;
				if (!source.line) delete source.line;
				if (source.label || source.suttaId || source.line) item.source = source;
				else delete item.source;
			}
		});
		refresh(false);
	}

	root.addEventListener("change", (event) => {
		const control = event.target as HTMLInputElement | HTMLSelectElement;
		const { need, set, text, tool } = control.dataset;
		if (need) setNeed(control);
		else if (set) setItem(control);
		else if (text) setText(control as HTMLInputElement);
		else if (tool === "place") {
			placeId = control.value;
			render();
			part("board").scrollTo(0, 0);
		}
	});
	root.addEventListener("input", (event) => {
		const control = event.target as HTMLInputElement;
		if (control.dataset.tool === "search") {
			search = control.value;
			renderBoard();
			part("board").scrollTo(0, 0);
		}
		if (control.dataset.text || control.dataset.need) {
			root.querySelector('[data-do="save"]')?.removeAttribute("disabled");
		}
		const key = control.dataset.learner as keyof Learner | undefined;
		if (!key) return;
		learner = { ...learner, [key]: control.type === "checkbox" ? control.checked : Number(control.value) };
		// Nobody recalls more passages than they learned.
		if (key === "learned") learner.recalled = Math.min(learner.recalled, learner.learned);
		if (key === "recalled") learner.learned = Math.max(learner.learned, learner.recalled);
		renderBoard();
		if (control.type === "checkbox") return renderPanel();
		for (const other of root.querySelectorAll<HTMLInputElement>("input[type=range]")) {
			const value = String(Number(learner[other.dataset.learner as keyof Learner]));
			if (other !== control) other.value = value;
			const out = other.parentElement?.querySelector("output");
			if (out) out.textContent = value;
		}
	});
	// Rebuilding the lists while a slider is held would drop it.
	root.addEventListener("change", (event) => {
		if ((event.target as HTMLElement).matches("input[type=range]")) renderPanel();
	});

	document.addEventListener("keydown", (event) => {
		const typing = (event.target as HTMLElement).matches("input, textarea, select");
		const command = event.metaKey || event.ctrlKey;
		const key = event.key.toLowerCase();
		if (command && key === "s" && canSave) {
			event.preventDefault();
			(document.activeElement as HTMLElement | null)?.blur();
			if (dirty()) void save();
		} else if (command && key === "z" && !typing) {
			event.preventDefault();
			if (event.shiftKey) step(future, past);
			else step(past, future);
		} else if (key === "escape" && selected() && panel === "item" && !typing) {
			if (onPassages) picked = null;
			else chosen = null;
			render();
		}
	});
	window.addEventListener("beforeunload", (event) => {
		if (dirty()) event.preventDefault();
	});
	new ResizeObserver(drawLines).observe(part("board"));
	document.fonts?.ready.then(drawLines);
	render();
}

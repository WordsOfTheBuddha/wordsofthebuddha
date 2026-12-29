/**
 * Padadīpa in the site's bottom drawer. BottomDrawer.astro loads this on the
 * first Pāli lookup and stays in charge of the drawer itself: opening,
 * closing, Previous and Next, the DPD and PED view, and the one Back stack
 * that every view here shares with it.
 */
import pilot from "../../data/padadipa/pilot.json";
import { createEntries, formKey, type Look, type PadadipaData } from "./entries";
import { askForm, reportForm, type AskOn, type EntryPart } from "./forms";
import { restoreScroll } from "../restoreScroll";
import { createSearch } from "./search";
import { ASK_REPORT, askLine, createViews, esc, nothingFound, titleRow } from "./views";

/** One view the drawer can come back to. */
export type DrawerStep = {
	label: string;
	/** Draw it again, as it was left. */
	restore: () => void;
	/** Remember how it stands, just before something else replaces it. */
	leave?: () => void;
};

export type DrawerHost = {
	/** Put markup in the drawer and open it. */
	show: (html: string) => void;
	body: () => HTMLElement;
	/** Make `step` the current view; `nested` keeps a way back to the last. */
	enter: (step: DrawerStep, nested: boolean) => void;
	back: () => void;
	backLabel: () => string | null;
	/** Look up any Pāli word: ours first, then DPD and PED. */
	lookup: (word: string) => void;
	/** DPD and PED only. */
	dictionaries: (word: string) => void;
	hasDictionaryWord: (word: string) => Promise<boolean>;
	/** Encyclopedia entries whose name starts with what was typed. */
	encyclopedia: (typed: string) => Promise<{ name: string; href: string }[]>;
	openEncyclopedia: (href: string, from: HTMLElement) => void;
};

const text = (el: Element | null | undefined) =>
	(el?.textContent ?? "").replace(/\s+/g, " ").trim();

export function createPadadipa(host: DrawerHost) {
	const entries = createEntries(pilot as unknown as PadadipaData);
	const views = createViews(entries);
	const search = createSearch(entries);
	const { passages } = entries.data;

	type WordView = { look: Look; full: boolean; top: number };
	/** The word on show, when the view is one of ours. */
	let current: WordView | null = null;
	/** The last DPD, PED or no-meaning view, for its "Add this word?". */
	let missing: AskOn | null = null;
	let fields = 0;

	/** Each word's neighbours on the page, for recognizing the passage. */
	function find(word: string, el?: Element | null): Look | null {
		const block = el?.closest(
			"p, li, blockquote, .pali-paragraph, .lp-phrase-pali",
		);
		if (!el || !block) return entries.find(word);
		const row = [...block.querySelectorAll(".pali-word")];
		// A list item can hold further blocks; keep to the word's own.
		const own = row.filter(
			(w) =>
				w.closest("p, li, blockquote, .pali-paragraph, .lp-phrase-pali") ===
				block,
		);
		const at = own.indexOf(el);
		const look = entries.find(
			word,
			own.map((w) => w.textContent ?? ""),
			at,
		);
		return look;
	}

	function draw(view: WordView) {
		current = view;
		const back = host.backLabel();
		host.show(
			view.full ? views.full(view.look, back) : views.short(view.look, back),
		);
		const body = host.body();
		restoreScroll(body, view.top);
		if (!view.full) return;
		body
			.querySelector<HTMLElement>(".pd-headword")
			?.focus({ preventScroll: true });
		void host.encyclopedia(view.look.id).then((list) => {
			const slot = body.querySelector("[data-pd-encyclopedia]");
			const hit = list.find((x) => plain(x.name) === plain(view.look.id));
			if (!slot || !hit || current !== view) return;
			slot.innerHTML = `<button type="button" class="pd-related" data-pd-entry="${esc(hit.href)}">Its own page</button>`;
		});
	}
	/** A word without its accents, as people type it. */
	const plain = (s: string) =>
		formKey(s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));

	function open(look: Look, nested: boolean) {
		const view: WordView = { look, full: false, top: 0 };
		host.enter(
			{
				label: look.head,
				restore: () => draw(view),
				leave: () => {
					view.top = host.body().scrollTop;
				},
			},
			nested,
		);
		draw(view);
		if (nested) focusBack();
	}
	const focusBack = () =>
		host
			.body()
			.querySelector<HTMLElement>(".pd-back")
			?.focus({ preventScroll: true });

	/* ---------- Look up a word ---------- */

	function openSearch() {
		const state = { typed: "", top: 0, seen: false };
		const restore = () => drawSearch(state);
		host.enter(
			{
				label: "your search",
				restore,
				leave: () => {
					state.top = host.body().scrollTop;
				},
			},
			true,
		);
		restore();
	}

	type Row = {
		html: string;
		pick: (from: HTMLElement) => void;
	};
	const marked = (s: string) =>
		esc(s).replace(/\u0001/g, "<mark>").replace(/\u0002/g, "</mark>");

	function drawSearch(state: { typed: string; top: number; seen: boolean }) {
		current = null;
		const list = `pd-hits-${++fields}`;
		host.show(`<div class="pd pd-find">
			${titleRow(host.backLabel(), `<input class="pd-input" type="text" role="combobox" aria-label="Look up a word" aria-autocomplete="list" aria-expanded="false" aria-controls="${list}" placeholder="Pāli or English" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`)}
			<p class="pd-say" role="status"></p>
			<div class="pd-hits" role="listbox" id="${list}" aria-label="Suggestions"></div>
			<div class="pd-actions"></div>
			<p class="pd-credit">Padadīpa has entries for its first 100 words so far. Other words come from this site’s glosses and from DPD.</p>
		</div>`);
		const body = host.body();
		const input = body.querySelector<HTMLInputElement>(".pd-input")!;
		const say = body.querySelector<HTMLElement>(".pd-say")!;
		const hits = body.querySelector<HTMLElement>(".pd-hits")!;
		const actions = body.querySelector<HTMLElement>(".pd-actions")!;
		let rows: Row[] = [];
		let at = -1;
		let turn = 0;
		/** How far down the reader had left the list, until it's all back. */
		let left = state.top;

		const mark = (n: number) => {
			at = n;
			[...hits.children].forEach((el, i) =>
				el.setAttribute("aria-selected", String(i === n)),
			);
			if (n >= 0) {
				input.setAttribute("aria-activedescendant", `${list}-${n}`);
				hits.children[n].scrollIntoView({ block: "nearest" });
			} else input.removeAttribute("aria-activedescendant");
		};
		const paint = (typed: string, exact: boolean, near: boolean, done: boolean) => {
			hits.innerHTML = rows
				.map(
					(row, i) =>
						`<div class="pd-hit" role="option" id="${list}-${i}" aria-selected="false">${row.html}</div>`,
				)
				.join("");
			hits.hidden = !rows.length;
			input.setAttribute("aria-expanded", String(!!rows.length));
			mark(-1);
			const q = esc(typed);
			say.classList.toggle("is-quiet", !!typed && rows.length > 0 && !near);
			say.innerHTML = !typed
				? "Type a Pāli word, any form of it, or its English meaning. You don’t need the accents."
				: near
					? `<b>Nothing here for “${q}” yet.</b> These are spelled almost the same:`
					: rows.length
						? `${rows.length} ${rows.length === 1 ? "suggestion" : "suggestions"}`
						: done
							? `<b>Nothing here for “${q}” yet.</b> Tell us it’s missing, or add what you know about it.`
							: "Looking…";
			actions.innerHTML =
				!typed || !done || exact
					? ""
					: rows.length && !near
						? `<button type="button" class="pd-flag" data-ask>Not here? Ask for “${q}”</button>`
						: `<button type="button" class="pd-big" data-ask>Ask for this word</button><button type="button" class="pd-big is-line" data-ask="suggest">Suggest an entry</button>`;
			if (left) restoreScroll(body, left);
			if (done) left = 0;
		};
		const fill = async () => {
			const mine = ++turn;
			const typed = input.value.trim();
			state.typed = input.value;
			const found = search(typed);
			rows = found.hits.map((hit) => ({
				html: `<span class="pd-hit-word">${hit.form ? `<i lang="pi">${esc(hit.form)}</i>, a form of ` : ""}<b lang="pi">${esc(hit.id)}</b></span><span class="pd-hit-text">${marked(hit.text)}</span>`,
				pick: () => {
					const look = entries.lookId(hit.id);
					if (look) open(look, true);
				},
			}));
			const settled = !typed || found.exact;
			paint(typed, found.exact, found.near, settled);
			if (settled) return;
			// The encyclopedia and DPD load on demand, so wait for a pause.
			await new Promise((ok) => setTimeout(ok, 180));
			if (mine !== turn) return;
			const [pages, inDpd] = await Promise.all([
				host.encyclopedia(typed).catch(() => []),
				/\s/.test(typed)
					? false
					: host.hasDictionaryWord(typed).catch(() => false),
			]);
			if (mine !== turn || !input.isConnected) return;
			const more: Row[] = pages
				.filter((x) => !found.hits.some((h) => plain(h.id) === plain(x.name)))
				.slice(0, 4)
				.map((x) => ({
					html: `<span class="pd-hit-word"><b lang="pi">${esc(x.name)}</b></span><span class="pd-tag">On this site</span>`,
					pick: (from) => host.openEncyclopedia(x.href, from),
				}));
			if (inDpd) {
				more.unshift({
					html: `<span class="pd-hit-word"><b lang="pi">${esc(typed.toLowerCase())}</b></span><span class="pd-tag">From DPD</span>`,
					pick: () => host.lookup(typed.toLowerCase()),
				});
			}
			const near = found.near && !more.length;
			rows = found.near && more.length ? more : [...rows, ...more];
			const exact =
				inDpd || pages.some((x) => plain(x.name) === plain(typed));
			paint(typed, exact, near, true);
		};

		input.value = state.typed;
		input.addEventListener("input", () => {
			left = 0;
			void fill();
		});
		input.addEventListener("keydown", (e) => {
			const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
			if (step && rows.length) {
				e.preventDefault();
				mark(
					at < 0
						? step > 0
							? 0
							: rows.length - 1
						: (at + step + rows.length) % rows.length,
				);
			} else if (e.key === "Enter" && !e.isComposing) {
				e.preventDefault();
				if (rows.length) rows[Math.max(at, 0)].pick(input);
				else actions.querySelector("button")?.focus();
			}
		});
		hits.addEventListener("mousedown", (e) => e.preventDefault());
		hits.addEventListener("click", (e) => {
			const el = (e.target as Element).closest(".pd-hit");
			if (el) rows[[...hits.children].indexOf(el)]?.pick(input);
		});
		actions.addEventListener("click", (e) => {
			const el = (e.target as Element).closest<HTMLElement>("[data-ask]");
			if (!el) return;
			openAsk({
				word: input.value.trim(),
				where: "",
				suggest: el.dataset.ask === "suggest",
			});
		});
		void fill();
		if (!state.seen) input.focus({ preventScroll: true });
		state.seen = true;
	}

	/* ---------- Forms ---------- */

	function openForm(title: string, make: (leave: () => void) => HTMLElement) {
		const restore = () => {
			current = null;
			host.show(
				`<div class="pd pd-formview">${titleRow(host.backLabel(), title)}</div>`,
			);
			host.body().querySelector(".pd")!.append(make(() => host.back()));
			host.body().scrollTop = 0;
			focusBack();
		};
		host.enter({ label: "the form", restore }, true);
		restore();
	}
	function openAsk(on: AskOn) {
		openForm(on.suggest ? "Suggest an entry" : "Ask for a word", (leave) =>
			askForm(on, leave),
		);
	}

	/** The entry's parts, read off the full view, so the two never differ. */
	function partsOf(look: Look): EntryPart[] {
		if (look.entry.one) return [];
		const page = document.createElement("template");
		page.innerHTML = views.full(look, null);
		const root = page.content;
		root.querySelectorAll(".pd-here").forEach((x) => x.remove());
		const parts: EntryPart[] = [
			{
				title: "The short meaning",
				items: [
					{
						name: text(root.querySelector(".pd-now")) || look.entry.sum || "",
						tag: "The short meaning",
					},
				],
			},
			{
				title: "Senses and examples",
				items: [...root.querySelectorAll(".pd-sense")].map((el) => {
					const ref = text(el.querySelector(".pd-english a"));
					const name = text(el.querySelector("p"));
					return {
						name,
						tag: text(el.querySelector("strong")) + (ref ? `, ${ref}` : ""),
						quote: text(el.querySelector(".pd-english")),
					};
				}),
			},
			{
				title: "Related words",
				items: (look.entry.r ?? []).map(([word, en]) => ({
					name: `${word} ${en}`,
					tag: `Related word: ${word}`,
				})),
			},
			{
				title: "Key discourses",
				items: (look.entry.k ?? []).map(([ref, title, why]) => ({
					name: `${ref} ${title}`,
					tag: `Key discourse: ${ref}`,
					quote: why,
				})),
			},
		];
		return parts.filter((part) => part.items.length);
	}

	function report() {
		if (!current) return;
		const { look } = current;
		const P = look.p >= 0 ? passages[look.p] : null;
		const line = P ? P.c[P.k[look.i][2]] : null;
		const senses = look.entry.s ?? [];
		const on = {
			word: look.head,
			passage: P ? (look.elsewhere ? `like ${P.ref}` : P.ref) : "",
			line: P && line ? P.pa.slice(line[0], line[1]).trim() : "",
			shown:
				look.note ||
				look.entry.one ||
				(look.sense >= 0
					? senses[look.sense].slice(0, 2).filter(Boolean).join(": ")
					: look.entry.sum) ||
				"",
			parts: partsOf(look),
		};
		openForm(`Improve <b lang="pi">${esc(look.head)}</b>`, (leave) =>
			reportForm(on, leave),
		);
	}

	/** Answers a tap on anything drawn here. True when it was ours. */
	function click(target: Element): boolean {
		const act = target.closest<HTMLElement>("[data-pd]")?.dataset.pd;
		if (act) {
			if (act === "back") host.back();
			else if (act === "report") report();
			else if (act === "ask" && missing) openAsk(missing);
			else if (act === "dictionaries" && current)
				host.dictionaries(current.look.id);
			else if ((act === "more" || act === "less") && current) {
				current.full = act === "more";
				current.top = 0;
				draw(current);
				if (act === "less")
					host
						.body()
						.querySelector<HTMLElement>("[data-pd=more]")
						?.focus({ preventScroll: true });
			}
			return true;
		}
		const page = target.closest<HTMLElement>("[data-pd-entry]");
		if (page) {
			host.openEncyclopedia(page.dataset.pdEntry!, page);
			return true;
		}
		const related = target.closest<HTMLElement>("[data-pd-word]");
		if (related) {
			host.lookup(related.dataset.pdWord!);
			return true;
		}
		const word = target.closest<HTMLElement>("[data-pd-at]");
		if (word) {
			if (word.classList.contains("is-current")) return true;
			const [p, i] = word.dataset.pdAt!.split(".").map(Number);
			const look = entries.lookAt(p, i);
			if (look) open(look, true);
			else host.lookup(formKey(text(word)));
			return true;
		}
		return false;
	}

	return {
		find,
		findByLemma: entries.findByLemma,
		open,
		openSearch,
		click,
		/** A DPD and PED view is on show for a word we haven't written. */
		lacking(word: string, where: string): string {
			current = null;
			missing = { word, where };
			return askLine();
		},
		/** DPD's view of a word that does have our entry. */
		has: (word: string, definitions: { lemma?: string }[]) =>
			!!(entries.find(word) ?? entries.findByLemma(word, definitions)),
		nothing(word: string, where: string) {
			current = null;
			missing = { word, where };
			host.show(nothingFound(word, host.backLabel()));
		},
	};
}

export type Padadipa = ReturnType<typeof createPadadipa>;
export { ASK_REPORT };

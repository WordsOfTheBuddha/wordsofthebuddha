/**
 * Padadīpa in the site's bottom drawer. BottomDrawer.astro loads this on the
 * first Pāli lookup and stays in charge of the drawer itself: opening,
 * closing, Previous and Next, the DPD and PED view, and the one Back stack
 * that every view here shares with it.
 */
import pilot from "../../data/padadipa/pilot.json";
import { formKey, type Entries, type Look, type PadadipaData } from "./entries";
import { askForm, reportForm, type AskOn } from "./forms";
import { restoreScroll } from "../restoreScroll";
import { createSearch } from "./search";
import { ASK_REPORT, askLine, esc, nothingFound, titleRow } from "./views";
import { baseForm, coversFirstMeaning, createWords, sourceOf, type Source } from "./words";
import { createHere, type Pick } from "./here";
import { pageWordView, readPageWord, type PageWord } from "./pageWord";
import type { WordRow } from "./wordFiles";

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

/** A word to open. Without a source of its own it is one of the pilot's. */
type Opened = Look & { source?: Source };

async function fetchJson(url: string): Promise<unknown> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return response.json();
}

export function createPadadipa(host: DrawerHost) {
	const own = sourceOf(pilot as unknown as PadadipaData);
	const { entries } = own;
	const search = createSearch(entries);
	const words = createWords(fetchJson);
	const here = createHere(fetchJson);
	const count = () =>
		Object.values(entries.data.words).filter((entry) => !entry.dpd).length + words.written();
	void words.load();

	type WordView = { look: Look; source: Source; full: boolean; top: number };
	/** The word on show, when the view is one of ours. */
	let current: WordView | null = null;
	/** The last DPD, PED or no-meaning view, for its "Add this word?". */
	let missing: AskOn | null = null;
	/** The word on show, when the page alone says what it means. */
	let onPage = "";
	let fields = 0;

	/** The words of the paragraph a word stands in, and its place among them. */
	function around(el?: Element | null): [row: string[], at: number] {
		const block = el?.closest(
			"p, li, blockquote, .pali-paragraph, .lp-phrase-pali",
		);
		if (!el || !block) return [[], -1];
		// A list item can hold further blocks; keep to the word's own.
		const row = [...block.querySelectorAll(".pali-word")].filter(
			(w) =>
				w.closest("p, li, blockquote, .pali-paragraph, .lp-phrase-pali") ===
				block,
		);
		return [row.map((w) => w.textContent ?? ""), row.indexOf(el)];
	}
	const findIn = (from: Entries, word: string, el?: Element | null) =>
		from.find(word, ...around(el));

	/** An entry with the meaning the page gives the word, without asking DPD for it. */
	async function findSaid(word: string, { here }: PageWord, el?: Element | null): Promise<Opened | null> {
		const found = await findMore(word, undefined, el);
		// Another word can be spelled the same.
		return found && coversFirstMeaning(found.entry, [{ meaning: here }]) ? found : null;
	}

	/** What the page says of a word, where we have no entry for it. */
	function openSaid(head: string, word: PageWord, nested: boolean) {
		const restore = () => {
			current = null;
			onPage = head;
			missing = { word: head, where: "" };
			host.show(pageWordView(head, word, host.backLabel()));
		};
		host.enter({ label: head, restore }, nested);
		restore();
	}

	/** What this paragraph's glosses, or our rules, say a word means in it. */
	const pickAt = (el?: Element | null): Promise<Pick | null> =>
		Promise.race([
			here.at(...around(el)).catch(() => null),
			// The entry opens without it when the network is slow.
			new Promise<null>((done) => setTimeout(done, 1200, null)),
		]);

	/** The look with the meaning its own paragraph gives the word. */
	async function settle<T extends Look>(look: T, el?: Element | null): Promise<T> {
		// The page can say it itself, as the drafts of the Vinaya do.
		const said = readPageWord(el);
		if (said) {
			const head = el!.textContent ?? look.head;
			return { ...look, head, form: formKey(head), note: said.here };
		}
		const senses = look.entry.s ?? [];
		if (senses.length < 2 || (look.sense >= 0 && !look.elsewhere)) return look;
		const pick = await pickAt(el);
		if (!pick || pick.word !== look.id || !senses[pick.sense]) {
			await words.load();
			return look.p < 0 && words.isUsual(look.id)
				? { ...look, sense: 0, usual: true }
				: { ...look, open: !!el && look.p < 0 };
		}
		if (pick.sense === look.sense) return look;
		return look.elsewhere
			? { ...look, p: -1, i: -1, note: undefined, elsewhere: false, sense: pick.sense }
			: { ...look, sense: pick.sense, nearby: pick.nearby };
	}
	const find = (word: string, el?: Element | null) => findIn(entries, word, el);

	/** The word a lookup means among those with a file, once DPD has answered. */
	async function findMore(
		word: string,
		definitions: { lemma?: string; meaning?: string }[] | undefined,
		el?: Element | null,
	): Promise<Opened | null> {
		await words.load();
		// A gloss in the paragraph says which of several words this is, and
		// that its rarer meaning is the one meant.
		const pick = await pickAt(el);
		const glossed = pick && !pick.nearby && words.among(pick.word, definitions);
		if (glossed) return words.look(glossed, word).catch(() => null);
		const row = words.match(word, definitions);
		if (!row) return null;
		return words
			.look(row, word, (from) => findIn(from, word, el), definitions)
			.catch(() => null);
	}
	const openable = (row: WordRow) => words.look(row, row[1]).catch(() => null);

	/** A form that belongs to one written word needs no dictionary to say so. */
	async function findWritten(word: string, el?: Element | null): Promise<Opened | null> {
		await words.load();
		const row = words.writtenForm(word);
		return (
			row &&
			words.look(row, word, (from) => findIn(from, word, el)).catch(() => null)
		);
	}

	/** A word inside a quoted passage, whose entry the passage names. */
	async function openPlace(source: Source, p: number, i: number, head: string) {
		const P = source.entries.data.passages[p];
		const id = P?.k[i]?.[3];
		const here = source.entries.lookAt(p, i);
		if (here) return open({ ...here, source }, true);
		const inPassage = (from: Entries) => {
			const at = from.data.passages.findIndex((x) => x.id === P?.id);
			return at < 0 ? null : from.lookAt(at, i);
		};
		const pilots = id ? (inPassage(entries) ?? entries.lookId(id, head)) : null;
		if (pilots?.id === id && pilots) return open(pilots, true);
		await words.load();
		const row = id ? words.named(id) : null;
		const more = row && (await words.look(row, head, inPassage).catch(() => null));
		if (more) open(more, true);
		else host.lookup(formKey(head));
	}

	/** Open a word we name ourselves: a related word, or a pick from the search. */
	async function openWord(word: string) {
		const look = entries.lookId(word);
		if (look) return open(look, true);
		await words.load();
		const row = words.named(word);
		const more = row && (await openable(row));
		if (more) open(more, true);
		else host.lookup(word);
	}

	function draw(view: WordView) {
		current = view;
		const back = host.backLabel();
		const { views } = view.source;
		host.show(
			view.full ? views.full(view.look, back) : views.short(view.look, back),
		);
		const body = host.body();
		restoreScroll(body, view.top);
		if (!view.full) return;
		body
			.querySelector<HTMLElement>(".pd-headword")
			?.focus({ preventScroll: true });
		if (view.look.entry.page) return;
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

	function open(look: Opened, nested: boolean) {
		const view: WordView = { look, source: look.source ?? own, full: false, top: 0 };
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
			<p class="pd-credit">Padadīpa has written entries for ${count()} words so far. Other meanings are gathered from this site’s glosses, or come from DPD.</p>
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
				words.load(),
			]);
			if (mine !== turn || !input.isConnected) return;
			const ours = words
				.starting(typed, 6)
				.filter((r) => !entries.lookId(r[1]));
			const more: Row[] = ours.map((r) => ({
				html: `<span class="pd-hit-word"><b lang="pi">${esc(r[1])}</b></span><span class="pd-hit-text">${esc(r[2])}</span>`,
				pick: () =>
					void openable(r).then((look) => {
						if (look) open(look, true);
					}),
			}));
			// People and other pages that no gloss explains
			const listed = new Set([
				...found.hits.map((h) => plain(h.id)),
				...ours.map((r) => plain(r[1])),
			]);
			more.push(
				...pages
					.filter((x) => !listed.has(plain(x.name)) && !words.filed(x.name))
					.slice(0, 3)
					.map((x): Row => ({
						html: `<span class="pd-hit-word"><b lang="pi">${esc(x.name)}</b></span><span class="pd-tag">On this site</span>`,
						pick: (from) => host.openEncyclopedia(x.href, from),
					})),
			);
			// Our own entry leads on to DPD, so it needs no row of its own then.
			if (inDpd && !ours.some((r) => formKey(r[1]) === formKey(typed))) {
				more.unshift({
					html: `<span class="pd-hit-word"><b lang="pi">${esc(typed.toLowerCase())}</b></span><span class="pd-tag">From DPD</span>`,
					pick: () => host.lookup(typed.toLowerCase()),
				});
			}
			const near = found.near && !more.length;
			rows = found.near && more.length ? more : [...rows, ...more];
			const exact =
				inDpd ||
				ours.some((r) => plain(r[1]) === plain(typed)) ||
				pages.some((x) => plain(x.name) === plain(typed));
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

	function report() {
		if (!current) return;
		const { look, source } = current;
		const { passages } = source.entries.data;
		const P = look.p >= 0 ? passages[look.p] : null;
		const line = P ? P.c[P.k[look.i][2]] : null;
		const senses = look.entry.s ?? [];
		const on = {
			word: look.head,
			passage: P ? (look.elsewhere ? `For example, in ${P.ref}` : P.ref) : "",
			line: P && line ? P.pa.slice(line[0], line[1]).trim() : "",
			shown:
				look.note ||
				look.entry.one ||
				(look.sense >= 0
					? senses[look.sense].slice(0, 2).filter(Boolean).join(": ")
					: look.entry.sum) ||
				"",
			parts: source.views.parts(look),
			from: look.entry.from ? "The glosses, gathered" : "",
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
			else if (act === "page-dictionaries") host.dictionaries(onPage.toLowerCase());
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
			void openWord(related.dataset.pdWord!);
			return true;
		}
		const word = target.closest<HTMLElement>("[data-pd-at]");
		if (word) {
			if (word.classList.contains("is-current")) return true;
			const [p, i] = word.dataset.pdAt!.split(".").map(Number);
			void openPlace(current?.source ?? own, p, i, text(word));
			return true;
		}
		return false;
	}

	return {
		saidOnPage: readPageWord,
		findSaid,
		openSaid,
		find,
		settle,
		findByLemma: (word: string, definitions: { lemma?: string }[]) =>
			entries.findByLemma(word, words.settled(word, definitions) ?? []),
		findWritten,
		findMore,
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
			!!(
				entries.find(word) ??
				entries.findByLemma(word, words.settled(word, definitions) ?? []) ??
				words.match(word, definitions)
			),
		/**
		 * Which entry DPD's view links to. A form that DPD traces to several
		 * words opens there, and the first of them with a file is one tap away.
		 * `terms` are left for the encyclopedia's other pages, such as people.
		 */
		entryLink(
			word: string,
			definitions: { lemma?: string }[],
			lemmas: string[],
		): { word: string | null; terms: string[] } {
			if (words.match(word, definitions)) return { word: null, terms: [] };
			const row = lemmas.map((lemma) => words.row(baseForm(lemma))).find(Boolean);
			return row
				? { word: row[1], terms: [row[1]] }
				: { word: null, terms: lemmas.filter((lemma) => !words.filed(lemma)) };
		},
		openWord,
		nothing(word: string, where: string) {
			current = null;
			missing = { word, where };
			host.show(nothingFound(word, host.backLabel()));
		},
	};
}

export type Padadipa = ReturnType<typeof createPadadipa>;
export { ASK_REPORT };

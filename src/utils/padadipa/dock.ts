/**
 * Padadīpa's drawer standing in a page instead of over it, for the passage on
 * /padadipa. It draws the same views as the bottom drawer. A word that only
 * DPD and PED have goes to the bottom drawer itself.
 */
import { createPadadipa, type DrawerStep, type Padadipa } from "./drawer";
import { PALI_WORD_EVENT } from "./paliWordEvent";

export function createDock(body: HTMLElement) {
	const stack: DrawerStep[] = [];
	let step: DrawerStep | null = null;
	let taps = 0;

	const below = (word: string, dictionaries = false) =>
		document.dispatchEvent(
			new CustomEvent(PALI_WORD_EVENT, { detail: { word, dictionaries } }),
		);
	const definitionsOf = async (word: string) => {
		try {
			const { lookupSingleWord } = await import("../paliLookup");
			return (await lookupSingleWord(word.toLowerCase()))?.definitions;
		} catch {
			return undefined;
		}
	};

	const pd: Padadipa = createPadadipa({
		show(html) {
			body.innerHTML = html;
			body.scrollTop = 0;
		},
		body: () => body,
		enter(next, nested) {
			step?.leave?.();
			if (nested && step) stack.push(step);
			if (!nested) stack.length = 0;
			step = next;
		},
		back() {
			const last = stack.pop();
			if (!last) return;
			step = last;
			last.restore();
		},
		backLabel: () => stack.at(-1)?.label ?? null,
		lookup: (word) => void openWord(word, null, true),
		dictionaries: (word) => below(word, true),
		hasDictionaryWord: async (word) => !!(await definitionsOf(word))?.length,
		async encyclopedia(typed) {
			const client = await import("../encyclopediaPopoverLinkClient");
			return client.encyclopediaNamesStartingWith(typed);
		},
		openEncyclopedia: (href) => location.assign(href),
	});

	/** The same order as the bottom drawer: ours, the glosses, then DPD and PED. */
	async function openWord(word: string, el: Element | null, nested = false) {
		const tap = ++taps;
		let found = pd.find(word, el) ?? (await pd.findWritten(word, el));
		if (!found) {
			const definitions = await definitionsOf(word);
			if (tap !== taps) return;
			found =
				(definitions && pd.findByLemma(word, definitions)) ??
				(await pd.findMore(word, definitions, el));
		}
		if (tap !== taps) return;
		if (!found) return below(word);
		const look = await pd.settle(found, el);
		if (tap === taps) pd.open(look, nested);
	}

	return {
		open: (el: HTMLElement) => openWord((el.textContent ?? "").trim(), el),
		click: (target: Element) => pd.click(target),
		search: () => pd.openSearch(),
	};
}

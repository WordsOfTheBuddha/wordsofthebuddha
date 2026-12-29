/** Each drawer fragment owns its controls, even over an open encyclopedia page. */
export function initSenseFilters(root: ParentNode): void {
	for (const finder of root.querySelectorAll<HTMLElement>("[data-sense-finder][hidden]")) {
		const section = finder.closest(".entry-list");
		if (!section) continue;
		const buttons = finder.querySelectorAll<HTMLButtonElement>("[data-sense]");
		const rows = section.querySelectorAll<HTMLElement>("[data-senses]");
		const folds = section.querySelectorAll<HTMLDetailsElement>("details.collection");
		const destinations = new Map<HTMLAnchorElement, string>();
		for (const link of section.querySelectorAll<HTMLAnchorElement>('[data-senses*=":"] a')) {
			destinations.set(link, link.hash);
		}
		let openBefore: Set<HTMLDetailsElement> | undefined;
		for (const button of buttons) {
			button.addEventListener("click", () => {
				const sense = button.getAttribute("aria-pressed") === "true" ? "" : button.dataset.sense!;
				for (const chip of buttons) {
					chip.setAttribute("aria-pressed", String(chip.dataset.sense === sense));
				}
				let matches = 0;
				for (const row of rows) {
					const keys = row.dataset.senses!;
					if (keys.includes(":")) {
						const link = row.querySelector("a")!;
						const target = keys.split(" ").find((key) => key.startsWith(`${sense}:`));
						row.hidden = !!sense && !target;
						link.hash = target ? target.split(":")[1]! : destinations.get(link)!;
					} else {
						row.hidden = !!sense && keys !== sense;
					}
					if (!row.hidden) matches++;
				}
				if (sense) openBefore ??= new Set([...folds].filter((fold) => fold.open));
				for (const fold of folds) {
					const count = fold.querySelectorAll("[data-senses]:not([hidden])").length;
					fold.hidden = count === 0;
					fold.querySelector(".collection-count")!.textContent = String(count);
					if (openBefore) fold.open = sense ? matches <= 10 : openBefore.has(fold);
				}
				if (!sense) openBefore = undefined;
			});
		}
		finder.hidden = false;
	}
}

/** Filters a full list (/qualities, /person, /simile) that is already on the page. */

import { entryIndexHref } from "./entryIndexList";

function fold(value: string): string {
	return value
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

export function attachFullList(root: HTMLElement): void {
	const input = root.querySelector<HTMLInputElement>("[data-full-find]");
	const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-full-filter]")];
	const status = root.querySelector<HTMLElement>("[data-full-status]");
	const empty = root.querySelector<HTMLElement>("[data-full-empty]");
	const elsewhere = root.querySelector<HTMLAnchorElement>("[data-full-elsewhere]");
	const multiple = Boolean(root.querySelector('[data-full-filters="multiple"]'));
	const sections = [...root.querySelectorAll<HTMLElement>("[data-full-section]")].map(
		(section) => ({
			section,
			letter: root.querySelector<HTMLElement>(`[data-full-letter="${section.id}"]`),
			rows: [...section.querySelectorAll<HTMLElement>("[data-full-row]")].map((row) => ({
				row,
				tags: (row.dataset.tags ?? "").split("|").filter(Boolean),
				text: "",
			})),
		}),
	);
	const chosen = new Set<string>();

	function apply() {
		const query = fold(input?.value ?? "");
		let shown = 0;
		for (const { section, letter, rows } of sections) {
			let any = false;
			for (const item of rows) {
				// Read once, and only when a reader starts to filter.
				if (query) item.text ||= fold(item.row.textContent ?? "");
				const visible =
					(!query || item.text.includes(query)) &&
					(chosen.size === 0 || item.tags.some((tag) => chosen.has(tag)));
				item.row.hidden = !visible;
				if (visible) {
					any = true;
					shown++;
				}
			}
			section.hidden = !any;
			if (letter) letter.hidden = !any;
		}
		if (status) status.textContent = `${shown} ${shown === 1 ? "entry" : "entries"}`;
		if (empty) empty.hidden = shown > 0;
		if (elsewhere) {
			elsewhere.href = entryIndexHref({ kind: "word", q: input?.value.trim() ?? "" });
		}
	}

	input?.addEventListener("input", apply);
	for (const button of buttons) {
		button.addEventListener("click", () => {
			const value = button.dataset.fullFilter ?? "";
			const on = !chosen.has(value);
			if (!multiple || !value) chosen.clear();
			if (value && (on || !multiple)) chosen.add(value);
			else chosen.delete(value);
			for (const other of buttons) {
				const name = other.dataset.fullFilter ?? "";
				const pressed = name ? chosen.has(name) : chosen.size === 0;
				other.setAttribute("aria-pressed", pressed ? "true" : "false");
			}
			apply();
		});
	}

	root.addEventListener("click", (event) => {
		const link = (event.target as Element).closest<HTMLAnchorElement>("[data-full-letter]");
		const target = link && document.getElementById(link.dataset.fullLetter ?? "");
		if (!target) return;
		event.preventDefault();
		history.replaceState(history.state, "", `#${target.id}`);
		target.scrollIntoView({ behavior: "smooth" });
	});

	// The browser keeps what was typed when a reader comes back.
	if (input?.value) apply();
}

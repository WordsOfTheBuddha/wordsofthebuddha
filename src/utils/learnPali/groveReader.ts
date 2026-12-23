/** Reads a discourse inside the grove, open at the part where something happened. */
import type { PlaceEvent } from "../../data/learnPali/places";
import { button, closeButton, make } from "./groveMenus";
import type { Reading, ReadingParagraph } from "./reading";

type ReaderEvents = {
	back: () => void;
	close: () => void;
	suttaHref: (suttaId: string) => string;
};

const texts = new Map<string, Promise<Reading>>();

function load(id: string): Promise<Reading> {
	const known = texts.get(id);
	if (known) return known;
	const text = fetch(`/learn/text/${id}.json`).then((response) => {
		if (!response.ok) throw new Error(`${id}: ${response.status}`);
		return response.json() as Promise<Reading>;
	});
	text.catch(() => texts.delete(id));
	texts.set(id, text);
	return text;
}

/** Kept from one discourse to the next. */
let withPali = false;

function paragraph({ heading, pali, english }: ReadingParagraph): HTMLElement {
	const inPali = make("p", "lp-reader-pali", pali);
	inPali.lang = "pi";
	const said = make(heading ? "h3" : "p", "lp-reader-text");
	const note = make("p", "lp-reader-note");
	note.setAttribute("role", "status");
	let open: HTMLButtonElement | null = null;
	for (const run of english) {
		if (typeof run === "string") {
			said.append(run);
			continue;
		}
		const [term, meaning] = run;
		const word = button(term, "lp-reader-word", () => {
			open?.setAttribute("aria-expanded", "false");
			open = open === word ? null : word;
			open?.setAttribute("aria-expanded", "true");
			note.replaceChildren(...(open ? [make("b", "", `${term}:`), ` ${meaning}`] : []));
		});
		word.setAttribute("aria-expanded", "false");
		said.append(word);
	}
	return make("div", "", said, note, ...(pali ? [inPali] : []));
}

export function readerPanel(event: PlaceEvent, events: ReaderEvents): HTMLElement {
	const panel = make("section", "lp-story lp-reader");
	panel.setAttribute("aria-label", `${event.label}, to read`);
	panel.addEventListener("keydown", ({ key }) => {
		if (key === "Escape") events.close();
	});
	const title = make("h2", "", event.label);
	title.tabIndex = -1;
	const about = make("p", "lp-story-when");
	const body = make("div", "lp-story-body", title, about);

	const showPali = () => {
		panel.classList.toggle("has-pali", withPali);
		paliSwitch.setAttribute("aria-pressed", String(withPali));
	};
	const paliSwitch = button("Pāli", "lp-btn lp-btn-small", () => {
		withPali = !withPali;
		showPali();
	});
	showPali();

	const page = make("a", "lp-link", "Open the full page ↗");
	page.href = events.suttaHref(event.suttaId);
	page.target = "_blank";
	page.rel = "noopener noreferrer";

	const fill = (reading: Reading) => {
		title.textContent = reading.title;
		about.textContent = [event.label, reading.paliTitle].filter(Boolean).join(" · ");
		const all = reading.paragraphs;
		const [from, to] = event.part ?? [1, all.length];
		const text = make("div", "lp-reader-paragraphs", ...all.slice(from - 1, to).map(paragraph));
		const before = button("Show what comes before", "lp-btn lp-btn-small", () => {
			const height = body.scrollHeight;
			text.prepend(...all.slice(0, from - 1).map(paragraph));
			before.remove();
			body.scrollTop += body.scrollHeight - height;
			title.focus({ preventScroll: true });
		});
		const after = button("Read on", "lp-btn lp-btn-small", () => {
			const next = all.slice(to).map(paragraph);
			text.append(...next);
			after.remove();
			next[0].tabIndex = -1;
			next[0].focus({ preventScroll: true });
		});
		body.append(...(from > 1 ? [before] : []), text, ...(to < all.length ? [after] : []));
	};
	const open = () => {
		const waiting = make("p", "lp-story-when", "Opening the discourse…");
		waiting.setAttribute("role", "status");
		body.append(waiting);
		load(event.suttaId).then(
			(reading) => {
				waiting.remove();
				fill(reading);
			},
			() => {
				const again = button("Try again", "lp-btn lp-btn-small", () => {
					waiting.remove();
					again.remove();
					open();
				});
				waiting.textContent = "The discourse did not open here. You can try again, or open its full page.";
				body.append(again);
			},
		);
	};
	open();

	panel.append(
		make(
			"header",
			"",
			button("← Back", "lp-btn lp-btn-small", events.back),
			make("div", "lp-field-row", paliSwitch, closeButton(events.close)),
		),
		body,
		make("footer", "", page),
	);
	return panel;
}

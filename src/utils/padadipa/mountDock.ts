/**
 * Wires up the passages on /padadipa and the drawer under them. The page comes
 * with the first word already drawn, so the drawer's code can wait for a tap.
 */
import type { createDock } from "./dock";

const words = ".pali-word";

export function mountDock(stage: HTMLElement) {
	const body = stage.querySelector<HTMLElement>(".popover-body")!;
	let loading: Promise<ReturnType<typeof createDock>> | null = null;
	const dock = () => (loading ??= import("./dock").then((mod) => mod.createDock(body)));

	const open = async (word: HTMLElement) => {
		for (const other of stage.querySelectorAll(`${words}.is-open`))
			other.classList.remove("is-open");
		word.classList.add("is-open");
		await (await dock()).open(word);
	};
	const focus = () =>
		stage.querySelector<HTMLElement>(".place:not([hidden]) .pali-word.is-focus")!;
	/** The first view came with the page; make it live before it's used. */
	let ready: Promise<void> | null = null;
	const wake = () => (ready ??= open(focus()));

	const tabs = [...stage.querySelectorAll<HTMLButtonElement>("[data-place]")];
	const places = [...stage.querySelectorAll<HTMLElement>(".place")];
	for (const tab of tabs) {
		tab.addEventListener("click", () => {
			for (const other of tabs) other.setAttribute("aria-pressed", String(other === tab));
			for (const place of places) place.hidden = place.id !== tab.dataset.place;
			ready = open(focus());
		});
	}
	stage.addEventListener("click", (e) => {
		const target = e.target as Element;
		const word = target.closest<HTMLElement>(`.read ${words}`);
		if (word) {
			// The bottom drawer would answer it too.
			e.stopPropagation();
			ready = open(word);
			return;
		}
		if (!body.contains(target)) return;
		if (!target.closest("button, [data-pd-at]")) return;
		e.stopPropagation();
		if (ready) {
			void dock().then((d) => d.click(target));
			return;
		}
		// Drawn again when it wakes, so find the same control in the new one.
		const at = [...body.querySelectorAll("button, [data-pd-at]")].indexOf(
			target.closest("button, [data-pd-at]")!,
		);
		void wake().then(async () => {
			const same = body.querySelectorAll("button, [data-pd-at]")[at];
			if (same) (await dock()).click(same);
		});
	});
	stage.querySelector(".seek-btn")?.addEventListener("click", async () => {
		await wake();
		(await dock()).search();
	});
	stage.addEventListener("keydown", (e) => {
		if (e.key !== "Enter" && e.key !== " ") return;
		const target = (e.target as Element).closest<HTMLElement>(`.read ${words}, [data-pd-at]`);
		if (!target) return;
		e.preventDefault();
		target.click();
	});
}

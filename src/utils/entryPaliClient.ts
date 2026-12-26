/** The site-wide Pāli setting decides how the passages open. */
export function initPaliButtons(): void {
	for (const button of document.querySelectorAll<HTMLButtonElement>("[data-entry-pali]")) {
		const section = button.closest(".entry-passages");
		const show = (on: boolean) => {
			section?.classList.toggle("entry-passages--pali-off", !on);
			button.setAttribute("aria-pressed", String(on));
			button.textContent = on ? "Hide Pāli" : "Show Pāli";
		};
		show(localStorage.getItem("paliMode") === "true");
		button.addEventListener("click", () =>
			show(button.getAttribute("aria-pressed") !== "true"),
		);
	}
}

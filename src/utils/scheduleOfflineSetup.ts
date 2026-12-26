/** Keep passive first visits from downloading the offline shell. */
export function scheduleOfflineSetup(start: () => void, page: Window = window) {
	const afterLoad = () => {
		if (page.document.readyState === "complete") start();
		else page.addEventListener("load", start, { once: true });
	};
	if (
		page.navigator.serviceWorker.controller ||
		/^\/offline\/?$/.test(page.location.pathname) ||
		page.matchMedia("(display-mode: standalone)").matches ||
		page.navigator.userActivation?.hasBeenActive
	) {
		afterLoad();
		return;
	}

	// Listen before load so a reader scrolling while images load isn't missed.
	const events = ["scroll", "pointerdown", "keydown", "click"];
	const engage = () => {
		for (const type of events) page.removeEventListener(type, engage);
		afterLoad();
	};
	for (const type of events) {
		page.addEventListener(type, engage, { passive: true });
	}
}

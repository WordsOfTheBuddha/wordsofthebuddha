/**
 * Put a scrolling element back where the reader left it. The drawer changes
 * height between views, and while it's still taller the list can't scroll as
 * far, so try again as it settles. Any scrolling by the reader ends that.
 */
export function restoreScroll(el: HTMLElement, top: number): void {
	el.scrollTop = top;
	if (Math.abs(el.scrollTop - top) < 1) return;
	const ends = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
	const resized = new ResizeObserver(() => {
		el.scrollTop = top;
		if (Math.abs(el.scrollTop - top) < 1) stop();
	});
	const stop = () => {
		resized.disconnect();
		clearTimeout(late);
		for (const name of ends) removeEventListener(name, stop, true);
	};
	const late = setTimeout(stop, 800);
	for (const name of ends) addEventListener(name, stop, true);
	resized.observe(el);
}

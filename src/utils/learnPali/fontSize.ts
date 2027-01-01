/** Text-size steps from 100% (smallest/default) to 120% in 10% increments. */
export const FONT_SIZE_SCALES = [1, 1.1, 1.2] as const;
export const DEFAULT_FONT_SIZE_STEP = 0;
export const MAX_FONT_SIZE_STEP = FONT_SIZE_SCALES.length - 1;

export function clampFontSizeStep(value: unknown): number {
	if (typeof value !== "number" || !Number.isFinite(value)) {
		return DEFAULT_FONT_SIZE_STEP;
	}
	return Math.min(
		MAX_FONT_SIZE_STEP,
		Math.max(DEFAULT_FONT_SIZE_STEP, Math.round(value)),
	);
}

export function fontSizeScale(step: unknown): number {
	return FONT_SIZE_SCALES[clampFontSizeStep(step)];
}

export function fontSizePercent(step: unknown): number {
	return Math.round(fontSizeScale(step) * 100);
}

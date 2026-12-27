/**
 * Bright and dark qualities, in the site's own words and colours. This file
 * holds no data, so the browser can use it; `qualitySideOf` in ContentTagUtils
 * says which side a quality is on.
 */

export const QUALITY_SIDES = ["bright", "dark"] as const;
export type QualitySide = (typeof QUALITY_SIDES)[number];

export const QUALITY_SIDE: Record<QualitySide, { emoji: string; tooltip: string }> = {
	bright: {
		emoji: "☀️",
		tooltip:
			"When a bright quality is cultivated, it brings benefit, clarity of vision, and leads to growth in wisdom.",
	},
	dark: {
		emoji: "☁️",
		tooltip:
			"When a dark quality is maintained or not abandoned, it brings harm, obscured vision, and the decline of wisdom.",
	},
};

/** The word and sign beside a title. Neutral qualities and topics have none. */
export function renderSideMark(side: QualitySide, words: string = side): string {
	const { emoji, tooltip } = QUALITY_SIDE[side];
	return `<span class="side-mark side-mark--${side}" title="${tooltip}"><span aria-hidden="true">${emoji}</span> ${words}</span>`;
}

/** The sign alone, for a link inside a sentence; the word is there to be heard. */
export function renderSideSign(side: QualitySide): string {
	return `<span aria-hidden="true">${QUALITY_SIDE[side].emoji}</span><span class="sr-only">${side}:</span> `;
}

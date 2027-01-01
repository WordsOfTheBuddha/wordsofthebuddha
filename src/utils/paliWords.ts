/**
 * Pāli with every word tappable. A word in a `.pali-word` opens the dictionary
 * drawer (BottomDrawer.astro), which also reads what the page says of the word
 * there (padadipa/pageWord.ts).
 */
const RUNS = /([\p{L}\p{M}]+)/u;

const escapeHtml = (text: string) =>
	text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The words of a stretch of Pāli, in order, as they are wrapped. */
export const paliWordsOf = (text: string): string[] =>
	text.split(RUNS).filter((_, i) => i % 2 === 1);

/** HTML for a stretch of Pāli. `attributes` can say more of the nth word. */
export function paliWordsHtml(
	text: string,
	attributes: (nth: number) => Record<string, string> | null = () => null,
): string {
	return text
		.split(RUNS)
		.map((part, i) => {
			if (i % 2 === 0) return escapeHtml(part);
			const said = Object.entries(attributes((i - 1) / 2) ?? {})
				.map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
				.join("");
			return `<span class="pali-word"${said}>${part}</span>`;
		})
		.join("");
}

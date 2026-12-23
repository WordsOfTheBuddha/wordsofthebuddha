import type { GroveMilestoneId, GroveSpecies } from "../../data/learnPali/grove";

/**
 * Illustrated 2.5D grove for the home Path view.
 *
 * The scene is layered SVG (sky, hills, clearing, theme glades, pond and
 * milestone-unlocked props) with real HTML plant buttons positioned over it.
 * Growth is strictly a reflection of existing seed stages and milestones —
 * nothing wilts, nothing is lost, and no new scoring rules live here.
 */

export type GrovePlantPosition = {
	/** Desktop position as a percentage of the stage. */
	x: number;
	y: number;
	/** Narrow-screen position as a percentage of the stage. */
	mx: number;
	my: number;
	zone: "core" | "sati" | "metta" | "appamada";
};

/** Short labels keep the grove legible; full titles remain in seed cards and aria labels. */
export const GROVE_SEED_LABELS: Record<string, string> = {
	"dukkha-in-brief": "First truth",
	"craving-arising": "Craving",
	"cessation-truth": "Ending",
	"eightfold-path": "The path",
	"aggregates-not-self": "Not-self",
	"three-characteristics": "Three marks",
	anapanassati: "Breathing",
	upasamanussati: "Peace",
	"metta-verse": "Loving-kindness",
	"metta-mother": "A mother’s love",
	"appamada-deathless": "Diligence",
	"appamada-nibbana": "Steadfast",
};

export const GROVE_POSITIONS: Record<string, GrovePlantPosition> = {
	// Main clearing — the six core Field 1 seeds.
	"dukkha-in-brief": { x: 13, y: 36, mx: 18, my: 19, zone: "core" },
	"craving-arising": { x: 31, y: 32, mx: 50, my: 19, zone: "core" },
	"cessation-truth": { x: 49, y: 36, mx: 82, my: 19, zone: "core" },
	"eightfold-path": { x: 13, y: 65, mx: 18, my: 40, zone: "core" },
	"aggregates-not-self": { x: 31, y: 61, mx: 50, my: 40, zone: "core" },
	"three-characteristics": { x: 49, y: 65, mx: 82, my: 40, zone: "core" },
	// Theme glades — optional seeds share the same grove and schedule.
	anapanassati: { x: 70, y: 28, mx: 18, my: 61, zone: "sati" },
	upasamanussati: { x: 88, y: 28, mx: 50, my: 61, zone: "sati" },
	"metta-verse": { x: 70, y: 53, mx: 82, my: 61, zone: "metta" },
	"metta-mother": { x: 88, y: 53, mx: 18, my: 82, zone: "metta" },
	"appamada-deathless": { x: 70, y: 80, mx: 50, my: 82, zone: "appamada" },
	"appamada-nibbana": { x: 88, y: 80, mx: 82, my: 82, zone: "appamada" },
};

/* ---------- Phase 2: Species-specific 7-stage botanical SVGs ---------- */

function soilBase(muted = false): string {
	return `<ellipse cx="40" cy="64" rx="22" ry="7.5" class="lp-gp-soil${muted ? " is-resting" : ""}"/>`;
}

function restingSeed(): string {
	return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
		${soilBase(true)}
		<ellipse cx="40" cy="57" rx="8.5" ry="6" class="lp-gp-seed-resting"/>
		<path d="M40 52 C39 56 41 60 40 62" class="lp-gp-seed-seam"/>
	</svg>`;
}

function bodhiStage(s: number): string {
	if (s === 0) {
		return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
			${soilBase()}
			<path d="M40 49 C35 53 33 59 40 63 C47 59 45 53 40 49 Z" class="lp-gp-seed"/>
			<path d="M40 51 V61" class="lp-gp-seed-seam"/>
		</svg>`;
	}
	if (s === 1) {
		return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
			${soilBase()}
			<path d="M40 62 V44" class="lp-gp-stem" stroke-width="2.6"/>
			<path d="M40 46 C33 40 27 42 29 48 C32 51 37 49 40 46 Z" class="lp-gp-leaf"/>
			<path d="M40 44 C47 38 53 40 51 46 C48 49 43 47 40 44 Z" class="lp-gp-leaf-light"/>
		</svg>`;
	}
	if (s === 2) {
		return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
			${soilBase()}
			<path d="M40 63 C39 52 40 42 40 32" class="lp-gp-trunk" stroke-width="3.2"/>
			<path d="M40 32 C31 24 23 30 28 38 C32 42 38 38 40 32 Z" class="lp-gp-leaf"/>
			<path d="M40 32 C49 24 57 30 52 38 C48 42 42 38 40 32 Z" class="lp-gp-leaf-light"/>
			<path d="M40 24 C34 29 36 35 40 37 C44 35 46 29 40 24 Z" class="lp-gp-leaf"/>
		</svg>`;
	}
	const canopyR = s >= 6 ? 21 : s >= 5 ? 19 : s >= 4 ? 17 : 14;
	const crown = `<g class="lp-gp-crown">
		<circle cx="40" cy="${34 - (s - 3) * 1.5}" r="${canopyR}" class="lp-gp-canopy"/>
		<circle cx="${40 - canopyR * 0.65}" cy="${38 - (s - 3)}" r="${canopyR * 0.68}" class="lp-gp-canopy"/>
		<circle cx="${40 + canopyR * 0.65}" cy="${38 - (s - 3)}" r="${canopyR * 0.68}" class="lp-gp-canopy"/>
		<circle cx="35" cy="${26 - (s - 3)}" r="${canopyR * 0.56}" class="lp-gp-canopy-light"/>
		<circle cx="46" cy="${29 - (s - 3)}" r="${canopyR * 0.45}" class="lp-gp-canopy-light"/>
	</g>`;
	const details =
		s === 3
			? `<circle cx="31" cy="31" r="2.6" class="lp-gp-bud"/><circle cx="48" cy="29" r="2.6" class="lp-gp-bud"/>`
			: s === 4
				? `<circle cx="29" cy="33" r="3.2" class="lp-gp-blossom"/><circle cx="47" cy="26" r="3.2" class="lp-gp-blossom"/><circle cx="42" cy="40" r="2.8" class="lp-gp-blossom"/>`
				: s === 5
					? `<circle cx="30" cy="36" r="3.4" class="lp-gp-fruit"/><circle cx="49" cy="33" r="3.2" class="lp-gp-fruit"/><circle cx="40" cy="25" r="3" class="lp-gp-fruit"/>`
					: `<circle cx="40" cy="30" r="27" class="lp-gp-evergreen-halo"/>`;
	return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
		${s >= 6 ? details : ""}
		${soilBase()}
		<path d="M36 64 C37 52 38 44 39 36 H41 C42 44 43 52 44 64 Z" class="lp-gp-trunk-fill"/>
		${crown}
		${s < 6 ? details : ""}
	</svg>`;
}

function salaStage(s: number): string {
	if (s <= 1) return bodhiStage(s);
	const h = s >= 6 ? 21 : 28 + (6 - s) * 2.5;
	const blossoms =
		s >= 4
			? `<circle cx="31" cy="${h + 11}" r="2.8" class="lp-gp-blossom"/>
				<circle cx="49" cy="${h + 9}" r="2.8" class="lp-gp-blossom"/>
				<circle cx="40" cy="${h + 4}" r="2.6" class="lp-gp-blossom"/>`
			: "";
	const halo =
		s >= 6 ? `<circle cx="40" cy="31" r="26" class="lp-gp-evergreen-halo"/>` : "";
	return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
		${halo}
		${soilBase()}
		<path d="M37 64 L39 32 H41 L43 64 Z" class="lp-gp-trunk-fill"/>
		<ellipse cx="40" cy="${h + 16}" rx="${s >= 5 ? 21 : 16}" ry="${s >= 5 ? 11 : 9}" class="lp-gp-canopy"/>
		<ellipse cx="40" cy="${h + 9}" rx="${s >= 5 ? 17 : 13}" ry="${s >= 5 ? 9.5 : 8}" class="lp-gp-canopy-light"/>
		<ellipse cx="40" cy="${h + 3}" rx="${s >= 5 ? 12 : 9}" ry="${s >= 5 ? 7 : 6}" class="lp-gp-canopy"/>
		${blossoms}
	</svg>`;
}

function bambooStage(s: number): string {
	if (s === 0) return bodhiStage(0);
	const stalks =
		s === 1
			? [[40, 44, 0]]
			: s === 2
				? [
						[36, 34, -2],
						[44, 38, 2],
					]
				: [
						[31, 24, -4],
						[40, 18, 0],
						[49, 26, 4],
					];
	const stalkSvg = stalks
		.map(
			([x, top, tilt]) =>
				`<g transform="rotate(${tilt} ${x} 63)">
					<line x1="${x}" y1="63" x2="${x}" y2="${top}" class="lp-gp-bamboo" stroke-width="${s >= 4 ? 3.8 : 3}"/>
					<line x1="${x - 2.6}" y1="${top + 12}" x2="${x + 2.6}" y2="${top + 12}" class="lp-gp-bamboo-node"/>
					${top < 40 ? `<line x1="${x - 2.6}" y1="${top + 24}" x2="${x + 2.6}" y2="${top + 24}" class="lp-gp-bamboo-node"/>` : ""}
					<path d="M${x} ${top + 4} C${x - 10} ${top - 2} ${x - 12} ${top + 4} ${x - 4} ${top + 8} Z" class="lp-gp-leaf-light"/>
					<path d="M${x} ${top + 8} C${x + 10} ${top + 2} ${x + 12} ${top + 8} ${x + 4} ${top + 12} Z" class="lp-gp-leaf"/>
				</g>`,
		)
		.join("");
	const halo =
		s >= 6 ? `<circle cx="40" cy="36" r="26" class="lp-gp-evergreen-halo"/>` : "";
	return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
		${halo}
		${soilBase()}
		${stalkSvg}
	</svg>`;
}

function lotusStage(s: number): string {
	if (s === 0) return bodhiStage(0);
	const pad = `<ellipse cx="40" cy="60" rx="${s >= 3 ? 21 : 14}" ry="6.5" class="lp-gp-leaf"/>`;
	if (s === 1) {
		return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
			${soilBase()}
			${pad}
			<path d="M40 58 V46" class="lp-gp-stem" stroke-width="2.4"/>
			<ellipse cx="40" cy="43" rx="4" ry="7" class="lp-gp-leaf-light"/>
		</svg>`;
	}
	const open = s >= 4;
	const bloom = open
		? `<g transform="translate(40 37)">
			<ellipse cx="-11" cy="2" rx="8" ry="4" transform="rotate(-24 -11 2)" class="lp-gp-lotus-petal"/>
			<ellipse cx="11" cy="2" rx="8" ry="4" transform="rotate(24 11 2)" class="lp-gp-lotus-petal"/>
			<ellipse cx="-6" cy="-3" rx="6" ry="9" transform="rotate(-20 -6 -3)" class="lp-gp-lotus-petal-light"/>
			<ellipse cx="6" cy="-3" rx="6" ry="9" transform="rotate(20 6 -3)" class="lp-gp-lotus-petal-light"/>
			<ellipse cx="0" cy="-5" rx="5.5" ry="10.5" class="lp-gp-lotus-petal"/>
			<circle cx="0" cy="0" r="3.8" class="lp-gp-bud"/>
		</g>`
		: `<g transform="translate(40 40)">
			<path d="M0 -13 C-8 -4 -8 7 0 11 C8 7 8 -4 0 -13 Z" class="lp-gp-lotus-petal"/>
			<path d="M0 -10 C-4 -3 -4 6 0 9 C4 6 4 -3 0 -10 Z" class="lp-gp-lotus-petal-light"/>
		</g>`;
	const halo =
		s >= 6 ? `<circle cx="40" cy="36" r="25" class="lp-gp-evergreen-halo"/>` : "";
	return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
		${halo}
		${soilBase()}
		${pad}
		<path d="M40 58 V41" class="lp-gp-stem" stroke-width="2.6"/>
		${bloom}
	</svg>`;
}

function evergreenStage(s: number): string {
	if (s <= 1) return bodhiStage(s);
	const tiers = s >= 5 ? 3 : s >= 3 ? 2 : 1;
	const halo =
		s >= 6 ? `<circle cx="40" cy="34" r="26" class="lp-gp-evergreen-halo"/>` : "";
	const tierSvg = [
		`<polygon points="40,14 23,36 57,36" class="lp-gp-pine-light"/>`,
		`<polygon points="40,24 19,49 61,49" class="lp-gp-pine"/>`,
		`<polygon points="40,36 16,60 64,60" class="lp-gp-pine-dark"/>`,
	]
		.slice(3 - tiers)
		.join("");
	return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
		${halo}
		${soilBase()}
		<rect x="37" y="54" width="6" height="10" rx="2" class="lp-gp-trunk-fill"/>
		${tierSvg}
	</svg>`;
}

/** Species-specific plant SVG for the interactive grove stage. */
export function grovePlantSvg(
	species: GroveSpecies,
	stage: number,
	planted: boolean,
): string {
	if (!planted) return restingSeed();
	const s = Math.max(0, Math.min(6, Math.floor(stage)));
	switch (species) {
		case "sala":
			return salaStage(s);
		case "bamboo":
			return bambooStage(s);
		case "lotus":
			return lotusStage(s);
		case "evergreen":
			return evergreenStage(s);
		case "bodhi":
		default:
			return bodhiStage(s);
	}
}

/* ---------- Phases 1 & 3: Progress-honest clearing & environmental props ---------- */

type GroveSceneOptions = {
	plantedCount: number;
	grownCount: number;
	drops: number;
	unlocked: Set<GroveMilestoneId>;
};

function groveTree(x: number, y: number, scale: number, warm = false): string {
	const canopy = warm
		? `<circle cx="0" cy="-46" r="28" class="lp-grove-canopy-warm"/>
			<circle cx="-23" cy="-31" r="21" class="lp-grove-canopy-warm"/>
			<circle cx="23" cy="-32" r="22" class="lp-grove-canopy-warm"/>`
		: `<circle cx="0" cy="-48" r="30" class="lp-grove-canopy"/>
			<circle cx="-25" cy="-32" r="23" class="lp-grove-canopy"/>
			<circle cx="25" cy="-33" r="24" class="lp-grove-canopy"/>
			<circle cx="-8" cy="-64" r="18" class="lp-grove-canopy-light"/>
			<circle cx="18" cy="-57" r="16" class="lp-grove-canopy-light"/>`;
	return `<g transform="translate(${x} ${y}) scale(${scale})" class="lp-grove-tree">
		<path d="M-5 0 C-4 -22 -6 -36 -3 -52 L4 -52 C6 -34 4 -18 5 0 Z" class="lp-grove-trunk"/>
		${canopy}
	</g>`;
}

function groveFlower(x: number, y: number, tone: "gold" | "rust" | "water"): string {
	const petal = `lp-grove-petal-${tone}`;
	return `<g transform="translate(${x} ${y})" class="lp-grove-flower">
		<path d="M0 9 C1 4 2 1 0 -4" class="lp-grove-stem"/>
		<circle cx="0" cy="-5" r="4" class="${petal}"/>
		<circle cx="-4" cy="-2" r="3.2" class="${petal}"/>
		<circle cx="4" cy="-2" r="3.2" class="${petal}"/>
		<circle cx="0" cy="-1" r="2.4" class="lp-grove-petal-center"/>
	</g>`;
}

function steppingStones(): string {
	const stones: Array<[number, number, number, number]> = [
		[192, 412, 12, 5.5],
		[224, 396, 13, 5.5],
		[256, 382, 11, 5],
		[290, 368, 12, 5.2],
		[326, 362, 11, 4.8],
		[356, 376, 11, 5],
	];
	return `<g class="lp-grove-stones" aria-hidden="true">
		${stones
			.map(
				([cx, cy, rx, ry]) =>
					`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" class="lp-grove-stone"/>`,
			)
			.join("")}
	</g>`;
}

function footbridge(): string {
	return `<g transform="translate(684 300) rotate(-18)" class="lp-grove-bridge" aria-hidden="true">
		<path d="M-28 8 Q0 -12 28 8 L28 16 Q0 -4 -28 16 Z" class="lp-grove-wood"/>
		<path d="M-24 2 Q0 -18 24 2" class="lp-grove-wood-rail"/>
		<line x1="-18" y1="-2" x2="-18" y2="8" class="lp-grove-wood-post"/>
		<line x1="0" y1="-8" x2="0" y2="2" class="lp-grove-wood-post"/>
		<line x1="18" y1="-2" x2="18" y2="8" class="lp-grove-wood-post"/>
	</g>`;
}

function meditationBench(): string {
	return `<g transform="translate(308 394)" class="lp-grove-bench" aria-hidden="true">
		<rect x="-24" y="-8" width="48" height="7" rx="2.5" class="lp-grove-wood"/>
		<rect x="-18" y="-1" width="5" height="9" rx="1.5" class="lp-grove-wood-dark"/>
		<rect x="13" y="-1" width="5" height="9" rx="1.5" class="lp-grove-wood-dark"/>
	</g>`;
}

function gardenLantern(x: number, y: number): string {
	return `<g transform="translate(${x} ${y})" class="lp-grove-lantern" aria-hidden="true">
		<circle cx="0" cy="-10" r="14" class="lp-grove-lantern-glow"/>
		<rect x="-4" y="-2" width="8" height="4" rx="1" class="lp-grove-stone"/>
		<rect x="-2.2" y="-9" width="4.4" height="7" class="lp-grove-stone"/>
		<rect x="-3.8" y="-14" width="7.6" height="5.5" rx="1" class="lp-grove-lantern-core"/>
		<path d="M-7 -14 L0 -20 L7 -14 Z" class="lp-grove-stone"/>
	</g>`;
}

function lotusPads(): string {
	return `<g class="lp-grove-lotus-pads" aria-hidden="true">
		<ellipse cx="404" cy="402" rx="11" ry="4" class="lp-gp-leaf"/>
		<ellipse cx="452" cy="409" rx="9" ry="3.5" class="lp-gp-leaf"/>
		<circle cx="406" cy="399" r="3.4" class="lp-gp-lotus-petal"/>
		<circle cx="454" cy="406" r="2.8" class="lp-gp-lotus-petal-light"/>
	</g>`;
}

/** Background layers for the grove; starts sparse and evolves with milestones. */
export function groveSceneSvg({
	plantedCount,
	grownCount,
	drops,
	unlocked,
}: GroveSceneOptions): string {
	const lush = Math.max(0, Math.min(1, plantedCount / 6));
	const flowerSpots: Array<[number, number, "gold" | "rust" | "water"]> = [
		[120, 132, "gold"],
		[256, 102, "water"],
		[356, 124, "gold"],
		[500, 118, "rust"],
		[94, 318, "water"],
		[176, 396, "gold"],
		[300, 392, "rust"],
		[410, 356, "gold"],
		[544, 356, "water"],
		[612, 178, "gold"],
		[736, 208, "rust"],
		[586, 302, "water"],
	];
	const flowers = unlocked.has("wildflowers")
		? flowerSpots
				.slice(0, Math.min(flowerSpots.length, Math.max(3, grownCount * 3)))
				.map(([x, y, tone]) => groveFlower(x, y, tone))
				.join("")
		: "";

	const pondScale = (0.78 + Math.min(0.32, drops / 500)).toFixed(2);
	const rippleCount = Math.min(3, Math.floor(drops / 40));
	const ripples = Array.from(
		{ length: rippleCount },
		(_, index) =>
			`<ellipse cx="0" cy="${index * 2}" rx="${24 + index * 13}" ry="${7.5 + index * 3}" class="lp-grove-ripple lp-grove-ripple-${index + 1}"/>`,
	).join("");

	// Phase 1: Keep the clearing honest — only your own planted seeds appear
	// at first; background canopy trees arrive once Grove 1 is complete.
	const saplings = "";
	const fullCanopy = unlocked.has("canopy-trees")
		? groveTree(698, 110, 0.62, true) +
			groveTree(132, 176, 0.68) +
			groveTree(758, 224, 0.78)
		: "";
	const understory = unlocked.has("understory")
		? `<g class="lp-grove-understory" opacity="0.72">
				<ellipse cx="170" cy="238" rx="48" ry="16" class="lp-grove-bush"/>
				<ellipse cx="520" cy="256" rx="54" ry="17" class="lp-grove-bush"/>
				<ellipse cx="288" cy="196" rx="38" ry="13" class="lp-grove-bush"/>
			</g>`
		: "";

	return `<svg class="lp-grove-scene" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
		<defs>
			<linearGradient id="lp-grove-sky" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0%" class="lp-grove-sky-top"/>
				<stop offset="100%" class="lp-grove-sky-bottom"/>
			</linearGradient>
			<radialGradient id="lp-grove-meadow-shade" cx="50%" cy="46%" r="62%">
				<stop offset="0%" class="lp-grove-meadow-light"/>
				<stop offset="100%" class="lp-grove-meadow-deep"/>
			</radialGradient>
			<radialGradient id="lp-grove-glow" cx="50%" cy="50%" r="50%">
				<stop offset="0%" class="lp-grove-glow-inner"/>
				<stop offset="100%" class="lp-grove-glow-outer"/>
			</radialGradient>
		</defs>

		<rect width="800" height="450" fill="url(#lp-grove-sky)"/>
		<circle cx="446" cy="58" r="114" fill="url(#lp-grove-glow)" class="lp-grove-sun-glow"/>
		<circle cx="446" cy="58" r="30" class="lp-grove-sun"/>
		<g class="lp-grove-cloud lp-grove-cloud-1">
			<ellipse cx="198" cy="78" rx="58" ry="16" class="lp-grove-cloud-shape"/>
			<ellipse cx="236" cy="68" rx="38" ry="16" class="lp-grove-cloud-shape"/>
		</g>
		<g class="lp-grove-cloud lp-grove-cloud-2">
			<ellipse cx="540" cy="56" rx="50" ry="13" class="lp-grove-cloud-shape"/>
			<ellipse cx="566" cy="48" rx="30" ry="12" class="lp-grove-cloud-shape"/>
		</g>

		<path d="M0 82L135 41L208 71L302 39L417 84L532 62L595 74L707 27L800 65V450H0Z" class="lp-grove-hill-far"/>
		<path d="M0 45Q130 95 271 76T460 95Q665 53 800 87V450H0Z" class="lp-grove-hill-mid"/>
		<path d="M0 134Q175 72 421 103Q629 64 800 111V450H0Z" class="lp-grove-ground"/>

		<!-- Theme glades along the right edge -->
		<g class="lp-grove-glades" opacity="${(0.32 + lush * 0.44).toFixed(2)}">
			<ellipse cx="632" cy="146" rx="143" ry="44" class="lp-grove-glade"/>
			<ellipse cx="632" cy="255" rx="143" ry="44" class="lp-grove-glade"/>
			<ellipse cx="632" cy="377" rx="143" ry="44" class="lp-grove-glade"/>
		</g>

		<path d="M40 334 C128 252 226 232 338 262 C452 292 542 338 700 428 C572 446 352 456 204 428 C112 410 62 374 40 334 Z" fill="url(#lp-grove-meadow-shade)" class="lp-grove-meadow"/>
		<path d="M-30 256 Q185 182 410 247 T644 468" class="lp-grove-path"/>
		<path d="M172 416 C220 388 250 360 298 332" class="lp-grove-path lp-grove-path-thin"/>

		<path d="M800 246 C744 266 712 302 684 336" class="lp-grove-stream"/>
		<g transform="translate(428 404) scale(${pondScale})" class="lp-grove-pond">
			<ellipse cx="0" cy="5" rx="82" ry="28" class="lp-grove-pond-bank"/>
			<ellipse cx="0" cy="0" rx="75" ry="24" class="lp-grove-water"/>
			<ellipse cx="-16" cy="-5" rx="42" ry="10" class="lp-grove-water-shine"/>
			${ripples}
		</g>

		${unlocked.has("stepping-stones") ? steppingStones() : ""}
		${unlocked.has("footbridge") ? footbridge() : ""}
		${unlocked.has("lotus-pads") ? lotusPads() : ""}
		${unlocked.has("bench") ? meditationBench() : ""}
		${unlocked.has("lanterns") ? gardenLantern(356, 404) + gardenLantern(514, 386) : ""}
		${saplings}
		${fullCanopy}
		${understory}
		${flowers}
	</svg>`;
}

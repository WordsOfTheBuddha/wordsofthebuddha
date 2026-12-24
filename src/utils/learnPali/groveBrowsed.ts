/** The plants around the grove that elephants ate from. It is kept on this device only, and they grow back. */
import { savedAs } from "../../data/learnPali/places";
import { DAY_MS } from "./memory";

type Spot = { x: number; y: number };
/** For each plant, how often it was bitten, and when last. */
export type Browsed = Record<string, { bites: number; at: number }>;

const KEY = savedAs("grove-browsed");
const nameOf = ({ x, y }: Spot) => `${Math.round(x)},${Math.round(y)}`;

/** How much is missing now. Each day, a plant grows back what was taken in one bite. */
export function eatenOf(browsed: Browsed, plant: Spot, now: number): number {
	const taken = browsed[nameOf(plant)];
	return taken ? Math.max(0, taken.bites - Math.floor((now - taken.at) / DAY_MS)) : 0;
}

/** After one more bite. Plants that have grown back are forgotten. */
export function bite(browsed: Browsed, plant: Spot, now: number): Browsed {
	const left = Object.entries(browsed).filter(([, { bites, at }]) => now - at < bites * DAY_MS);
	return {
		...Object.fromEntries(left),
		[nameOf(plant)]: { bites: eatenOf(browsed, plant, now) + 1, at: now },
	};
}

export function savedBrowsed(): Browsed {
	try {
		const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
		if (!saved || typeof saved !== "object") return {};
		return Object.fromEntries(
			Object.entries(saved as Browsed).filter(
				([, taken]) => Number.isFinite(taken?.bites) && Number.isFinite(taken?.at),
			),
		);
	} catch {
		return {};
	}
}

export function saveBrowsed(browsed: Browsed): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(browsed));
	} catch {
		// Without storage, it lasts for this visit.
	}
}

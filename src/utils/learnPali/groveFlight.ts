/** Birds and butterflies come in over the edge of the field and go out over it, so none ends in mid-air. */
import { FIELD } from "./groveState";
import type { Spot } from "./groveWays";

/** Beyond the edge, nothing of it can be seen any more. */
const BEYOND = 80;

export class Flight {
	readonly until: number;
	private readonly far: number;

	constructor(
		/** Where it comes down, or takes off. */
		readonly spot: Spot,
		/** The side it comes from, or goes to: -1 left, 1 right. */
		private readonly side: number,
		readonly at: number,
		private readonly way: "in" | "out",
		/** Field units a second, and how high it flies in the end. */
		private readonly how: { pace: number; climb: number },
	) {
		this.far = (side > 0 ? FIELD.right - spot.x : spot.x - FIELD.left) + BEYOND;
		// It is slower where it takes off or comes down.
		this.until = at + (this.far / how.pace) * 1000 + 600;
	}

	/** It looks to where it flies. */
	get right(): boolean {
		return (this.way === "out") === this.side > 0;
	}

	/** Where it is: how far off its spot, and how high. */
	placeAt(now: number): { x: number; up: number; away: number } {
		const part = Math.min(1, Math.max(0, (now - this.at) / (this.until - this.at)));
		const left = this.way === "out" ? part : 1 - part;
		const slow = 600 / (this.until - this.at);
		// Speeding up over the first moments, even after that.
		const away = this.far * (left < 2 * slow ? left ** 2 / (4 * slow) : left - slow) * (1 / (1 - slow));
		return { x: this.spot.x + this.side * away, up: this.high(away), away };
	}

	private high(away: number): number {
		const { climb } = this.how;
		return climb * (1 - Math.exp(-away / (climb * 1.15))) + away * 0.05;
	}

	/** How steeply it climbs there, from 0 to about 1. */
	slope(away: number): number {
		return Math.exp(-away / (this.how.climb * 1.15)) * 0.87;
	}
}

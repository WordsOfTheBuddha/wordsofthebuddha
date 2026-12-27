/**
 * The birds, insects, leaves and small noises of the groves, made in code: nothing to
 * download, and every call comes out a little different. All of them live on the Ganges
 * plain and call at the hour they are given in groveSound.ts.
 *
 * Only voices that are nearly pure tones or plain noise are made here, because those come
 * out true. Harsher ones (peafowl, lapwing, myna) would need a recording.
 */

/** Samples a second. The highest thing here is a cricket at 5 kHz. */
export const RATE = 32_000;
const TAU = Math.PI * 2;
export type Random = () => number;
type Sound = Float32Array;

const mix = (random: Random, low: number, high: number) => low + random() * (high - low);
const silence = (seconds: number): Sound => new Float32Array(Math.ceil(seconds * RATE));

/** Rises within `up` seconds, falls within `down`, so that no note clicks. */
const swell = (time: number, lasts: number, up: number, down: number) => {
	const part = Math.max(0, Math.min(1, time / up, (lasts - time) / down));
	return 0.5 - 0.5 * Math.cos(Math.PI * part);
};

type Note = {
	at: number;
	lasts: number;
	/** Pitch in hertz, by how far the note has gone from 0 to 1. */
	pitch: (part: number) => number;
	loud?: number;
	up?: number;
	down?: number;
	/** How strong each overtone is, after the note itself. */
	over?: number[];
	/** Trembles this many times a second, by this much. */
	roll?: [times: number, by: number];
};

/** Adds one whistled or hooted note. */
function sing(to: Sound, { at, lasts, pitch, loud = 1, up = 0.02, down = 0.04, over = [], roll }: Note): void {
	const from = Math.round(at * RATE);
	const count = Math.min(Math.round(lasts * RATE), to.length - from);
	let turn = 0;
	// No throat holds a note quite still. The wavering is slow and small, and starts anywhere.
	const [a, b] = [at * 7.3 + lasts * 91, at * 3.1 + lasts * 57];
	for (let i = 0; i < count; i++) {
		const time = i / RATE;
		const waver = 1 + 0.004 * Math.sin(TAU * 11 * time + a) + 0.003 * Math.sin(TAU * 23 * time + b);
		turn += (TAU * pitch(time / lasts) * waver) / RATE;
		let value = Math.sin(turn);
		for (let n = 0; n < over.length; n++) value += over[n] * Math.sin(turn * (n + 2));
		const shake = roll ? 1 - roll[1] * (0.5 + 0.5 * Math.cos(TAU * roll[0] * time)) : 1;
		to[from + i] += value * loud * shake * swell(time, lasts, up, down);
	}
}

/** Adds a knock: a tone that starts at once and dies away. */
function knock(to: Sound, at: number, pitch: number, dies: number, loud: number): void {
	const from = Math.round(at * RATE);
	const count = Math.min(Math.round(dies * 7 * RATE), to.length - from);
	for (let i = 0; i < count; i++) {
		const time = i / RATE;
		to[from + i] += Math.sin(TAU * pitch * time) * Math.exp(-time / dies) * Math.min(1, time / 0.0015) * loud;
	}
}

/** Keeps the part of a noise between two pitches. */
function band(sound: Sound, low: number, high: number): Sound {
	const [a, b] = [1 - Math.exp((-TAU * low) / RATE), 1 - Math.exp((-TAU * high) / RATE)];
	let [under, soft, softer] = [0, 0, 0];
	return sound.map((value) => {
		soft += b * (value - soft);
		softer += b * (soft - softer);
		under += a * (softer - under);
		return softer - under;
	});
}

const noise = (seconds: number, random: Random): Sound => silence(seconds).map(() => random() * 2 - 1);

/** Makes the loudest moment `peak`. */
function level(sound: Sound, peak: number): Sound {
	const most = sound.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
	return most ? sound.map((value) => (value / most) * peak) : sound;
}

/* ---------- birds ---------- */

/** Asian koel: “ku-oo”, a rising whistle, each one a little higher and louder than the last, until it breaks off. */
export function koel(random: Random): Sound {
	const count = 5 + Math.floor(random() * 4);
	const start = mix(random, 860, 960);
	const sound = silence(count * 1.15 + 0.5);
	let at = 0.02;
	for (let i = 0; i < count; i++) {
		const low = start * 1.045 ** i;
		const loud = 0.45 + 0.55 * (i / (count - 1));
		sing(sound, { at, lasts: 0.13, pitch: (t) => low * (1 + 0.06 * t), loud: loud * 0.5, over: [0.06] });
		const rise = mix(random, 1.52, 1.62);
		sing(sound, {
			at: at + 0.15,
			lasts: 0.42,
			pitch: (t) => low * (1.1 + (rise - 1.1) * Math.sin((Math.PI / 2) * Math.min(1, t * 1.25)) - 0.05 * t),
			loud,
			up: 0.05,
			down: 0.09,
			over: [0.1, 0.02],
		});
		at += mix(random, 1.0, 1.08) - i * 0.03;
	}
	return level(sound, 0.8);
}

/** Oriental magpie-robin: a short sweet phrase of clear whistles, never quite the same. */
export function magpieRobin(random: Random): Sound {
	const sound = silence(2.6);
	let at = 0.02;
	const base = mix(random, 2500, 3100);
	const count = 4 + Math.floor(random() * 4);
	for (let i = 0; i < count; i++) {
		const from = base * [1, 1.12, 1.26, 1.5, 0.84][Math.floor(random() * 5)];
		const bend = mix(random, -0.22, 0.24);
		const lasts = mix(random, 0.09, 0.3);
		const curve = random() < 0.4 ? mix(random, 0.04, 0.12) : 0;
		sing(sound, {
			at,
			lasts,
			pitch: (t) => from * (1 + bend * t + curve * Math.sin(Math.PI * t)),
			loud: mix(random, 0.55, 1),
			up: 0.018,
			down: 0.05,
			over: [0.04],
		});
		at += lasts + mix(random, 0.03, 0.13);
	}
	return level(sound, 0.6);
}

/** Spotted dove: a soft “kruk-kru-kroo”, the long note purred. */
export function dove(random: Random): Sound {
	const times = 2 + Math.floor(random() * 3);
	const sound = silence(times * 1.75 + 0.3);
	const base = mix(random, 520, 575);
	for (let i = 0; i < times; i++) {
		const at = 0.02 + i * 1.75;
		const coo = (after: number, lasts: number, high: number, loud: number, roll?: [number, number]) =>
			sing(sound, {
				at: at + after,
				lasts,
				pitch: (t) => base * high * (1 + 0.05 * Math.sin(Math.PI * t)),
				loud,
				up: 0.04,
				down: 0.08,
				over: [0.12, 0.05],
				roll,
			});
		coo(0, 0.16, 0.94, 0.55);
		coo(0.25, 0.46, 1.04, 1, [27, 0.7]);
		coo(0.82, 0.3, 0.92, 0.7);
	}
	return level(sound, 0.7);
}

/** Coppersmith barbet: “tuk, tuk, tuk”, 108 to 121 a minute, quiet at first, like a smith far away. */
export function barbet(random: Random): Sound {
	const count = 16 + Math.floor(random() * 14);
	const step = 60 / mix(random, 108, 121);
	const pitch = mix(random, 700, 950);
	const sound = silence(count * step + 0.2);
	for (let i = 0; i < count; i++) {
		sing(sound, {
			at: 0.02 + i * step,
			lasts: 0.085,
			pitch: (t) => pitch * (1 + 0.02 * Math.sin(Math.PI * t)),
			loud: Math.min(1, 0.3 + i * 0.12),
			up: 0.008,
			down: 0.06,
			over: [0.1, 0.04],
		});
	}
	return level(sound, 0.7);
}

/** Greater coucal: a row of deep “coop” notes, falling and then rising a little. */
export function coucal(random: Random): Sound {
	const count = 9 + Math.floor(random() * 6);
	const base = mix(random, 330, 365);
	const sound = silence(count * 0.36 + 0.4);
	let at = 0.02;
	for (let i = 0; i < count; i++) {
		const part = i / (count - 1);
		const high = base * (1 - 0.2 * Math.sin(Math.PI * Math.min(1, part * 1.15)));
		sing(sound, {
			at,
			lasts: 0.17,
			pitch: (t) => high * (1.03 - 0.08 * t),
			loud: 0.5 + 0.5 * Math.sin(Math.PI * Math.min(0.75, part + 0.15)),
			up: 0.025,
			down: 0.09,
			// Small speakers lose the deep note itself. The ear fills it in from these.
			over: [0.24, 0.07],
		});
		at += 0.35 - 0.12 * Math.sin(Math.PI * part);
	}
	return level(sound, 0.8);
}

/** Indian scops owl: one soft, frog-like “whuk?”, again and again with long gaps. */
export function scopsOwl(random: Random): Sound {
	const count = 3 + Math.floor(random() * 4);
	const gap = mix(random, 3.6, 5);
	const pitch = mix(random, 620, 700);
	const sound = silence(count * gap);
	for (let i = 0; i < count; i++) {
		sing(sound, {
			at: 0.02 + i * gap * mix(random, 0.98, 1),
			lasts: 0.21,
			pitch: (t) => pitch * (0.9 + 0.17 * t),
			up: 0.03,
			down: 0.07,
			over: [0.14, 0.05],
		});
	}
	return level(sound, 0.7);
}

/** Indian nightjar: like a stone skipping over ice, slow at first and then ever faster. */
export function nightjar(random: Random): Sound {
	const sound = silence(3);
	const pitch = mix(random, 1150, 1350);
	let at = 0.02;
	let gap = mix(random, 0.36, 0.42);
	for (let i = 0; i < 12; i++) {
		const loud = i < 4 ? 0.8 + i * 0.06 : Math.max(0.2, 1 - (i - 4) * 0.11);
		knock(sound, at, pitch * (1 - i * 0.008), 0.014, loud);
		knock(sound, at + 0.012, pitch * 1.45, 0.006, loud * 0.35);
		at += gap;
		gap *= i < 2 ? 0.97 : 0.76;
	}
	return level(sound, 0.6);
}

/** The small bird that comes to a flower: a few thin notes. */
export function smallBird(random: Random): Sound {
	const count = 2 + Math.floor(random() * 3);
	const sound = silence(count * 0.24 + 0.2);
	const high = mix(random, 4300, 5000);
	for (let i = 0; i < count; i++) {
		sing(sound, {
			at: 0.02 + i * mix(random, 0.17, 0.23),
			lasts: 0.075,
			pitch: (t) => high * (1.12 - 0.34 * t),
			loud: mix(random, 0.7, 1),
			up: 0.008,
			down: 0.045,
		});
	}
	return level(sound, 0.35);
}

/* ---------- what goes on underneath ---------- */

/** Leads the end of a sound into its beginning, so that it can go round without a seam. */
export function seamless(sound: Sound, seconds: number): Sound {
	const over = Math.min(Math.round(seconds * RATE), Math.floor(sound.length / 2));
	const round = sound.slice(0, sound.length - over);
	for (let i = 0; i < over; i++) {
		const part = (i + 0.5) / over;
		round[i] = sound[i] * Math.sin((Math.PI / 2) * part) + sound[round.length + i] * Math.cos((Math.PI / 2) * part);
	}
	return round;
}

/** Air in the leaves, coming and going. A field of rice hisses higher than a grove does. */
export function leaves(random: Random, seconds = 20, field = false): Sound {
	const low = band(noise(seconds, random), 180, field ? 900 : 650);
	const high = band(noise(seconds, random), field ? 1900 : 1100, field ? 4200 : 2900);
	const points = Array.from({ length: Math.ceil(seconds / 2.5) + 2 }, () => random() ** 1.6);
	const flutter = band(noise(seconds, random), 2, 9);
	const sound = low.map((value, i) => {
		const at = i / RATE / 2.5;
		const n = Math.floor(at);
		const part = 0.5 - 0.5 * Math.cos(Math.PI * (at - n));
		const gust = 0.25 + 0.75 * (points[n] + (points[n + 1] - points[n]) * part);
		return value * (0.5 + gust) + high[i] * gust * gust * 1.7 * Math.max(0.2, 1 + flutter[i] * 14);
	});
	return level(seamless(sound, 2.5), 0.5);
}

/**
 * Field crickets, each with its own pitch and pace, over a soft tree cricket that never stops.
 * Every chirp that runs past the end goes on at the beginning.
 */
export function crickets(random: Random, seconds = 16): Sound {
	const count = Math.round(seconds * RATE);
	const sound = new Float32Array(count);
	for (let n = 0; n < 6; n++) {
		const pitch = mix(random, 4450, 5050);
		const near = [1, 0.62, 0.42, 0.3, 0.22, 0.16][n];
		// A whole number of chirps, so that the rhythm goes round too.
		const chirps = Math.round(seconds * mix(random, 1.9, 2.9));
		const rests = Array.from({ length: 3 }, () => random());
		for (let i = 0; i < chirps; i++) {
			const when = i / chirps;
			if (rests.some((from) => (when - from + 1) % 1 < 0.07)) continue;
			const at = (when + (n + 1) * 0.137 + mix(random, -0.0006, 0.0006)) * seconds;
			for (let k = 0; k < 3; k++) {
				const lasts = 0.017 + k * 0.002;
				const from = Math.round((at + k * 0.037) * RATE);
				for (let s = 0; s < lasts * RATE; s++) {
					const time = s / RATE;
					const value = Math.sin(TAU * pitch * (1 - 0.02 * (time / lasts)) * time);
					sound[(from + s + count) % count] += value * swell(time, lasts, 0.006, 0.009) * near * (0.7 + k * 0.15);
				}
			}
		}
	}
	// The tree cricket: whole numbers of waves and of beats, for the same reason.
	const [waves, beats, breaths] = [Math.round(3050 * seconds), Math.round(46 * seconds), 3];
	for (let i = 0; i < count; i++) {
		const turn = (TAU * i) / count;
		const beat = (0.5 + 0.5 * Math.sin(turn * beats)) ** 1.5;
		sound[i] += Math.sin(turn * waves) * beat * 0.085 * (0.75 + 0.25 * Math.sin(turn * breaths));
	}
	return level(sound, 0.5);
}

/* ---------- what happens in the grove ---------- */

/** Something large moves through leaves. */
export function rustle(random: Random): Sound {
	const seconds = 1.9;
	const sound = band(noise(seconds, random), 900, 5200);
	const steps = [0.05, 0.5, 0.75, 1.2].map((at) => ({ at: at + mix(random, 0, 0.12), loud: mix(random, 0.5, 1) }));
	const crackle = Array.from({ length: 26 }, () => random() * seconds);
	return level(
		sound.map((value, i) => {
			const time = i / RATE;
			const push = steps.reduce((sum, { at, loud }) => sum + (time > at ? loud * Math.min(1, (time - at) / 0.05) * Math.exp(-(time - at) / 0.2) : 0), 0);
			const bits = crackle.some((at) => time > at && time < at + 0.006) ? 1.6 : 0;
			return value * (push + bits * push) * swell(time, seconds, 0.05, 0.3);
		}),
		0.45,
	);
}

/** A branch gives way: a creak of small cracks, one large one, and the leaves coming down. */
export function branch(random: Random): Sound {
	const sound = silence(2.4);
	for (let i = 0; i < 7; i++) {
		const at = 0.05 + (i / 7) ** 0.7 * 0.5;
		knock(sound, at, mix(random, 500, 1300), 0.006, 0.15 + i * 0.04);
	}
	knock(sound, 0.62, 240, 0.05, 0.9);
	knock(sound, 0.622, 610, 0.022, 0.7);
	knock(sound, 0.63, 1480, 0.009, 0.5);
	const fall = level(band(noise(1.7, random), 900, 5200), 0.32);
	fall.forEach((value, i) => {
		const time = i / RATE;
		sound[Math.round(0.64 * RATE) + i] += value * swell(time, 1.7, 0.03, 1.3);
	});
	return level(sound, 0.5);
}

/** Water that is stirred, and drops falling back. */
export function splash(random: Random): Sound {
	const seconds = 1.8;
	const wash = level(band(noise(seconds, random), 350, 2600), 0.35);
	const sound = wash.map((value, i) => {
		const time = i / RATE;
		return value * Math.exp(-time / 0.42) * swell(time, seconds, 0.12, 0.4);
	});
	for (let i = 0; i < 34; i++) {
		const at = 0.12 + random() ** 1.3 * 1.45;
		const from = mix(random, 650, 1900);
		sing(sound, {
			at,
			lasts: mix(random, 0.02, 0.055),
			pitch: (t) => from * (1 + 0.5 * t),
			loud: mix(random, 0.04, 0.22) * (1.2 - at * 0.5),
			up: 0.002,
			down: 0.016,
		});
	}
	return level(sound, 0.4);
}

/** The rain that falls on a tree after its passage was recalled, as long as it is seen. */
export function rain(random: Random, seconds = 3.6): Sound {
	const hiss = level(band(noise(seconds, random), 1400, 6500), 0.16);
	const sound = hiss.map((value, i) => value * swell(i / RATE, seconds, 0.5, 1.1));
	for (let i = 0; i < 230; i++) {
		const at = 0.1 + random() * (seconds - 0.5);
		const loud = swell(at, seconds, 0.6, 1.2) * mix(random, 0.05, 0.3);
		// Drops on leaves: short, dull and all of different sizes.
		knock(sound, at, mix(random, 900, 3400), mix(random, 0.0025, 0.006), loud);
	}
	return level(sound, 0.4);
}

/** One stone set down on others. */
export function stone(random: Random): Sound {
	const sound = silence(0.5);
	const size = mix(random, 0.9, 1.12);
	const set = (at: number, loud: number) => {
		knock(sound, at, 410 * size, 0.018, loud);
		knock(sound, at, 1030 * size, 0.011, loud * 0.6);
		knock(sound, at, 2270 * size, 0.006, loud * 0.35);
	};
	set(0.01, 1);
	set(0.01 + mix(random, 0.05, 0.08), 0.28);
	return level(sound, 0.45);
}

/** The room a sound rings in: the open air of a grove, with trees around it. */
export function openAir(random: Random): Sound {
	const seconds = 1.1;
	const sound = band(noise(seconds, random), 250, 3200).map((value, i) => value * Math.exp(-i / RATE / 0.24));
	for (let i = 0; i < 0.012 * RATE; i++) sound[i] = 0;
	const power = Math.sqrt(sound.reduce((sum, value) => sum + value * value, 0));
	return sound.map((value) => value / power);
}

/**
 * What a grove sounds like. It is off until the learner turns it on, and it is quiet
 * whenever the grove is not on screen, so nothing sounds while a passage is recited,
 * recorded or read.
 *
 * Water and the cow are recordings, kept with the other media of the course. All else is
 * made in groveCalls.ts.
 */
import type { LearnPaliPlace } from "../../data/learnPali/places";
import * as calls from "./groveCalls";
import { hourOf, type Hour } from "./groveGround";

export type Voice = "koel" | "magpieRobin" | "dove" | "barbet" | "coucal" | "scopsOwl" | "nightjar";
/** Something that happens on the field. */
export type Cue = "rustle" | "branch" | "splash" | "rain" | "stone" | "smallBird" | "cow";
export type Recording = "stream" | "cow";

/** What of the grove can be heard. */
export type Look = {
	place: Pick<LearnPaliPlace, "scene" | "water">;
	/** 0 dry bed, 1 path, 2 trickle, 3 stream. */
	stream: number;
	/** Trees that have branches. */
	grown: number;
};

type Caller = { voice: Voice; /** Seconds from the end of one call to the next. */ every: [number, number] };
export type Score = {
	/** From 0 to 1. */
	water: number;
	/** The water is a wide river some way off, not a stream close by. */
	river: boolean;
	leaves: number;
	/** The leaves are those of rice and grass. */
	field: boolean;
	insects: number;
	callers: Caller[];
};

const WOODS: Record<Hour, Caller[]> = {
	dawn: [
		{ voice: "koel", every: [35, 80] },
		{ voice: "magpieRobin", every: [9, 24] },
		{ voice: "dove", every: [30, 70] },
	],
	day: [
		{ voice: "barbet", every: [35, 80] },
		{ voice: "dove", every: [28, 65] },
	],
	dusk: [
		{ voice: "coucal", every: [28, 60] },
		{ voice: "dove", every: [45, 90] },
	],
	night: [{ voice: "scopsOwl", every: [25, 60] }],
};
/** Open country with a village near: no koel or coucal, which keep to the trees. */
const FIELDS: Record<Hour, Caller[]> = {
	dawn: [
		{ voice: "dove", every: [18, 45] },
		{ voice: "magpieRobin", every: [16, 38] },
	],
	day: [
		{ voice: "dove", every: [22, 55] },
		{ voice: "barbet", every: [70, 140] },
	],
	dusk: [
		{ voice: "dove", every: [28, 65] },
		{ voice: "nightjar", every: [30, 70] },
	],
	night: [{ voice: "nightjar", every: [22, 55] }],
};
const AIR: Record<Hour, { leaves: number; insects: number }> = {
	dawn: { leaves: 0.45, insects: 0.18 },
	day: { leaves: 0.9, insects: 0 },
	dusk: { leaves: 0.55, insects: 0.45 },
	night: { leaves: 0.3, insects: 1 },
};
/** From this many trees with branches on, the birds call as often as they ever do. */
const GROWN = 6;

/**
 * What sounds in a grove at this hour. It follows what the grove shows: water runs only once the
 * stream does, and birds come more often as trees grow. New groves need nothing of their own here.
 */
export function scoreOf({ place, stream, grown }: Look, hour: Hour): Score {
	const field = place.scene === "fields";
	const river = place.water === "river";
	const trees = Math.min(1, grown / GROWN);
	const water = river ? 0.7 : place.water === "well" ? 0 : [0, 0, 0.35, 0.8][stream];
	const { leaves, insects } = AIR[hour];
	const rare = 2.4 - 1.4 * trees;
	const callers = (field ? FIELDS : WOODS)[hour].map(({ voice, every: [least, most] }) => ({
		voice,
		every: [least * rare, most * rare] as [number, number],
	}));
	// Beside a river the ground is open enough for a nightjar too.
	if (river && hour === "night") callers.push({ voice: "nightjar", every: [40 * rare, 90 * rare] });
	return { water, river, field, leaves: leaves * (0.45 + 0.55 * trees), insects, callers };
}

/** How loud each sound is where its score or its call says 1. Set by measuring, see groveSound.test.ts. */
export const LOUD = {
	all: 0.8,
	water: 0.3,
	leaves: 0.17,
	insects: 0.1,
	calls: {
		koel: 0.16,
		magpieRobin: 0.11,
		dove: 0.21,
		barbet: 0.3,
		coucal: 0.23,
		scopsOwl: 0.18,
		nightjar: 0.38,
	} satisfies Record<Voice, number>,
	cues: {
		rustle: 0.52,
		branch: 0.55,
		splash: 0.52,
		rain: 0.36,
		stone: 0.45,
		smallBird: 0.2,
		cow: 0.27,
	} satisfies Record<Cue, number>,
};

type Spot = { /** From -1, left, to 1, right. */ pan: number; /** From 0, near, to 1, far. */ far: number };
type Bed = { to: AudioParam; stop: (at: number) => void };

/** Where the sounds are mixed. The test renders with it too. */
export class SoundStage {
	readonly out: GainNode;
	private readonly near: GainNode;
	private readonly air: ConvolverNode;

	constructor(private readonly context: BaseAudioContext) {
		this.out = context.createGain();
		this.near = context.createGain();
		this.near.connect(this.out);
		this.air = context.createConvolver();
		this.air.normalize = false;
		// Unlike a sound that is played, this has to come at the rate of the speakers.
		const [air, step] = [calls.openAir(Math.random), calls.RATE / context.sampleRate];
		const echo = context.createBuffer(1, Math.floor(air.length / step), context.sampleRate);
		echo.getChannelData(0).set(echo.getChannelData(0).map((_, i) => air[Math.floor(i * step)] * Math.sqrt(step)));
		this.air.buffer = echo;
		this.air.connect(this.out);
		this.out.connect(context.destination);
	}

	bufferOf(sound: Float32Array): AudioBuffer {
		const buffer = this.context.createBuffer(1, sound.length, calls.RATE);
		buffer.getChannelData(0).set(sound);
		return buffer;
	}

	private panner(pan: number): StereoPannerNode {
		const node = this.context.createStereoPanner();
		node.pan.value = pan;
		return node;
	}

	/** Goes round for as long as it is wanted: once on each side, from two different places in it, so that it is wide. */
	bed(buffer: AudioBuffer, at: number, highest = 0): Bed {
		const gain = this.context.createGain();
		gain.gain.value = 0;
		let into: AudioNode = gain;
		if (highest) {
			const soft = this.context.createBiquadFilter();
			soft.type = "lowpass";
			soft.frequency.value = highest;
			soft.connect(gain);
			into = soft;
		}
		gain.connect(this.near);
		const sources = [-0.7, 0.7].map((side, i) => {
			const source = this.context.createBufferSource();
			source.buffer = buffer;
			source.loop = true;
			source.connect(this.panner(side)).connect(into);
			source.start(at, (buffer.duration * i) / 2);
			return source;
		});
		return {
			to: gain.gain,
			stop: (when) => {
				for (const source of sources) source.stop(when);
				sources[0].onended = () => gain.disconnect();
			},
		};
	}

	/** Farther away it is softer, duller, and more of it comes back from the trees. Returns what breaks it off. */
	once(buffer: AudioBuffer, loud: number, { pan, far }: Spot, at: number): () => void {
		const source = this.context.createBufferSource();
		source.buffer = buffer;
		const dull = this.context.createBiquadFilter();
		dull.type = "lowpass";
		dull.frequency.value = 9000 * (1 - far) ** 1.2 + 2400;
		const straight = this.context.createGain();
		straight.gain.value = loud * (1 - 0.6 * far);
		const back = this.context.createGain();
		back.gain.value = loud * (0.1 + 0.3 * far);
		const side = this.panner(pan);
		source.connect(dull).connect(side);
		side.connect(straight).connect(this.near);
		side.connect(back).connect(this.air);
		source.onended = () => {
			side.disconnect();
			back.disconnect();
			straight.disconnect();
		};
		source.start(at);
		return () => {
			const now = this.context.currentTime;
			for (const { gain } of [straight, back]) gain.setTargetAtTime(0, now, 0.15);
			source.stop(now + 1);
		};
	}
}

const KEY = "learn-pali-grove-sound";
const BEAT_MS = 500;
/** Seconds to come up, to go down, and to change over. */
const COMES = 2.5;
const GOES = 0.5;
const TURNS = 4;
/** How loud it stays behind an open menu. */
const BEHIND = 0.4;

function isWanted(): boolean {
	try {
		return localStorage.getItem(KEY) === "1";
	} catch {
		return false;
	}
}

const between = ([least, most]: readonly [number, number]) => least + Math.random() * (most - least);

type Around = {
	/** Whether the grove is on screen, behind a menu, or not there at all. */
	where: () => "here" | "behind" | "away";
	/** Where a recording is, or null while it has not been uploaded. */
	recording: (name: Recording) => string | null;
	/** For the trial page: which call or noise is heard now. */
	heard?: (name: Voice | Cue, seconds: number) => void;
};

export class GroveSound {
	/** The learner wants to hear the grove. Kept on this device. */
	on = isWanted();
	private look: Look | null = null;
	private context: AudioContext | null = null;
	private stage: SoundStage | null = null;
	/** What each of them was last brought to. */
	private readonly set = new WeakMap<AudioParam, number>();
	private beds: Partial<Record<"water" | "leaves" | "insects", Bed & { kind: string }>> = {};
	private recordings = new Map<Recording, Promise<AudioBuffer | null>>();
	private made = new Map<string, AudioBuffer>();
	private nextAt = new Map<Voice, number>();
	private calling = new Map<Voice, () => void>();
	private playing = "";
	private isUp = false;
	private timer = 0;
	/** Nobody calls into another's call before this time. */
	private free = 0;

	constructor(private readonly around: Around) {}

	/** Call it from a press, because browsers allow sound only then. */
	turn(on: boolean): void {
		this.on = on;
		try {
			localStorage.setItem(KEY, on ? "1" : "0");
		} catch {
			// Without storage, the choice lasts for this visit.
		}
		if (on) this.wake();
		else this.beat();
	}

	/** On a later visit the first press anywhere in the grove brings the sound back. */
	wake(): void {
		if (!this.on) return;
		if (!this.context) {
			const context = new AudioContext();
			this.context = context;
			this.stage = new SoundStage(context);
			this.stage.out.gain.value = 0;
			// So that music from another app goes on, and the silent switch of a phone counts.
			this.mixWithOthers(true);
		}
		if (this.context.state !== "running" && this.around.where() !== "away") void this.context.resume();
		if (!this.timer) this.timer = window.setInterval(() => this.beat(), BEAT_MS);
		this.beat();
	}

	private mixWithOthers(mix: boolean): void {
		const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
		if (audioSession) audioSession.type = mix ? "ambient" : "auto";
	}

	/** Call it with every new view. */
	show(look: Look): void {
		this.look = look;
	}

	/** The learner goes to another grove. */
	leave(): void {
		for (const voice of [...this.nextAt.keys()]) this.dismiss(voice);
	}

	/** This one belongs to another hour or another grove. It doesn't finish its call. */
	private dismiss(voice: Voice): void {
		this.nextAt.delete(voice);
		this.calling.get(voice)?.();
		this.calling.delete(voice);
		this.free = 0;
	}

	/** Lets something that just happened be heard. */
	cue(name: Cue, spot: Partial<Spot> = {}, after = 0): void {
		const { context, stage } = this;
		if (!context || !stage || !this.isUp || context.state !== "running") return;
		const at = { pan: Math.max(-0.8, Math.min(0.8, spot.pan ?? 0)), far: spot.far ?? 0.15 };
		const play = (buffer: AudioBuffer | null) => {
			if (!buffer || !this.isUp) return;
			stage.once(buffer, LOUD.cues[name], at, context.currentTime + after);
			this.around.heard?.(name, buffer.duration);
		};
		if (name === "cow") void this.recording("cow").then(play);
		else play(stage.bufferOf(calls[name](Math.random)));
	}

	private beat(): void {
		const { context, stage, look } = this;
		if (!context || !stage) return;
		const where = document.hidden || !this.on ? "away" : this.around.where();
		const now = context.currentTime;
		if (where === "away" || !look) {
			if (this.isUp) {
				this.isUp = false;
				this.playing = "";
				this.fade(stage.out.gain, 0, GOES);
				// Once it is silent, nothing is left running, and the microphone has the phone to itself.
				window.setTimeout(() => {
					if (this.isUp) return;
					this.mixWithOthers(false);
					void context.suspend();
				}, GOES * 1000 + 100);
			}
			if (!this.on) {
				window.clearInterval(this.timer);
				this.timer = 0;
			}
			return;
		}
		if (!this.isUp) {
			this.isUp = true;
			this.mixWithOthers(true);
			void context.resume();
		}
		const loud = LOUD.all * (where === "behind" ? BEHIND : 1);
		if (this.playing !== where) {
			this.fade(stage.out.gain, loud, this.playing ? 0.8 : COMES);
			this.playing = where;
		}
		const score = scoreOf(look, hourOf(Date.now()));
		void this.lay(score);
		for (const { voice, every } of score.callers) {
			const next = this.nextAt.get(voice);
			// The first of each comes soon, so that the hour is heard at once.
			if (next === undefined) this.nextAt.set(voice, now + 2 + Math.random() * Math.min(every[1], 22));
			else if (now >= next && now >= this.free) {
				const buffer = stage.bufferOf(calls[voice](Math.random));
				const spot = { pan: Math.random() * 1.4 - 0.7, far: 0.35 + Math.random() * 0.5 };
				this.calling.set(voice, stage.once(buffer, LOUD.calls[voice], spot, now + 0.05));
				this.around.heard?.(voice, buffer.duration);
				this.free = now + buffer.duration + 1.5;
				this.nextAt.set(voice, now + buffer.duration + between(every));
			}
		}
		for (const voice of [...this.nextAt.keys()]) {
			if (!score.callers.some((caller) => caller.voice === voice)) this.dismiss(voice);
		}
	}

	private fade(gain: AudioParam, to: number, seconds: number): void {
		const now = this.context?.currentTime ?? 0;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(to, now, seconds / 3);
	}

	/** Brings what goes on underneath to what the score says. */
	private async lay({ water, river, leaves, field, insects }: Score): Promise<void> {
		this.bed("leaves", field ? "field" : "woods", leaves * LOUD.leaves, () => calls.leaves(Math.random, 20, field));
		this.bed("insects", "crickets", insects * LOUD.insects, () => calls.crickets(Math.random));
		const stream = water ? await this.recording("stream") : null;
		if (this.isUp) this.bed("water", river ? "river" : "stream", water * LOUD.water, () => stream, river ? 900 : 0);
	}

	private bed(
		name: keyof GroveSound["beds"],
		kind: string,
		loud: number,
		make: () => Float32Array | AudioBuffer | null,
		highest = 0,
	): void {
		const { context, stage } = this;
		if (!context || !stage) return;
		let bed = this.beds[name];
		if (bed && (bed.kind !== kind || !loud)) {
			this.fade(bed.to, 0, TURNS);
			bed.stop(context.currentTime + TURNS * 2);
			delete this.beds[name];
			bed = undefined;
		}
		if (!loud) return;
		if (!bed) {
			const key = name === "water" ? name : kind;
			let buffer = this.made.get(key);
			if (!buffer) {
				const sound = make();
				if (!sound) return;
				buffer = sound instanceof Float32Array ? stage.bufferOf(sound) : sound;
				this.made.set(key, buffer);
			}
			bed = this.beds[name] = { ...stage.bed(buffer, context.currentTime, highest), kind };
			this.fade(bed.to, loud, TURNS);
			this.set.set(bed.to, loud);
		} else if (this.set.get(bed.to) !== loud) {
			this.fade(bed.to, loud, TURNS);
			this.set.set(bed.to, loud);
		}
	}

	/** Loads a recording once it is needed. When that fails, the rest is heard without it, and the next visit tries again. */
	private recording(name: Recording): Promise<AudioBuffer | null> {
		const url = this.around.recording(name);
		if (!url) return Promise.resolve(null);
		let sound = this.recordings.get(name);
		if (!sound) {
			sound = fetch(url)
				.then(async (response) => {
					if (!response.ok || !this.context || !this.stage) throw new Error(name);
					const decoded = await this.context.decodeAudioData(await response.arrayBuffer());
					if (name !== "stream") return decoded;
					// An mp3 has a moment of silence at either end. The loop leaves that out.
					const whole = decoded.getChannelData(0).slice(0.1 * decoded.sampleRate, -0.1 * decoded.sampleRate);
					const round = calls.seamless(whole, (2 * decoded.sampleRate) / calls.RATE);
					const buffer = this.context.createBuffer(1, round.length, decoded.sampleRate);
					buffer.getChannelData(0).set(round);
					return buffer;
				})
				.catch(() => null);
			this.recordings.set(name, sound);
		}
		return sound;
	}
}

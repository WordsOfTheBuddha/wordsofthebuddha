/** Recording in the browser. Nothing here leaves the page. */

const RATE = 16_000;
export const MAX_SECONDS = 120;

export class LongRecording extends Error {
	constructor() {
		super("Please keep a recording under two minutes.");
	}
}

/** A microphone that sends nothing for this long is probably muted. */
const LONGEST_WARM_UP = 3_000;
/** Kept before the learner is told to speak, so that an early first word is still whole. */
const LEAD_IN = 250;
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Starts the microphone, and is done once it really records: a microphone, above all a
 * wireless one, can send pure silence for a second or more after the browser opens it.
 * “onLevel” gets the loudness, from 0 to 1, to show that it hears.
 */
export async function recordSound(onLevel: (level: number) => void): Promise<{ stop: () => Promise<Blob> }> {
	const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
	const recorder = new MediaRecorder(stream);
	const pieces: Blob[] = [];
	recorder.addEventListener("dataavailable", ({ data }) => pieces.push(data));

	const context = new AudioContext();
	const meter = context.createAnalyser();
	context.createMediaStreamSource(stream).connect(meter);
	const wave = new Float32Array(meter.fftSize);
	let frame = 0;
	const look = () => {
		meter.getFloatTimeDomainData(wave);
		onLevel(Math.min(1, 4 * Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length)));
		frame = requestAnimationFrame(look);
	};
	look();
	void context.resume();
	// Even a quiet room is never exactly zero.
	for (const since = performance.now(); performance.now() - since < LONGEST_WARM_UP; await pause(20)) {
		meter.getFloatTimeDomainData(wave);
		if (wave.some((value) => value !== 0)) break;
	}
	const started = new Promise((resolve) => recorder.addEventListener("start", resolve, { once: true }));
	recorder.start();
	await Promise.race([started, pause(1_000)]);
	await pause(LEAD_IN);

	return {
		stop: () =>
			new Promise((resolve) => {
				recorder.addEventListener("stop", () => {
					cancelAnimationFrame(frame);
					for (const track of stream.getTracks()) track.stop();
					void context.close();
					resolve(new Blob(pieces, { type: recorder.mimeType }));
				});
				recorder.stop();
			}),
	};
}

/** Any recording the browser can play, as small plain WAV, since browsers record in different formats. */
export async function wavOf(sound: Blob): Promise<Blob> {
	const decoder = new OfflineAudioContext(1, 1, RATE);
	const decoded = await decoder.decodeAudioData(await sound.arrayBuffer());
	if (decoded.duration > MAX_SECONDS) throw new LongRecording();
	const mixer = new OfflineAudioContext(1, Math.ceil(decoded.duration * RATE), RATE);
	const source = mixer.createBufferSource();
	source.buffer = decoded;
	source.connect(mixer.destination);
	source.start();
	const samples = (await mixer.startRendering()).getChannelData(0);

	const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
	const word = (at: number, letters: string) => [...letters].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
	word(0, "RIFF");
	view.setUint32(4, 36 + samples.length * 2, true);
	word(8, "WAVEfmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, RATE, true);
	view.setUint32(28, RATE * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	word(36, "data");
	view.setUint32(40, samples.length * 2, true);
	samples.forEach((value, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, value)) * 0x7fff, true));
	return new Blob([view], { type: "audio/wav" });
}

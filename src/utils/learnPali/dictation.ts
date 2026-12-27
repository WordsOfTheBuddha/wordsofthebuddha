/**
 * Speaking an answer into "Say it in your own words", with the browser's own
 * speech recognition. Where the browser has none (Firefox, for one), the mic
 * button stays hidden and the box works as before.
 */

type Recognition = {
	lang: string;
	continuous: boolean;
	interimResults: boolean;
	start(): void;
	stop(): void;
	abort(): void;
	onresult: ((event: RecognitionResultEvent) => void) | null;
	onerror: ((event: { error: string }) => void) | null;
	onend: (() => void) | null;
};

type RecognitionResultEvent = {
	resultIndex: number;
	results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
};

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
	if (typeof window === "undefined") return null;
	const w = window as unknown as {
		SpeechRecognition?: RecognitionCtor;
		webkitSpeechRecognition?: RecognitionCtor;
	};
	return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function canDictate(): boolean {
	return recognitionCtor() !== null;
}

/** Joins spoken words onto what is already there, with one space between. */
export function joinSpoken(before: string, spoken: string): string {
	const words = spoken.trim();
	if (!words) return before;
	if (!before.trim()) return words;
	return /\s$/.test(before) ? before + words : `${before} ${words}`;
}

/** An answer that starts with speech starts with a capital. */
export function capitalise(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

const ERRORS: Record<string, string> = {
	"not-allowed": "The microphone is blocked for this site. Allow it in your browser’s settings to speak your answer.",
	"service-not-allowed": "Speech input isn’t available in this browser right now. You can still type your answer.",
	"audio-capture": "No microphone was found.",
	network: "Speech input needs a connection. You can still type your answer.",
};

export type Dictation = {
	/** Starts listening, or stops if already listening. */
	toggle(): void;
	stop(): void;
	readonly listening: boolean;
};

/**
 * Listens into the own-words box inside `root`. The box is looked up on every
 * result, because the page redraws it; once it is gone or locked, listening stops.
 */
export function createDictation(root: HTMLElement): Dictation {
	let recognition: Recognition | null = null;
	let base = "";

	const box = () =>
		root.querySelector<HTMLTextAreaElement>("textarea[data-role='own-input']:not([disabled])");

	const show = (listening: boolean, message = "") => {
		root.querySelectorAll<HTMLButtonElement>("[data-action='dictate']").forEach((btn) => {
			btn.setAttribute("aria-pressed", String(listening));
			btn.setAttribute("aria-label", listening ? "Stop listening" : "Speak your answer");
			btn.title = listening ? "Stop listening" : "Speak your answer";
		});
		root.querySelectorAll<HTMLElement>("[data-dictate-status]").forEach((el) => {
			const text = message || (listening ? "Listening… Tap the mic again when you’re done." : "");
			el.textContent = text;
			el.hidden = !text;
		});
	};

	const write = (text: string) => {
		const el = box();
		if (!el) {
			stop();
			return;
		}
		const limit = el.maxLength > 0 ? el.maxLength : Infinity;
		el.value = text.slice(0, limit);
		el.scrollTop = el.scrollHeight;
		// The page keeps the answer and the Compare button in step on input.
		el.dispatchEvent(new Event("input", { bubbles: true }));
	};

	function stop() {
		const current = recognition;
		recognition = null;
		if (current) {
			current.onresult = null;
			current.onerror = null;
			current.onend = null;
			try {
				current.stop();
			} catch {
				/* Already stopped. */
			}
		}
		show(false);
	}

	function start() {
		const Ctor = recognitionCtor();
		const el = box();
		if (!Ctor || !el) return;
		const rec = new Ctor();
		rec.lang = document.documentElement.lang || navigator.language || "en-US";
		// Chrome on Android repeats earlier words when it listens continuously,
		// so there each tap takes one stretch of speech.
		rec.continuous = !/Android/i.test(navigator.userAgent);
		rec.interimResults = true;
		base = el.value;
		let settled = "";

		rec.onresult = (event) => {
			let interim = "";
			for (let i = event.resultIndex; i < event.results.length; i++) {
				const result = event.results[i];
				if (result.isFinal) settled = joinSpoken(settled, result[0].transcript);
				else interim = joinSpoken(interim, result[0].transcript);
			}
			const spoken = joinSpoken(settled, interim);
			write(base.trim() ? joinSpoken(base, spoken) : capitalise(spoken));
			// A hint redraws the box and its mic, so the mic is shown as listening again.
			if (recognition === rec) show(true);
		};
		rec.onerror = (event) => {
			if (event.error === "no-speech" || event.error === "aborted") return;
			const message = ERRORS[event.error] ?? "Speech input stopped. You can try again, or type your answer.";
			recognition = null;
			show(false, message);
		};
		rec.onend = () => {
			// The browser ends a session after a pause; what was heard stays in the box.
			if (recognition !== rec) return;
			const el = box();
			if (el) base = el.value;
			recognition = null;
			show(false);
		};

		recognition = rec;
		try {
			rec.start();
			show(true);
		} catch {
			recognition = null;
			show(false, "Speech input couldn’t start. You can still type your answer.");
		}
	}

	return {
		toggle() {
			if (recognition) stop();
			else start();
		},
		stop,
		get listening() {
			return recognition !== null;
		},
	};
}

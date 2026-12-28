/**
 * “Say it aloud”, for trying it on the course's homepage: records a line, plays
 * it back, and helps the visitor see whether it was all there. In the course
 * itself, speaking only fills in the answer box (speakAnswer.ts).
 */
import { hear, type Hearing } from "./recite";
import { FOR_ADULTS, SENT, VISITOR_SECONDS, VISITOR_WAIT, sayAdult, saysAdult } from "./reciteLimit";
import { LongRecording, recordSound, wavOf } from "./reciteSound";

export type Reciter = {
	element: HTMLElement;
	/** Turns the microphone and the player off. Call it when the question goes away. */
	stop: () => void;
};

type Open = { open: boolean; left?: number };
/** Why a visitor can’t go on: no tries left, no microphone, or a check that failed. */
export type Leaving = "limit" | "microphone" | "failed";
type Step = "ready" | "asking" | "recording" | "kept" | "checking" | "compared" | "settled";

const BARS = 48;
const ICONS = {
	mic: `<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/>`,
	stop: `<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/>`,
	play: `<path d="M8 5.5v13l10.5-6.5Z" fill="currentColor"/>`,
	pause: `<path d="M8.5 6v12M15.5 6v12" stroke-width="3"/>`,
} as const;
const icon = (name: keyof typeof ICONS) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const bare = (word: string) => word.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text) node.textContent = text;
	return node;
}
function button(text: string, run: () => void, kind = "", shape?: keyof typeof ICONS): HTMLButtonElement {
	const node = make("button", `lp-btn ${kind}`);
	node.type = "button";
	if (shape) node.innerHTML = icon(shape);
	node.append(text);
	node.addEventListener("click", run);
	return node;
}

/** The loudness over time, squeezed into a fixed number of bars. */
export function barsOf(levels: number[], count = BARS): number[] {
	return Array.from({ length: count }, (_, bar) => {
		const from = Math.floor((bar * levels.length) / count);
		const part = levels.slice(from, Math.max(from + 1, Math.floor(((bar + 1) * levels.length) / count)));
		return part.length ? Math.max(...part) : 0;
	});
}

const ADDRESS = "/api/learning/recite?visitor=1";

/** For the homepage: how many checks this visitor has left today, or null when checking is off or can't be reached. */
export const visitorChecksLeft = (): Promise<number | null> =>
	fetch(ADDRESS)
		.then(async (response) => {
			const answer: Open = response.ok ? await response.json() : { open: false };
			return answer.open ? (answer.left ?? 0) : null;
		})
		.catch(() => null);

export function createReciter({
	line,
	onSettled,
	onLeave,
}: {
	/** What the visitor is asked to say. The server checks only VISITOR_PASSAGE. */
	line: string;
	/** Called once, after the visitor has seen the line. True when it was recalled. */
	onSettled: (recalled: boolean) => void;
	/**
	 * Called once if it can't go on, with a sentence that says why. The recorder
	 * is already stopped by then.
	 */
	onLeave: (reason: Leaving, message: string) => void;
}): Reciter {
	const mayAsk = () => Boolean(open.open && open.left);
	const element = make("section", "rc");
	element.setAttribute("aria-label", "Say it aloud");
	const player = new Audio();
	let step: Step = "ready";
	let running: { stop: () => Promise<Blob> } | null = null;
	let sound: Blob | null = null;
	let levels: number[] = [];
	let began = 0;
	let seconds = 0;
	let limit = 0;
	let note = "";
	let hearing: Hearing | null = null;
	let open: Open = { open: false };
	let gone = false;

	const go = (next: Step, message = "") => {
		step = next;
		note = message;
		draw();
	};

	function stop(): void {
		gone = true;
		window.clearTimeout(limit);
		void running?.stop();
		running = null;
		player.pause();
		URL.revokeObjectURL(player.src);
	}
	function leave(reason: Leaving, message: string): void {
		if (gone) return;
		stop();
		onLeave(reason, message);
	}
	const NONE_LEFT = "That’s all the tries for today. Please come back tomorrow.";
	const FAILED = "The check didn’t work just now.";
	const NOT_CONNECTED = "Couldn’t connect just now.";

	async function record(): Promise<void> {
		if (step === "asking" || step === "recording") return;
		player.pause();
		go("asking");
		// Asked again each time, because someone may have signed in, or used a check, elsewhere.
		void readOpen();
		levels = [];
		try {
			const started = await recordSound(hearLevel);
			if (gone) return void started.stop();
			running = started;
		} catch (error) {
			const refused = error instanceof DOMException && error.name === "NotAllowedError";
			return leave("microphone", refused ? "The microphone is turned off for this site. You can allow it in the browser’s site settings." : "No microphone was found.");
		}
		began = performance.now();
		limit = window.setTimeout(finish, VISITOR_SECONDS * 1000 - 500);
		go("recording");
		element.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
	}

	function hearLevel(level: number): void {
		if (step !== "recording") return;
		levels.push(level);
		const recent = levels.slice(-BARS * 3);
		paintBars(barsOf([...Array(BARS * 3 - recent.length).fill(0), ...recent]));
		const time = element.querySelector(".rc-time");
		if (time) time.textContent = clock((performance.now() - began) / 1000);
	}

	async function finish(): Promise<void> {
		const stopping = running;
		if (!stopping) return;
		running = null;
		window.clearTimeout(limit);
		seconds = (performance.now() - began) / 1000;
		sound = await stopping.stop();
		if (gone) return;
		URL.revokeObjectURL(player.src);
		player.src = URL.createObjectURL(sound);
		const silent = Math.max(0, ...levels) < 0.02;
		go("kept", silent ? "I can’t hear anything in this recording. Is the right microphone on?" : "");
	}

	async function check(): Promise<void> {
		if (!sound || step === "checking") return;
		player.pause();
		go("checking");
		try {
			const response = await fetch(ADDRESS, {
				method: "POST",
				headers: { "Content-Type": "audio/wav" },
				body: await wavOf(sound),
				// A little longer than the server waits, so that its own answer comes first.
				signal: AbortSignal.timeout(VISITOR_WAIT + 4_000),
			});
			const data = (await response.json().catch(() => ({}))) as { heard?: string; left?: number };
			if (gone) return;
			if (response.status === 429) return leave("limit", NONE_LEFT);
			if (!response.ok) return leave("failed", response.status === 504 ? NOT_CONNECTED : FAILED);
			open = { ...open, left: data.left };
			const result = hear(line, data.heard ?? "");
			if (result.verdict === "unclear") {
				return go("kept", "I couldn’t follow this recording well enough to say anything useful. That is often the microphone or the room. Listen back, or say it once more.");
			}
			hearing = result;
			go("compared");
		} catch (error) {
			if (gone) return;
			if (error instanceof LongRecording) go("kept", error.message);
			else leave("failed", FAILED);
		}
	}

	function settle(recalled: boolean): void {
		if (step !== "compared") return;
		player.pause();
		go("settled");
		onSettled(recalled);
	}

	function paintBars(values: number[], played = 0): void {
		element.querySelectorAll<HTMLElement>(".rc-bars i").forEach((bar, index) => {
			bar.style.setProperty("--loud", String(Math.min(1, Math.sqrt(values[index] ?? 0))));
			bar.classList.toggle("is-played", index < played * BARS);
		});
	}

	function sounds(): HTMLElement {
		const bars = make("span", "rc-bars");
		bars.setAttribute("aria-hidden", "true");
		bars.append(...Array.from({ length: BARS }, () => make("i")));
		return bars;
	}

	function playback(): HTMLElement {
		const row = make("div", "rc-row rc-playback");
		const play = make("button", "rc-round");
		play.type = "button";
		play.addEventListener("click", () => (player.paused ? void player.play() : player.pause()));
		row.append(play, sounds(), make("span", "rc-time"));
		return row;
	}
	function showPlaying(): void {
		const play = element.querySelector<HTMLElement>(".rc-round");
		if (!play || step === "recording") return;
		play.innerHTML = icon(player.paused ? "play" : "pause");
		play.setAttribute("aria-label", player.paused ? "Listen back" : "Pause");
		const at = player.currentTime;
		paintBars(barsOf(levels), seconds && !player.ended ? at / seconds : 0);
		const time = element.querySelector(".rc-time");
		if (time) time.textContent = clock(at && !player.ended ? at : seconds);
	}
	for (const event of ["play", "pause", "ended", "timeupdate"]) player.addEventListener(event, showPlaying);

	/** The line, with the words that were not heard marked. */
	function lineShown(): HTMLElement {
		const shown = make("p", "lp-answer-line rc-line");
		shown.lang = "pi";
		if (!hearing) {
			shown.textContent = line;
			return shown;
		}
		// The words come in the order of the line. What stands between them, such as a new line of a verse, is kept.
		const words = hearing.words.values();
		for (const piece of line.split(/([\s\p{Pd}\u2212]+)/u)) {
			const status = /\p{L}/u.test(piece) ? words.next().value?.status : undefined;
			shown.append(status === "unheard" || status === "other" ? make("mark", "", piece) : piece);
		}
		return shown;
	}
	/** Says what was heard. Whether that is what was said is for the learner to judge. */
	function told(): string {
		if (!hearing) return "Listen back and follow along. Did you say all of it?";
		const others = hearing.words.filter(({ status }) => status === "other");
		const missed = hearing.words.filter(({ status }) => status === "unheard").length;
		// Changed endings slip through in about half of the trials, and vowel length can't be judged at all.
		if (!others.length && !missed) return "I heard every word, as far as I can tell. I can miss a changed ending or a short vowel, so listen back for those.";
		const caught = hearing.words.filter(({ status }) => status === "heard").map(({ word }) => `“${bare(word)}”`);
		const notes = caught.length <= 2 && caught.length < others.length + missed ? [`I only heard ${caught.join(" and ")} as the line has it.`] : [];
		if (others.length <= 3) notes.push(...others.map(({ word, instead }) => `Where the line has “${bare(word)}”, I heard “${instead}”.`));
		else notes.push(`I heard something else in place of ${others.length} words.`);
		if (missed) notes.push(`I didn’t catch ${missed === 1 ? "one word" : `${missed} words`}.`);
		return `${notes.join(" ")} I can mishear, so listen back: did you say ${others.length + missed === 1 ? "it" : "them"}?`;
	}

	const readOpen = () =>
		fetch(ADDRESS)
			.then((response) => (response.ok ? (response.json() as Promise<Open>) : { open: false }))
			.catch(() => ({ open: false }))
			.then((answer) => {
				open = answer;
				// A recording is of no use without a check. One that is already made can still be compared.
				if (!sound && !mayAsk()) return leave("limit", open.open ? NONE_LEFT : "The check isn’t available just now.");
				if (step === "kept" && !gone) draw();
			});
	function checkOffer(): Node[] {
		const compare = button("Compare it myself", () => go("compared"), mayAsk() ? "" : "lp-btn-primary");
		if (!open.open) return [compare];
		const words = make("p", "lp-question-sub");
		if (!open.left) {
			words.textContent = "That’s all the checks for today. You can still compare it yourself.";
			return [compare, words];
		}
		const adult = saysAdult();
		words.textContent = `${SENT}${adult ? "" : ` ${FOR_ADULTS}`}${open.left <= 5 ? ` ${open.left} left today.` : ""}`;
		const send = () => {
			sayAdult();
			void check();
		};
		return [button(adult ? "Check it for me" : "I’m 18 or over, check it", send, "lp-btn-primary"), compare, words];
	}

	function draw(): void {
		element.dataset.step = step;
		const parts: Node[] = [];
		const say = make("p", "rc-note", note);
		say.setAttribute("role", "status");
		const row = (...nodes: Node[]) => {
			const node = make("div", "rc-row");
			node.append(...nodes);
			return node;
		};
		if (step === "ready" || step === "asking") {
			const adult = saysAdult();
			const start = button(adult ? "Say it aloud" : "I’m 18 or over, say it aloud", () => {
				sayAdult();
				void record();
			}, "lp-btn-primary", "mic");
			start.disabled = step === "asking";
			// Everything is said before the microphone opens.
			parts.push(make("p", "lp-question-sub", `You record yourself first, and nothing is sent until you ask for a check. ${SENT}${adult ? "" : ` ${FOR_ADULTS}`}`));
			parts.push(row(start, make("span", "lp-question-sub", step === "asking" ? "Waiting for the microphone…" : "")), say);
		} else if (step === "recording") {
			const stop = make("button", "rc-round is-recording");
			stop.type = "button";
			stop.setAttribute("aria-label", "Stop recording");
			stop.innerHTML = icon("stop");
			stop.addEventListener("click", () => void finish());
			const live = row(stop, sounds(), make("span", "rc-time", "0:00"));
			live.classList.add("rc-playback");
			parts.push(live, make("p", "lp-question-sub", "Listening. Say the line, then stop."));
		} else if (step === "kept") {
			const [first, ...others] = checkOffer();
			const buttons = [first, ...others.filter((node) => node instanceof HTMLButtonElement)];
			// What happens to the recording is said before the button that sends it.
			parts.push(playback(), say, ...others.filter((node) => !(node instanceof HTMLButtonElement)), row(...buttons, button("Record again", () => void record(), "", "mic")));
		} else if (step === "checking") {
			parts.push(playback(), make("p", "lp-question-sub rc-waiting", "Checking what you said. This takes a few seconds…"));
		} else if (step === "compared") {
			const heardAll = hearing?.verdict === "whole";
			const result = make("p", "rc-told", told());
			result.setAttribute("role", "status");
			parts.push(playback(), result, lineShown());
			parts.push(heardAll
				? row(button("Continue", () => settle(true), "lp-btn-primary"))
				: row(button("Yes, I said it all", () => settle(true)), button("No, I missed something", () => settle(false))));
		} else parts.push(playback());
		element.replaceChildren(...parts);
		showPlaying();
		// On a phone the panel can grow past the bottom of the question.
		if (step === "recording" || step === "kept" || step === "compared") element.scrollIntoView({ block: "nearest" });
	}

	draw();
	return { element, stop };
}

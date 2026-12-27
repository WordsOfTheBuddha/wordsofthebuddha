/**
 * Speaking an answer instead of typing it: record, stop, and the words appear
 * in the answer box, to correct and check like typed ones. It keeps its own
 * state in its own element, so a page that draws itself again only has to put
 * the element back.
 */
import { joinSpoken } from "./dictation";
import { FOR_ADULTS, SENT, sayAdult, saysAdult } from "./reciteLimit";
import { LongRecording, MAX_SECONDS, recordSound, wavOf } from "./reciteSound";
import { spokenText } from "./spokenText";

export type SpeakAnswer = {
	element: HTMLElement;
	/** Turns the microphone off and forgets the recording. Call it when the question goes away. */
	stop: () => void;
};

type Open = { open: boolean; signedIn?: boolean; unconfirmed?: boolean; left?: number };
type Step = "ready" | "asking" | "recording" | "writing" | "failed" | "filled";

const BARS = 24;
/** A little longer than the server waits, so that its own answer comes first. */
const MAX_WAIT = 80_000;
/** After this long, it says that it is still at work. */
const LONG_WAIT = 9_000;
const MIC = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/></svg>`;
const STOP = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/></svg>`;

// Each of these fits one row on a phone.
const BLOCKED = "Allow the microphone in the browser’s settings.";
const NO_MICROPHONE = "No microphone was found.";
const SILENT = "I can’t hear anything. Is the microphone on?";
const NO_WORDS = "I couldn’t make out any words. Try once more.";
const FAILED = "That didn’t work. Your recording is still here.";
const UNREADABLE = "That recording can’t be read. Say it once more.";
const OFFLINE = "Couldn’t connect. Your recording is still here.";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text) node.textContent = text;
	return node;
}
function button(text: string, run: () => void, kind = "", icon = ""): HTMLButtonElement {
	const node = make("button", `lp-btn lp-btn-small ${kind}`.trim());
	node.type = "button";
	node.innerHTML = icon;
	node.append(text);
	node.addEventListener("click", run);
	return node;
}
function link(text: string, href: string, className = "lp-link"): HTMLAnchorElement {
	const node = make("a", className, text);
	node.href = href;
	return node;
}

/** What the server said last, so that the next question doesn't have to wait for it. */
let open: Open | null = null;

export function createSpeakAnswer({
	seedId,
	passage,
	box,
}: {
	seedId: string;
	/** The whole passage that the line belongs to, for its spelling. */
	passage: string;
	/** The box to fill. It is looked up each time, because the page draws it again. */
	box: () => HTMLTextAreaElement | null | undefined;
}): SpeakAnswer {
	const address = `/api/learning/recite?passage=${encodeURIComponent(seedId)}`;
	const element = make("section", "sa");
	element.setAttribute("aria-label", "Speak your answer");
	let step: Step = "ready";
	let running: { stop: () => Promise<Blob> } | null = null;
	let sound: Blob | null = null;
	let levels: number[] = [];
	let began = 0;
	let limit = 0;
	let note = "";
	/** The box before and after the last recording, to take it back while nothing else has changed. */
	let added: { before: string; after: string } | null = null;
	let gone = false;
	/** Whether a button here was in use, so that the next one takes over from the keyboard. */
	let inUse = false;

	const go = (next: Step, message = "") => {
		step = next;
		note = message;
		draw();
	};

	function stop(): void {
		gone = true;
		document.removeEventListener("visibilitychange", lookAgain);
		window.clearTimeout(limit);
		void running?.stop();
		running = null;
		sound = null;
	}

	function put(text: string): void {
		const field = box();
		if (!field) return;
		field.value = text;
		field.scrollTop = field.scrollHeight;
		// The page keeps the answer and its check button in step on input.
		field.dispatchEvent(new Event("input", { bubbles: true }));
	}

	async function record(): Promise<void> {
		if (step === "asking" || step === "recording" || step === "writing") return;
		sound = null;
		levels = [];
		go("asking");
		try {
			const started = await recordSound(hearLevel);
			if (gone) return void started.stop();
			running = started;
		} catch (error) {
			if (gone) return;
			const refused = error instanceof DOMException && error.name === "NotAllowedError";
			return go("ready", refused ? BLOCKED : NO_MICROPHONE);
		}
		began = performance.now();
		limit = window.setTimeout(finish, MAX_SECONDS * 1000 - 500);
		go("recording");
	}

	function hearLevel(level: number): void {
		if (step !== "recording") return;
		levels.push(level);
		const recent = levels.slice(-BARS * 3);
		const shown = [...Array(BARS * 3 - recent.length).fill(0), ...recent];
		element.querySelectorAll<HTMLElement>(".sa-bars i").forEach((bar, at) => {
			bar.style.setProperty("--loud", String(Math.min(1, Math.sqrt(Math.max(...shown.slice(at * 3, at * 3 + 3))))));
		});
		const time = element.querySelector(".sa-time");
		if (time) time.textContent = clock((performance.now() - began) / 1000);
	}

	/** Ends the recording. Only a finished one is sent. */
	async function end(): Promise<Blob | null> {
		const stopping = running;
		running = null;
		window.clearTimeout(limit);
		return stopping ? stopping.stop() : null;
	}
	async function finish(): Promise<void> {
		if (!running) return;
		const silent = Math.max(0, ...levels) < 0.02;
		const recorded = await end();
		if (gone) return;
		if (silent) return go("ready", SILENT);
		sound = recorded;
		await write();
	}
	async function cancel(): Promise<void> {
		await end();
		if (!gone) go("ready");
	}

	async function write(): Promise<void> {
		if (!sound || step === "writing") return;
		go("writing", "Turning your words into text…");
		const slow = window.setTimeout(() => {
			if (step === "writing" && !gone) go("writing", "Still turning your words into text…");
		}, LONG_WAIT);
		try {
			const body = await wavOf(sound).catch((error) => {
				throw error instanceof LongRecording ? error : new Error(UNREADABLE);
			});
			if (gone) return;
			const response = await fetch(address, {
				method: "POST",
				headers: { "Content-Type": "audio/wav" },
				body,
				signal: AbortSignal.timeout(MAX_WAIT),
			}).catch((error) => {
				throw new Error(error?.name === "TimeoutError" ? FAILED : OFFLINE);
			});
			const data = (await response.json().catch(() => ({}))) as { heard?: string; left?: number; error?: string };
			if (gone) return;
			if (response.status === 401 || response.status === 429) {
				// What is shown in place of the microphone says why.
				open = { open: true, signedIn: response.status === 429, left: 0 };
				return go("ready");
			}
			if (!response.ok) return go("failed", data.error ?? FAILED);
			open = { open: true, signedIn: true, left: data.left };
			sound = null;
			fill(spokenText(passage, data.heard ?? ""));
		} catch (error) {
			if (gone) return;
			const message = (error as Error).message;
			// Sending the same sound again would not help with these two.
			go(error instanceof LongRecording || message === UNREADABLE ? "ready" : "failed", message);
		} finally {
			window.clearTimeout(slow);
		}
	}

	/** What was heard goes after what is already there, so nothing typed is lost. */
	function fill(text: string): void {
		const field = box();
		if (!field) return;
		if (!text) return go("ready", NO_WORDS);
		const before = field.value;
		added = { before, after: joinSpoken(before, text) };
		put(added.after);
		go("filled", "Here’s what I heard. Edit anything that’s off.");
		// Once it is changed by hand, there is nothing left to take back.
		field.addEventListener("input", () => {
			if (step === "filled" && !gone) go("ready");
		}, { once: true });
	}
	function undo(): void {
		if (added && box()?.value === added.after) put(added.before);
		added = null;
		go("ready");
	}

	const readOpen = () =>
		fetch(address)
			.then((response) => (response.ok ? (response.json() as Promise<Open>) : { open: false }))
			.catch(() => ({ open: false }))
			.then((answer) => {
				open = answer;
				if (!gone && (step === "ready" || step === "filled")) draw();
			});
	/** Back from signing in or confirming the address, in another tab. */
	const lookAgain = () => {
		if (!document.hidden && open?.open && !open.signedIn) void readOpen();
	};
	document.addEventListener("visibilitychange", lookAgain);

	const quiet = (...content: (Node | string)[]) => {
		const node = make("p", "lp-question-sub");
		node.append(...content);
		return node;
	};
	const row = (...nodes: Node[]) => {
		const node = make("div", "sa-row");
		node.append(...nodes);
		return node;
	};
	const status = () => {
		const node = make("p", `sa-note${step === "writing" ? " sa-waiting" : ""}`, note);
		node.setAttribute("role", "status");
		return node;
	};
	const aboutRecordings = () => {
		const node = link("About recordings", "/privacy#recordings");
		node.target = "_blank";
		node.rel = "noopener";
		return node;
	};

	/** Why there is no microphone here, or null when there is one. An empty list shows nothing at all. */
	function closed(): Node[] | null {
		// Until the server has answered, and where recording is off, there is just the box.
		if (!open?.open) return [];
		if (open.unconfirmed) return [quiet("Confirm your email address to speak your answer.")];
		if (!open.signedIn) {
			// In this tab: the page brings them back to this question, with what they typed.
			const signIn = link("Sign in", `/signin?returnTo=${encodeURIComponent(location.pathname + location.search)}`, "lp-btn lp-btn-small");
			return [row(quiet("Speaking is for signed-in learners."), signIn)];
		}
		if (!open.left) return [quiet("No recordings left for today. You can still type.")];
		return null;
	}

	function parts(): Node[] {
		if (step === "asking") return [quiet("Waiting for the microphone…")];
		if (step === "recording") {
			const done = make("button", "sa-stop");
			done.type = "button";
			done.setAttribute("aria-label", "Stop, and write it down");
			done.innerHTML = STOP;
			done.addEventListener("click", () => void finish());
			const bars = make("span", "sa-bars");
			bars.setAttribute("aria-hidden", "true");
			bars.append(...Array.from({ length: BARS }, () => make("i")));
			const live = row(done, bars, make("span", "sa-time", "0:00"), button("Cancel", () => void cancel()));
			live.classList.add("is-live");
			return [live, quiet("Listening. Press stop when you’re done.")];
		}
		if (step === "writing") return [status()];
		const no = closed();
		if (step === "failed" && !no) return [status(), row(button("Try again", () => void write(), "lp-btn-primary"), button("Say it again", () => void record(), "", MIC))];
		if (no) return note && no.length ? [status(), ...no] : no;
		const adult = saysAdult();
		const speak = button(adult ? (step === "filled" ? "Add more" : "Speak your answer") : "I’m 18 or over, speak my answer", () => {
			sayAdult();
			void record();
		}, "", MIC);
		if (step === "filled") return [status(), row(speak, button("Undo", undo))];
		// The first time, it is said where the recording goes before the microphone opens.
		if (!adult) return [status(), quiet("You can also speak your answer. ", SENT, ` ${FOR_ADULTS} `, aboutRecordings()), row(speak)];
		return [status(), row(speak, quiet("Google’s Gemini writes it down. ", aboutRecordings()))];
	}

	function draw(): void {
		if (element.contains(document.activeElement)) inUse = true;
		else if (document.activeElement !== document.body) inUse = false;
		element.dataset.step = step;
		element.replaceChildren(...parts());
		element.hidden = !element.childElementCount;
		if (inUse || step === "recording") element.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
		// On a phone the row can grow past the bottom of the question.
		if (step !== "ready" && element.isConnected) element.scrollIntoView({ block: "nearest" });
	}

	draw();
	// Asked again for each question, because someone may have signed in, or used some up, elsewhere.
	void readOpen();
	return { element, stop };
}

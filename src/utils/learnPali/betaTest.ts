/**
 * The beta test on a tester's copy of the course: the recording, the rating and the way out.
 * The server sends this page only to someone who has agreed to it, at /pilot.
 */
import type { Visit } from "./betaRecord";
import { savedPrefix } from "./tester";
import { addTime, follow, goesOn, newVisit, type Shown } from "./betaVisit";

const API = "/api/learning/beta";
const VISIT_KEY = `${savedPrefix}visit-v1`;
const UNSENT_KEY = `${savedPrefix}unsent-v1`;
const LOOK_MS = 5_000;
const SEND_MS = 60_000;

function read<T>(store: () => Storage, key: string): T | null {
	try {
		return JSON.parse(store().getItem(key) ?? "null") as T | null;
	} catch {
		return null;
	}
}
function write(store: () => Storage, key: string, value: unknown): void {
	try {
		if (value === null) store().removeItem(key);
		else store().setItem(key, JSON.stringify(value));
	} catch {
		/* Storage is blocked. It works for this page view. */
	}
}
const device = () => localStorage;
const tab = () => sessionStorage;

const deviceKind = (): Visit["device"] =>
	!matchMedia("(pointer: coarse)").matches ? "computer" : Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";

const dateOf = (at: number) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "long" });

/** Gives back what to call whenever the page has changed. */
export function startBeta(box: HTMLElement, shown: () => Shown): () => void {
	const { code, until: untilText, ask, version = "" } = box.dataset;
	const until = Number(untilText);
	if (!code || !until) return () => {};
	let said = { score: box.dataset.score ?? "", note: box.dataset.note ?? "" };

	let stop: (() => void) | null = null;
	let look = () => {};

	/** The server then shows what comes after the test. */
	const leavePage = () => location.assign(`/pilot/${code}`);

	const post = (body: Record<string, unknown>, isLast = false) =>
		fetch(API, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ code, ...body }),
			keepalive: isLast,
		});

	/* ---------- what it shows ---------- */

	const button = (act: string, label: string, kind = "") => `<button type="button" class="lp-btn lp-btn-small ${kind}" data-beta="${act}">${label}</button>`;

	function draw(html: string, isCard = true): void {
		box.classList.toggle("is-card", isCard);
		box.innerHTML = html;
		box.hidden = false;
	}

	function showLine(thanks = ""): void {
		draw(`
			<p role="status">${thanks || `You’re testing this course until ${dateOf(until)}.`}</p>
			<p class="lp-beta-row"><button type="button" data-beta="ask">Rate the course</button><button type="button" data-report-issue-open>Report an error (public)</button><button type="button" data-beta="options">Stop</button></p>`, false);
	}

	function showRating(): void {
		const scores = Array.from({ length: 11 }, (_, score) => `<label><input type="radio" name="score" value="${score}" ${said.score === String(score) ? "checked" : ""} required /><span>${score}</span></label>`);
		draw(`
			<form>
				<fieldset class="lp-rate">
					<legend>How likely are you to recommend this course to a friend?</legend>
					<div>${scores.join("")}</div>
					<p class="lp-rate-ends"><span>Not at all likely</span><span>Extremely likely</span></p>
				</fieldset>
				<label for="lp-rate-note">Anything you’d like to add? (optional)</label>
				<textarea id="lp-rate-note" name="note" rows="3" maxlength="2000"></textarea>
				<p>Only we see this. You can change it later.</p>
				<p class="lp-beta-row"><button class="lp-btn lp-btn-small lp-btn-primary">Send</button>${button("skip", "Not now")}</p>
				<p class="lp-beta-said" role="status"></p>
			</form>`);
		box.querySelector("textarea")!.value = said.note;
	}

	const showOptions = () =>
		draw(`
			<h2>Stop testing?</h2>
			<p>The course then closes for you, because this test only works with recording. You can come back until ${dateOf(until)}, unless you delete your records.</p>
			<p class="lp-beta-row">${button("leave", "Stop testing")}${button("delete", "Stop, and delete my records and progress")}${button("back", "Go on testing")}</p>
			<p class="lp-beta-said" role="status"></p>`);

	const say = (text: string) => {
		const line = box.querySelector(".lp-beta-said");
		if (line) line.textContent = text;
	};

	/* ---------- recording ---------- */

	function record(): void {
		if (stop) return;
		const before = read<Visit>(tab, VISIT_KEY);
		const visit = before && goesOn(before, Date.now()) ? before : newVisit(Date.now(), { device: deviceKind(), version });
		const unsent = read<Record<string, Visit>>(device, UNSENT_KEY) ?? {};
		const see = follow(visit);
		let lookedAt = Date.now();
		let touchedAt = Date.now();
		let sentAt = Date.now();
		let sentSeq = 0;
		let sending = false;
		const ending = new AbortController();

		const end = () => {
			ending.abort();
			window.clearInterval(timer);
			write(tab, VISIT_KEY, null);
			write(device, UNSENT_KEY, null);
			stop = null;
			look = () => {};
		};

		const sendOne = async (one: Visit, isLast = false) => {
			const { seq } = one;
			const response = await post({ action: "visit", visit: one }, isLast);
			if (response.status === 410 || response.status === 404) {
				// Stopped on another device, deleted, or over.
				end();
				leavePage();
				return;
			}
			// A visit the server can't take will not fit later either.
			if (!response.ok && response.status !== 400 && response.status !== 413) return;
			if (one === visit) sentSeq = seq;
			if (one !== visit || visit.seq === seq) delete unsent[one.id];
			write(device, UNSENT_KEY, unsent);
		};

		const send = async (isLast = false) => {
			if ((sending && !isLast) || visit.seq === sentSeq) return;
			sending = true;
			sentAt = Date.now();
			unsent[visit.id] = visit;
			write(device, UNSENT_KEY, unsent);
			await sendOne(visit, isLast).catch(() => undefined);
			sending = false;
		};

		look = () => {
			if (see(shown(), Date.now())) void send();
		};

		const tick = () => {
			const now = Date.now();
			// Nobody is taken out of a lesson halfway.
			if (now >= until && !shown().session) {
				end();
				leavePage();
				return;
			}
			// After a long break, the next look begins a new visit.
			if (!goesOn(visit, now)) {
				if (document.hidden || now - touchedAt > LOOK_MS) {
					lookedAt = now;
					return;
				}
				void send().finally(() => {
					if (!stop) return;
					end();
					record();
				});
				return;
			}
			look();
			addTime(visit, { now, since: lookedAt, touchedAt, isVisible: !document.hidden });
			lookedAt = now;
			write(tab, VISIT_KEY, visit);
			if (now - sentAt > SEND_MS) void send();
		};
		const timer = window.setInterval(tick, LOOK_MS);
		const { signal } = ending;
		for (const type of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"]) {
			window.addEventListener(type, () => (touchedAt = Date.now()), { signal, passive: true, capture: true });
		}
		document.addEventListener("visibilitychange", () => {
			if (!document.hidden) {
				lookedAt = Date.now();
				return;
			}
			look();
			write(tab, VISIT_KEY, visit);
			void send(true);
		}, { signal });
		const noteError = (what: unknown, where = "") => {
			const message = `${what instanceof Error ? `${what.name}: ${what.message}` : String(what)}${where}`.slice(0, 300);
			if (visit.errors.length >= 10 || visit.errors.includes(message)) return;
			visit.errors.push(message);
			visit.seq += 1;
		};
		window.addEventListener("error", (event) => {
			// Browsers report this when a resize takes two frames. Nothing is wrong then.
			if (event.message?.startsWith("ResizeObserver loop")) return;
			noteError(event.error ?? event.message, event.filename ? ` (${event.filename.split("/").pop()}:${event.lineno})` : "");
		}, { signal });
		window.addEventListener("unhandledrejection", ({ reason }) => noteError(reason), { signal });

		stop = end;
		// What an earlier visit couldn't send.
		for (const old of Object.values(unsent)) if (old.id !== visit.id) void sendOne(old).catch(() => undefined);
		look();
		void send();
	}

	/* ---------- what the person does ---------- */

	const failed = "That didn’t work. Please try again.";

	async function rate(score: number | null, note = ""): Promise<void> {
		const response = await post({ action: "rate", score, note }).catch(() => null);
		if (!response?.ok) return say(failed);
		if (score !== null) said = { score: String(score), note };
		showLine(score === null ? "" : "Thank you. That helps us see whether the course is useful.");
	}

	async function act(action: string): Promise<void> {
		if (action === "ask") return showRating();
		if (action === "options") return showOptions();
		if (action === "back") return showLine();
		// Someone who already answered keeps what they said.
		if (action === "skip") return said.score ? showLine() : rate(null);
		const response = await post({ action }).catch(() => null);
		// An invitation that is gone has nothing left to stop or delete.
		if (!response || (!response.ok && response.status !== 404)) return say(failed);
		stop?.();
		if (action === "delete") {
			for (const store of [device, tab]) {
				try {
					for (const key of Object.keys(store())) if (key.startsWith(savedPrefix)) store().removeItem(key);
				} catch {
					/* Storage is blocked, so nothing was saved. */
				}
			}
			location.assign("/pilot?deleted");
			return;
		}
		leavePage();
	}

	box.addEventListener("click", (event) => {
		const pressed = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-beta]");
		if (!pressed?.dataset.beta) return;
		pressed.disabled = true;
		void act(pressed.dataset.beta).finally(() => (pressed.disabled = false));
	});
	box.addEventListener("submit", (event) => {
		event.preventDefault();
		const form = new FormData(event.target as HTMLFormElement);
		void rate(Number(form.get("score")), String(form.get("note") ?? "").trim());
	});

	if (ask !== undefined) showRating();
	else showLine();
	record();
	return () => look();
}

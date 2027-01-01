/** The beta test on the course page: the invitation, and the recording after someone agrees to it. */
import { isCode, type Visit } from "./betaRecord";
import { addTime, follow, goesOn, newVisit, type Shown } from "./betaVisit";

const API = "/api/learning/beta";
const KEY = "learn-beta-v1";
const VISIT_KEY = "learn-beta-visit-v1";
const UNSENT_KEY = "learn-beta-unsent-v1";
const LOOK_MS = 5_000;
const SEND_MS = 60_000;

type Kept = {
	code: string;
	/** Undefined until the person chooses. Without a yes, nothing is recorded. */
	agreed?: boolean;
	until?: number | null;
};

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

/** Starts the beta on this page, if this browser was invited. Gives back what to call whenever the page has changed. */
export function startBeta(box: HTMLElement, shown: () => Shown): () => void {
	const url = new URL(location.href);
	const linked = url.searchParams.get("beta");
	if (linked !== null) {
		// The link is personal, so it doesn't stay in the address that someone may share.
		url.searchParams.delete("beta");
		history.replaceState(history.state, "", url);
	}
	let kept = read<Kept>(device, KEY);
	if (isCode(linked) && (kept?.code !== linked || !kept.agreed)) kept = { code: linked };
	if (!kept || !isCode(kept.code)) return () => {};
	const me = kept;
	const keep = () => write(device, KEY, me);

	let stop: (() => void) | null = null;
	let look = () => {};

	const post = (body: Record<string, unknown>, isLast = false) =>
		fetch(API, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ code: me.code, ...body }),
			keepalive: isLast,
		});

	/* ---------- what it shows ---------- */

	const button = (act: string, label: string, kind = "") => `<button type="button" class="lp-btn lp-btn-small ${kind}" data-beta="${act}">${label}</button>`;

	function draw(html: string, isCard = true): void {
		box.classList.toggle("is-card", isCard);
		box.innerHTML = html;
		box.hidden = false;
	}

	function showInvitation(): void {
		draw(`
			<h2>Help test this course</h2>
			<p>You’re invited to a two-week test. Taking part means agreeing that we record how you use the course, to see what works and what doesn’t:</p>
			<ul>
				<li>the days you open it, and how long you are active</li>
				<li>the lessons and recalls you start and finish, and how your answers go: right, with a hint, or wrong</li>
				<li>errors on the page, and whether you use a phone, a tablet or a computer</li>
			</ul>
			<p>We don’t record what you type or say in an answer. The records are kept under the name you were invited by, and aren’t public. They’re deleted 60 days after your test ends, and you can stop or delete them sooner.</p>
			<p>The test is for people aged 18 or over. The course works the same if you don’t join. <a href="/privacy#course-test">Privacy</a></p>
			<p class="lp-beta-row">${button("join", "Agree and join")}${button("decline", "No thanks")}</p>
			<p class="lp-beta-said" role="status"></p>`);
	}

	function showLine(said = ""): void {
		const over = !me.until || Date.now() >= me.until;
		draw(`
			<p role="status">${said || (over ? "The test has ended. Thank you for your help." : `You’re testing this course until ${dateOf(me.until!)}.`)}</p>
			<p class="lp-beta-row"><button type="button" data-report-issue-open>Give feedback (public)</button><button type="button" data-beta="${over ? "hide" : "options"}">${over ? "Close" : "Stop"}</button></p>`, false);
	}

	const showOptions = () =>
		draw(`
			<h2>Stop testing?</h2>
			<p>Your progress in the course stays either way.</p>
			<p class="lp-beta-row">${button("leave", "Stop recording")}${button("delete", "Stop, and delete my records")}${button("back", "Go on testing")}</p>
			<p class="lp-beta-said" role="status"></p>`);

	const say = (text: string) => {
		const line = box.querySelector(".lp-beta-said");
		if (line) line.textContent = text;
	};

	/* ---------- recording, only after a yes ---------- */

	function record(): void {
		if (stop || !me.agreed || !me.until || Date.now() >= me.until) return;
		const before = read<Visit>(tab, VISIT_KEY);
		const visit = before && goesOn(before, Date.now()) ? before : newVisit(Date.now(), { device: deviceKind(), version: box.dataset.version ?? "" });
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
				end();
				// Stopped on another device, deleted, or over.
				if (Date.now() < (me.until ?? 0)) {
					me.agreed = false;
					box.hidden = true;
				} else showLine();
				keep();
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
			if (now >= (me.until ?? 0)) {
				void send().finally(() => {
					if (stop) end();
					showLine();
				});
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
		const failed = (what: unknown, where = "") => {
			const message = `${what instanceof Error ? `${what.name}: ${what.message}` : String(what)}${where}`.slice(0, 300);
			if (visit.errors.length >= 10 || visit.errors.includes(message)) return;
			visit.errors.push(message);
			visit.seq += 1;
		};
		window.addEventListener("error", (event) => {
			// Browsers report this when a resize takes two frames. Nothing is wrong then.
			if (event.message?.startsWith("ResizeObserver loop")) return;
			failed(event.error ?? event.message, event.filename ? ` (${event.filename.split("/").pop()}:${event.lineno})` : "");
		}, { signal });
		window.addEventListener("unhandledrejection", ({ reason }) => failed(reason), { signal });

		stop = end;
		// What an earlier visit couldn't send.
		for (const old of Object.values(unsent)) if (old.id !== visit.id) void sendOne(old).catch(() => undefined);
		look();
		void send();
	}

	/* ---------- what the person does ---------- */

	async function act(action: string): Promise<void> {
		if (action === "options") return showOptions();
		if (action === "back") return showLine();
		if (action === "hide" || action === "decline") {
			if (action === "decline") me.agreed = false;
			else me.code = "";
			keep();
			box.hidden = true;
			return;
		}
		const response = await post({ action }).catch(() => null);
		// An invitation that is gone has nothing left to stop or delete.
		if (!response || (!response.ok && !(response.status === 404 && action !== "join"))) {
			say(response?.status === 404 ? "This invitation isn’t in use any more." : "That didn’t work. Please try again.");
			return;
		}
		if (action === "join") {
			me.agreed = true;
			me.until = ((await response.json()) as { until: number }).until;
			keep();
			showLine(Date.now() < me.until ? `Thank you. You’re testing this course until ${dateOf(me.until)}.` : "");
			record();
			return;
		}
		stop?.();
		me.agreed = false;
		keep();
		draw(`<p role="status">${action === "delete" ? "Your records are deleted." : "Recording has stopped."} Thank you for your help.</p>`, false);
	}

	box.addEventListener("click", (event) => {
		const pressed = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-beta]");
		if (!pressed?.dataset.beta) return;
		pressed.disabled = true;
		void act(pressed.dataset.beta).finally(() => (pressed.disabled = false));
	});

	if (me.agreed) {
		showLine();
		record();
	} else if (me.agreed === undefined) {
		// Only an invitation that is in use is shown.
		void fetch(`${API}?code=${encodeURIComponent(me.code)}`)
			.then((response) => {
				if (!response.ok) return;
				keep();
				showInvitation();
			})
			.catch(() => undefined);
	}
	return () => look();
}

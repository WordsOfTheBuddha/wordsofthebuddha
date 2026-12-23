/** The film on the course homepage, its lesson, the carousel and the five causes. */
type Row = [name: string, passages: [string, number][]];
const LINE = "saṅkhittena pañcupādānakkhandhā dukkhā", MEANING = "“In summary, the five aggregates of clinging are suffering.”";
const WHEN: Record<number, string> = { 0: "Day 1", 6.3: "Day 2", 12.3: "Day 3", 18.3: "Day 4", 24.3: "Day 5", 30.2: "Days 6 to 8", 39.3: "Day 9" };
const s = (from: number, task: string, body: string) => `<section data-from="${from}"><p class="bh-task">${WHEN[from] ? `<b>${WHEN[from]}</b>` : ""}${task}</p>${body}</section>`;
const done = (at: number, text: string) => `<p class="bh-done" data-at="${at}">${text}</p>`;
const typed = (a: number, b: number, text: string) => `<p class="bh-typed" data-type="${a} ${b}">${text}</p>`;
const pick = (text: string, at?: number) => `<li${at ? ` data-at="${at}"` : ""}>${text}</li>`;
const TRUTHS: Row[] = [["Suffering", [["SN 56.11", 0], ["SN 22.59", 46.4], ["SN 36.6", 47.2]]], ["Its arising", [["SN 56.11", 48], ["SN 42.11", 48.8], ["SN 12.52", 49.6]]], ["Its cessation", [["SN 56.11", 50.4], ["AN 3.55", 51.2], ["SN 22.22", 51.8]]], ["The path", [["SN 56.11", 52.3], ["SN 45.2", 52.8], ["MN 19", 53.3]]]];
/** Thirty days of practice. Six are done by then, and the rest fill in as more passages are learned. */
const MONTH = `<p class="bh-month">${Array.from({ length: 30 }, (_, i) => `<i data-at="${i < 6 ? 0 : (45.9 + (i - 5) * 0.19).toFixed(2)}"></i>`).join("")}</p>`;
const W = LINE.split(" ");
const LESSON = [
	s(0, "Put the line in order", `<p>${MEANING}</p><p class="bh-slots" lang="pi"><span data-at="1.1">${W[0]}</span><span data-at="2">${W[1]}</span><span data-at="2.9">${W[2]}</span></p><p class="bh-tiles" lang="pi"><span data-at="2.9">${W[2]}</span><span data-at="1.1">${W[0]}</span><span data-at="2">${W[1]}</span></p>${done(3.6, "Correct")}`),
	s(6.3, "Recall it from memory", `<p>${MEANING}</p>${typed(7, 9.8, LINE)}${done(10.2, "Clear recall")}`),
	s(12.3, "Read a new line", `<p class="bh-line" lang="pi">yampicchaṁ na labhati tampi dukkhaṁ</p><ul><li class="bh-miss" data-at="13.9">Losing the loved is suffering</li>${pick("Not getting one’s wish is suffering", 15.7)}${pick("Getting one’s wish is happiness")}</ul><p class="bh-again" data-at="14.1" data-until="15.7">Not quite. Look again.</p>${done(16.1, "Correct")}`),
	s(18.3, "Say it in your own words", `<p>What does the Buddha sum up as suffering?</p>${typed(19, 22, "Body, feeling, perception, choices and consciousness, when I hold on to them as mine.")}${done(22.5, "Clearly explained")}`),
	s(24.3, "Find it in daily life", `<p>A harsh remark keeps replaying in your mind. Where does the hurt come from?</p><ul>${pick("From the words alone")}${pick("From holding on to it as “me”", 26.7)}${pick("From not answering back")}</ul>${done(27.1, "Correct")}`),
	s(30.2, "No practice", `<p class="bh-line bh-fade" lang="pi">${W.map((w, i) => `<span data-at="${30.9 + i * 0.8}">${w}</span>`).join(" ")}</p><p class="bh-wait" data-at="31.2">Without practice, the words fade.</p><p class="bh-wait bh-harm" data-at="33.6">Elephants enter the untended grove and eat its fruit.</p>`),
	s(39.3, "Recall it again", `<p>${MEANING}</p>${typed(39.9, 42, LINE)}${done(42.3, "Clear recall")}`),
	s(45.6, "In time, twelve passages", `${MONTH}<dl>${TRUTHS.map(([n, p]) => `<div><dt>${n}</dt>${p.map(([r, at]) => `<dd data-at="${at}">${r}</dd>`).join("")}</div>`).join("")}</dl>${done(50.6, "A hall, for 30 days of practice")}`),
	s(54.2, "All four truths, in your own words", `<ul>${TRUTHS.map(([n], i) => `<li data-at="${54.4 + i * 0.25}">${n}</li>`).join("")}</ul>${done(55.4, "The Buddha teaching, carved in stone")}`),
	s(57.4, "By heart", `<p class="bh-line" lang="pi">${LINE}</p><p>${MEANING}</p>`),
].join("");
/** Each day of the calendar: when it begins, and when its practice is finished. No finish means a day missed, and the last few are still to come. */
const DAYS: [from: number, done?: number][] = [[0, 3.6], [6.3, 10.2], [12.3, 16.1], [18.3, 22.5], [24.3, 27.1], [30.2], [31.4], [32.6], [39.3, 42.3], [45.6], ...Array.from({ length: 4 }, (): [number] => [Infinity])];
const ICON = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z"/></svg>' };
/** The film runs this much faster than the times written above. */
const SPEED = 1.55;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

for (const film of document.querySelectorAll<HTMLElement>("[data-bh-film]")) {
	const video = film.querySelector("video")!, play = film.querySelector<HTMLButtonElement>("[data-play]")!, cal = film.querySelector(".bh-cal")!, box = film.querySelector(".bh-screens")!;
	box.innerHTML = LESSON;
	cal.innerHTML = DAYS.map((_, i) => `<li>${i + 1}</li>`).join("");
	const days = [...cal.children], screens = [...box.querySelectorAll<HTMLElement>("[data-from]")], parts = [...box.querySelectorAll<HTMLElement>("[data-at]")];
	// Not a <span>: the site's layout deletes empty ones once the page is idle.
	const lines = [...box.querySelectorAll<HTMLElement>("[data-type]")].map((el) => { const text = el.textContent ?? ""; const [a, b] = (el.dataset.type ?? "").split(" ").map(Number); el.innerHTML = "<b></b><i></i>"; return { el, text, a, b, shown: -1 }; });
	const show = () => {
		const t = video.currentTime * SPEED;
		const now = screens.filter((el) => Number(el.dataset.from) <= t).pop();
		for (const el of screens) el.classList.toggle("is-now", el === now);
		for (const el of parts) el.classList.toggle("is-on", Number(el.dataset.at) <= t && t < Number(el.dataset.until ?? Infinity));
		film.classList.toggle("is-late", t >= 45.6);
		film.classList.toggle("is-whole", t >= 59.6);
		const today = DAYS.filter(([from]) => from <= t).length - 1;
		days.forEach((day, i) => {
			const end = DAYS[i][1];
			day.classList.toggle("is-today", i === today);
			day.classList.toggle("is-did", end !== undefined && end <= t);
			day.classList.toggle("is-missed", end === undefined && i < 8 && DAYS[i][0] <= t);
		});
		for (const line of lines) {
			const n = Math.round(line.text.length * Math.min(1, Math.max(0, (t - line.a) / (line.b - line.a))));
			if (n === line.shown) continue;
			line.shown = n;
			line.el.children[0].textContent = line.text.slice(0, n);
			line.el.children[1].textContent = line.text.slice(n);
		}
	};
	const label = () => {
		film.classList.toggle("is-over", video.ended); play.innerHTML = video.paused ? ICON.play : ICON.pause; play.setAttribute("aria-label", video.ended ? "Play again" : video.paused ? "Play" : "Pause"); };
	let frame = 0;
	const run = () => { cancelAnimationFrame(frame); if (!video.paused) frame = requestAnimationFrame(run); show(); };
	video.muted = true;
	video.addEventListener("play", () => { label(); run(); });
	video.addEventListener("pause", label);
	// It plays once and rests on the map, until someone asks for it again.
	video.addEventListener("ended", () => { show(); label(); });
	video.addEventListener("seeked", show);
	video.addEventListener("timeupdate", run);
	const shape = innerWidth < 700 ? "tall" : "wide";
	video.poster = `/images/learn-pali/home/film-${shape}.webp?v=8`;
	const load = () => { if (!video.src) video.src = `/images/learn-pali/home/film-${shape}.mp4?v=8`; };
	const start = () => { load(); video.play().catch(label); };
	let chosen = false;
	play.addEventListener("click", () => { chosen = true; if (video.paused) start(); else video.pause(); });
	label(); show();
	if (!still) new IntersectionObserver(([entry]) => { if (chosen || video.ended) return; if (entry.isIntersecting) start(); else video.pause(); }, { threshold: 0.25 }).observe(video);
}

const track = document.querySelector<HTMLElement>(".bh-track")!, slides = [...track.children] as HTMLElement[], dots = document.querySelector(".bh-dots")!;
const arrows = [...document.querySelectorAll<HTMLButtonElement>("[data-go]")];
let at = 0;
const go = (i: number) => {
	const slide = slides[Math.max(0, Math.min(slides.length - 1, i))];
	track.scrollTo({ left: slide.offsetLeft + slide.offsetWidth / 2 - track.offsetLeft - track.clientWidth / 2, behavior: still ? "auto" : "smooth" });
};
dots.innerHTML = slides.map((_, i) => `<button type="button" aria-label="Account ${i + 1} of ${slides.length}"><i></i></button>`).join("");
const mark = () => {
	const middle = track.getBoundingClientRect().left + track.clientWidth / 2;
	const far = slides.map((el) => { const r = el.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - middle); });
	at = far.indexOf(Math.min(...far));
	[...dots.children].forEach((d, i) => (i === at ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current")));
	for (const a of arrows) a.disabled = !slides[at + Number(a.dataset.go)];
};
[...dots.children].forEach((d, i) => d.addEventListener("click", () => go(i)));
for (const a of arrows) a.addEventListener("click", () => go(at + Number(a.dataset.go)));
track.addEventListener("scroll", mark, { passive: true });
mark();

const tabs = [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")], streams = [...document.querySelectorAll(".bh-join path")];
const choose = (n: number) => tabs.forEach((tab, i) => {
	tab.setAttribute("aria-selected", String(i === n));
	tab.tabIndex = i === n ? 0 : -1;
	document.getElementById(`p${i}`)!.inert = i !== n;
	streams[i].classList.toggle("is-on", i === n);
});
tabs.forEach((tab, i) => {
	tab.addEventListener("click", () => choose(i));
	tab.addEventListener("keydown", (e) => {
		const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
		if (!step) return;
		const next = (i + step + tabs.length) % tabs.length;
		choose(next);
		tabs[next].focus();
	});
});

/** Hearing: each word opens its meaning, and the whole line follows once all have been opened. */
const hearing = document.querySelector<HTMLElement>("[data-bh-hear]");
if (hearing) {
	const words = [...hearing.querySelectorAll<HTMLButtonElement>("[data-sense]")], sense = hearing.querySelector(".bh-answer")!;
	for (const word of words) word.addEventListener("click", () => {
		for (const other of words) other.setAttribute("aria-pressed", String(other === word));
		word.classList.add("is-seen");
		sense.textContent = word.dataset.sense ?? "";
		if (words.every((each) => each.classList.contains("is-seen"))) hearing.querySelector<HTMLElement>("[data-bh-whole]")!.hidden = false;
	});
}

/** Teaching: the visitor writes a line, or not, then ticks what it covered. Nothing written here leaves the page. */
const teaching = document.querySelector<HTMLElement>("[data-bh-teach]");
if (teaching) {
	const own = teaching.querySelector("textarea")!, next = teaching.querySelector("button")!, list = teaching.querySelector("fieldset")!, told = list.querySelector(".bh-answer")!;
	const ticks = [...list.querySelectorAll("input")];
	own.addEventListener("input", () => { next.textContent = own.value.trim() ? "See what you covered" : "Skip to the points"; });
	next.addEventListener("click", () => {
		list.querySelector("legend")!.textContent = own.value.trim() ? "Which of these did you say?" : "Which of these did you think of?";
		list.hidden = false;
		next.parentElement!.hidden = true;
		list.focus({ preventScroll: true });
	});
	list.addEventListener("change", () => {
		const count = ticks.filter((tick) => tick.checked).length;
		told.textContent = count === ticks.length ? "You covered all three. You could explain this line to a friend." : count ? `${count} of 3. The rest is what to look for next time.` : "";
	});
}

/** Reflecting: it opens on a wrong answer. A wrong one gets a hint and another try, and the right one says why it fits. */
const reflecting = document.querySelector<HTMLElement>("[data-bh-reflect]");
if (reflecting) {
	const picks = [...reflecting.querySelectorAll<HTMLButtonElement>("[data-reply]")], reply = reflecting.querySelector(".bh-answer")!;
	for (const pick of picks) pick.addEventListener("click", () => {
		for (const other of picks) other.setAttribute("aria-pressed", String(other === pick));
		const fits = "fits" in pick.dataset;
		pick.classList.toggle("is-tried", !fits);
		reply.classList.toggle("is-off", !fits);
		reply.innerHTML = `<p><b>${fits ? "Yes, that fits." : "Not quite."}</b> ${pick.dataset.reply}</p>${fits ? "" : "<p><b>Try another answer.</b></p>"}`;
	});
}

/** The recitation goes round by itself while it is on screen: said with a word missing, then said again in full. */
const recital = document.querySelector<HTMLElement>("[data-bh-recite]");
if (recital) {
	const list = [...document.querySelectorAll(".bh-turns li")];
	/** What the card shows, which line of the list it belongs to, and for how long. */
	const TURNS: [card: number, line: number, lasts: number][] = [[0, 0, 4000], [1, 1, 6500], [0, 2, 4000], [2, 2, 4500]];
	const turn = (n: number) => {
		recital.dataset.turn = String(TURNS[n][0]);
		list.forEach((el, i) => el.classList.toggle("is-now", i === TURNS[n][1]));
	};
	if (still) turn(1);
	else {
		let timer = 0;
		const run = (n: number) => { turn(n); timer = window.setTimeout(run, TURNS[n][2], (n + 1) % TURNS.length); };
		// Opening the tab brings it on screen too, so it starts from the beginning each time.
		new IntersectionObserver(([entry]) => { clearTimeout(timer); if (entry.isIntersecting) run(0); }, { threshold: 0.3 }).observe(recital);
	}
}

for (const form of document.querySelectorAll<HTMLFormElement>("[data-bh-notify]")) {
	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		const button = form.querySelector("button")!, note = form.querySelector<HTMLElement>("[role=status]")!;
		const failed = "That didn’t go through. Please try again in a little while.";
		button.disabled = true;
		note.textContent = "";
		try {
			const response = await fetch(form.action, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(Object.fromEntries(new FormData(form))),
			});
			const result = (await response.json().catch(() => ({}))) as { success?: boolean; error?: string };
			note.textContent = result.success ? "Thank you. We’ll write to you when the course opens." : (result.error ?? failed);
			form.classList.toggle("is-sent", result.success === true);
		} catch {
			note.textContent = failed;
		}
		button.disabled = false;
	});
}
export {};

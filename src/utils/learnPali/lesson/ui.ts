/** The lesson page: reads the record and choices, shows the grove, runs a sitting. */
import { OWN_WORDS, PARTS, PASSAGE, type Exercise } from "../../../data/learnPali/secondTruth";
import { drawScene, HEIGHT, SPOTS, WHEEL, WIDTH, type Elephant } from "./art";
import { compareLine, endingSlip, isCorrect } from "./grade";
import { parseChoices, SEEDS, type GroveChoices, type SeedId } from "./groveChoices";
import {
	ATTEMPT_LOG_LIMIT,
	finishOwnWords,
	finishPart,
	finishReview,
	noteAttempt,
	parseRecord,
	reviewGap,
	type Attempt,
	type LearningRecord,
} from "./record";
import { nextStep, streamLevel, treeState, type Next } from "./rules";
import { buildSteps, STAGE_NAMES, type Step } from "./session";
import { DEFAULT_SETTINGS } from "./settings";

const DAY = 86_400_000;
const HISTORY = [
	"The first discourse, to the group of five (SN 56.11)",
	"Koṇḍañña is the first to understand",
	"The discourse on not-self; all five are freed (SN 22.59)",
	"Yasa and his friends go forth",
	"The first sixty are sent out to teach",
];

type Child = Node | string | false | undefined;

function el<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	attrs: Record<string, string> = {},
	...children: Child[]
): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
	node.append(...children.filter((child): child is Node | string => Boolean(child)));
	return node;
}
function button(label: string, onClick: () => void, className = "") {
	const node = el("button", { type: "button", class: className }, label);
	node.addEventListener("click", onClick);
	return node;
}
const title = (text: string) => el("h2", {}, text);
const note = (text: string) => el("p", { class: "lpl-note" }, text);
const pali = (text: string) => el("p", { class: "lpl-pali", lang: "pi" }, text);
const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);
function shuffled<T>(list: T[]): T[] {
	const out = [...list];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	// Never hand back an ordering exercise already solved.
	return out.length > 1 && out.every((item, i) => item === list[i]) ? out.reverse() : out;
}

export function startLesson(root: HTMLElement) {
	// ?test keeps a separate, throwaway copy and lets you skip days.
	const testing = new URLSearchParams(location.search).has("test");
	const suffix = testing ? "-test" : "";
	const keys = {
		record: `learn-pali-lesson-v1${suffix}`,
		grove: `learn-pali-grove-v1${suffix}`,
		log: `learn-pali-lesson-log-v1${suffix}`,
		offset: "learn-pali-lesson-offset-test",
	};
	const read = (key: string) => {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	};
	let saveFailed = false;
	const write = (key: string, value: unknown) => {
		try {
			localStorage.setItem(key, JSON.stringify(value));
		} catch {
			saveFailed = true;
		}
	};

	const settings = DEFAULT_SETTINGS;
	let record: LearningRecord = parseRecord(read(keys.record));
	let choices: GroveChoices = parseChoices(read(keys.grove));
	let offset = testing ? Number(read(keys.offset)) || 0 : 0;
	const now = () => Date.now() + offset * DAY;
	let run = 0;

	const saveRecord = () => write(keys.record, record);
	const saveChoices = () => write(keys.grove, choices);
	function logAttempt(exercise: Exercise, ok: boolean, answer: string) {
		let log: Attempt[] = [];
		try {
			log = JSON.parse(read(keys.log) ?? "[]");
		} catch {}
		log.push({ at: now(), exercise: exercise.id, ok, answer: answer.slice(0, 600) });
		write(keys.log, log.slice(-ATTEMPT_LOG_LIMIT));
		record = noteAttempt(record, now());
		saveRecord();
	}

	const learnedPali = () => PARTS.filter((part) => record.parts[part.id]);

	/* ---------- the grove ---------- */
	function showGrove(message?: string) {
		const id = ++run;
		const state = treeState(record, now(), settings);
		const next = nextStep(record, now(), settings);
		const canvas = el("canvas", {
			width: String(WIDTH),
			height: String(HEIGHT),
			role: "img",
			"aria-label": "Your Deer Park grove, seen from above",
		});
		const g = canvas.getContext("2d") as CanvasRenderingContext2D;
		const draw = (elephant?: Elephant) =>
			drawScene(g, {
				now: now(),
				spot: choices.spot,
				seed: choices.tree,
				tree: state,
				stream: streamLevel(record, settings),
				sit: choices.sit,
				elephant,
			});
		const panel = el("div", { class: "lpl-card", role: "status" });
		const show = (...children: Child[]) =>
			panel.replaceChildren(...children.filter((child): child is Node | string => Boolean(child)));
		canvas.addEventListener("click", (event) => {
			const box = canvas.getBoundingClientRect();
			const x = ((event.clientX - box.left) / box.width) * WIDTH;
			const y = ((event.clientY - box.top) / box.height) * HEIGHT;
			const [tx, ty] = SPOTS[choices.spot] ?? SPOTS[1];
			if (Math.abs(x - tx) < 130 && y > ty - 240 && y < ty + 40) showPassage();
			else if (Math.abs(x - WHEEL[0]) < 60 && Math.abs(y - (WHEEL[1] - 60)) < 90) showHistory();
		});

		function showPassage() {
			const learned = learnedPali();
			show(
				title(PASSAGE.title),
				el("p", {}, el("a", { href: PASSAGE.href }, PASSAGE.source)),
				...(learned.length
					? learned.flatMap((part) => [pali(part.pali), note(part.english)])
					: [note("Nothing learned yet.")]),
				button("Back", home),
			);
		}
		function showHistory() {
			show(
				title("What happened at the Deer Park"),
				note("In likely order, from the traditional account"),
				el("ol", {}, ...HISTORY.map((item) => el("li", {}, item))),
				button("Back", home),
			);
		}

		function home() {
			if (record.parts.a && !choices.tree) return showPlanting();
			const begin = (label: string, className = "lpl-go") =>
				button(label, () => startSession(next), className);
			let lines: Child[];
			if (next.kind === "part" && next.index === 0) {
				lines = [title("A seed for your first passage"), note(PASSAGE.setting), begin("Begin")];
			} else if (next.kind !== "review") {
				const what = next.kind === "part" ? `Part ${next.index + 1} of 3: ${PARTS[next.index].title}` : "Say it in your own words";
				lines = next.inDays
					? [title(what), note(`Best in ${days(next.inDays)}, after some rest.`), begin("Do it now anyway", "")]
					: [title(what), begin("Continue")];
			} else if (next.inDays) {
				lines = [
					title(`Next review in ${days(next.inDays)}`),
					note("You can practise before then. It leaves the schedule as it is."),
					begin("Practise", ""),
				];
			} else {
				lines = [title("A review is waiting"), begin("Review", "lpl-go")];
			}
			if (state.fruit === "eaten") {
				lines.unshift(note(state.branchBroken
					? "Elephants took fruit and broke a branch. A review with nothing missed grows them back."
					: "Elephants took some fruit. A review with nothing missed grows it back."));
			} else if (state.atRisk) {
				lines.unshift(note(`Elephants are near the Deer Park. Review “${PASSAGE.title}”. Any attempt holds them off for ${days(settings.holdOffDays)}.`));
			}
			if (record.ownAt && !choices.sit) {
				const place = (sit: "sala" | "seat") => () => {
					choices = { ...choices, sit };
					saveChoices();
					showGrove();
				};
				lines.push(note("You have earned a place to sit. Which would you like?"), el("div", { class: "lpl-row" }, button("A sala", place("sala")), button("A meditation seat", place("seat"))));
			}
			show(
				message && el("p", { class: "lpl-note" }, message),
				...lines,
				el("div", { class: "lpl-row" }, record.parts.a ? button("The passage", showPassage) : undefined, button("What happened here", showHistory)),
			);
		}

		function showPlanting() {
			const plant = (tree: SeedId) => () => {
				choices = { ...choices, tree };
				saveChoices();
				showGrove("Planted. It grows as you learn each part.");
			};
			const spots = ["Left", "Right", "Front"].map((name, spot) => {
				const b = button(name, () => {
					choices = { ...choices, spot };
					saveChoices();
					showGrove();
				});
				b.setAttribute("aria-pressed", String(choices.spot === spot));
				return b;
			});
			show(
				title("Plant a tree for this passage"),
				note("Where?"),
				el("div", { class: "lpl-row" }, ...spots),
				note("Which seed?"),
				el("div", { class: "lpl-row" }, ...SEEDS.map((seed) => button(seed.name, plant(seed.id)))),
				button("Choose for me", plant(SEEDS[Math.floor(Math.random() * SEEDS.length)].id), "lpl-go"),
			);
		}

		home();
		root.replaceChildren(
			el("header", {}, el("h1", {}, "Deer Park"), note("Isipatana · the first teachings")),
			saveFailed ? note("This browser is not saving your progress.") : "",
			canvas,
			panel,
			testing ? testTools() : "",
		);
		draw();

		// One visit per absence, shown once.
		if (state.visitAt && choices.tree && choices.seenVisit !== state.visitAt) {
			choices = { ...choices, seenVisit: state.visitAt };
			saveChoices();
			if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
			const [tx, ty] = SPOTS[choices.spot] ?? SPOTS[1];
			const began = performance.now() + 400;
			const step = (time: number) => {
				if (id !== run) return;
				const s = Math.max(0, time - began) / 1000;
				if (s >= 5.6) return draw();
				const k = s < 2 ? s / 2 : s < 3.6 ? 1 : 1 - (s - 3.6) / 2;
				const ease = k * k * (3 - 2 * k);
				draw({
					x: 900 + (tx + 90 - 900) * ease,
					y: ty + 34,
					step: s < 2 || s > 3.6 ? s * 7 : 0,
					reach: s > 2 && s < 3.6 ? Math.sin(((s - 2) / 1.6) * Math.PI) : 0,
					away: s > 3.6,
				});
				requestAnimationFrame(step);
			};
			requestAnimationFrame(step);
		}
	}

	function testTools() {
		const skip = (n: number) => () => {
			offset += n;
			write(keys.offset, offset);
			showGrove();
		};
		return el(
			"div",
			{ class: "lpl-card lpl-test" },
			note(`Test mode: saved apart from your real progress. ${offset} days skipped. Review gap now: ${days(reviewGap(record, settings))}.`),
			el("div", { class: "lpl-row" }, ...[1, 3, 7, 30, 90].map((n) => button(`+${n}d`, skip(n)))),
			button("Start over", () => {
				for (const key of Object.values(keys)) {
					try {
						localStorage.removeItem(key);
					} catch {}
				}
				location.reload();
			}),
		);
	}

	/* ---------- a sitting ---------- */
	function startSession(next: Next) {
		++run;
		const steps = buildSteps(next, record);
		let missed = false;
		const showStep = (index: number) => {
			if (index >= steps.length) return finish(next, !missed);
			const step = steps[index];
			renderExercise(step, `${STAGE_NAMES[step.stage]} · ${index + 1} of ${steps.length}`, {
				answered(ok, answer) {
					logAttempt(step.exercise, ok, answer);
					if (!ok && step.stage === "keep") {
						// Recorded at once, so leaving now and retyping the answer does not count.
						missed = true;
						record = finishReview(record, false, now(), settings);
						saveRecord();
					}
				},
				done: () => showStep(index + 1),
			});
		};
		showStep(0);
	}

	function finish(next: Next, clean: boolean) {
		let message: string;
		if (next.kind === "part") {
			record = finishPart(record, PARTS[next.index].id, now());
			message = `Part ${next.index + 1} is in the grove.`;
		} else if (next.kind === "own") {
			record = finishOwnWords(record, now());
			message = "Your tree is in blossom.";
		} else {
			const before = record;
			if (clean) record = finishReview(record, true, now(), settings);
			message = !clean
				? `Something slipped, and nothing is lost. A review counts once ${settings.retryHours} hours have passed.`
				: record === before
					? "Good practice. The schedule is unchanged."
					: `Held. Next review in ${days(reviewGap(record, settings))}.`;
		}
		saveRecord();
		showGrove(message);
	}

	function renderExercise(
		step: Step,
		heading: string,
		on: { answered: (ok: boolean, answer: string) => void; done: () => void },
	) {
		const exercise = step.exercise;
		const body = el("div", { class: "lpl-body" });
		const feedback = el("div", { class: "lpl-body", role: "status" });
		let response: () => string | string[] = () => "";
		let ready = () => true;
		const check = button(exercise.kind === "gloss" ? "Continue" : exercise.kind === "own" ? "Compare" : "Check", submit, "lpl-go");
		const changed = () => (check.disabled = !ready());

		const toggles = (options: string[], many: boolean) => {
			const picked = new Set<string>();
			const nodes = shuffled(options).map((option) => {
				const node = button(option, () => {
					if (!many) picked.clear();
					if (many && picked.has(option)) picked.delete(option);
					else picked.add(option);
					for (const other of nodes) other.setAttribute("aria-pressed", String(picked.has(other.textContent ?? "")));
					changed();
				}, "lpl-option");
				node.setAttribute("aria-pressed", "false");
				return node;
			});
			body.append(...nodes);
			ready = () => picked.size > 0;
			return picked;
		};
		const textbox = (rows: number, label: string) => {
			const node = el(rows > 1 ? "textarea" : "input", {
				"aria-label": label,
				autocomplete: "off",
				autocapitalize: "off",
				spellcheck: "false",
				...(rows > 1 ? { rows: String(rows) } : { type: "text" }),
			});
			node.addEventListener("input", changed);
			node.addEventListener("keydown", (event) => {
				const key = event as KeyboardEvent;
				if (key.key === "Enter" && !key.shiftKey && !key.isComposing && !check.disabled) {
					event.preventDefault();
					submit();
				}
			});
			response = () => node.value;
			ready = () => node.value.trim().length > 0;
			return node;
		};
		const gap = (before: string, after: string, middle: Node | string) =>
			el("p", { class: "lpl-pali", lang: "pi" }, `${before} `, middle, ` ${after}`);

		switch (exercise.kind) {
			case "choose": {
				const picked = toggles(exercise.options, false);
				response = () => [...picked][0] ?? "";
				break;
			}
			case "multi": {
				const picked = toggles(exercise.answers.concat(exercise.options.filter((o) => !exercise.answers.includes(o))), true);
				response = () => [...picked];
				break;
			}
			case "gloss": {
				const seen = new Set<string>();
				for (const [word, meaning] of exercise.words) {
					const out = el("span", {}, "tap");
					const node = button("", () => {
						out.textContent = meaning;
						seen.add(word);
						changed();
					}, "lpl-option lpl-gloss");
					node.append(el("b", { lang: "pi" }, word), out);
					body.append(node);
				}
				ready = () => seen.size === exercise.words.length;
				break;
			}
			case "match": {
				const meanings = shuffled(exercise.pairs.map((pair) => pair[1]));
				const selects = exercise.pairs.map(([word]) => {
					const select = el("select", { "aria-label": word }, el("option", { value: "" }, "choose…"), ...meanings.map((m) => el("option", { value: m }, m)));
					select.addEventListener("change", changed);
					body.append(el("label", { class: "lpl-match" }, el("b", { lang: "pi" }, word), select));
					return select;
				});
				response = () => selects.map((select) => select.value);
				ready = () => selects.every((select) => select.value);
				break;
			}
			case "fill": {
				const slot = el("span", { class: "lpl-slot" }, "…");
				body.append(gap(exercise.before, exercise.after, slot));
				const picked = toggles(exercise.bank ?? [], false);
				body.addEventListener("click", () => (slot.textContent = [...picked][0] ?? "…"));
				response = () => [...picked][0] ?? "";
				break;
			}
			case "type":
				body.append(gap(exercise.before, exercise.after, el("span", { class: "lpl-slot" }, "…")), textbox(1, "The missing word"));
				break;
			case "order": {
				const chunks = shuffled(exercise.chunks);
				const placed: number[] = [];
				const line = el("div", { class: "lpl-line", lang: "pi" });
				const bank = el("div", { class: "lpl-row" });
				const paint = () => {
					line.replaceChildren(...placed.map((i) => button(chunks[i], () => {
						placed.splice(placed.indexOf(i), 1);
						paint();
					})));
					bank.replaceChildren(...chunks.map((chunk, i) => {
						const node = button(chunk, () => {
							placed.push(i);
							paint();
						});
						node.disabled = placed.includes(i);
						return node;
					}));
					changed();
				};
				response = () => placed.map((i) => chunks[i]);
				ready = () => placed.length === chunks.length;
				body.append(line, bank);
				queueMicrotask(paint);
				break;
			}
			case "recall":
				body.append(textbox(3, "Type it from memory"), note("Diacritics are optional, but keep a final ṁ (a plain m is fine)."));
				break;
			case "own":
				body.append(textbox(4, "In your own words"), note("Optional: say the whole passage aloud before you finish."));
				break;
		}

		function submit() {
			const given = response();
			const ok = isCorrect(exercise, given);
			on.answered(ok, Array.isArray(given) ? given.join(" | ") : given);
			if (exercise.kind === "gloss") return on.done();
			for (const node of body.querySelectorAll<HTMLInputElement>("button, input, textarea, select")) node.disabled = true;
			check.remove();
			const lines: Node[] = [];
			if (exercise.kind === "own") {
				lines.push(title("One way to say it"), el("p", {}, exercise.model));
			} else {
				lines.push(title(ok ? "Yes." : "Not quite. Here it is."));
			}
			if (exercise.kind === "recall") {
				lines.push(el("p", { class: "lpl-pali", lang: "pi" }, ...compareLine(exercise.line, given as string).flatMap((mark) => [
					el("span", { class: `lpl-${mark.status}`, title: mark.status }, mark.word), " ",
				])));
				if (!ok) lines.push(note("Underlined words were missed; struck words were not in the line."));
			} else if (!ok) {
				if (exercise.kind === "fill" || exercise.kind === "type") {
					lines.push(pali(exercise.answer));
					if (endingSlip(exercise.answer, given as string)) lines.push(note("Only the ending differs. It changes the word’s job in the sentence."));
				} else if (exercise.kind === "choose") lines.push(el("p", {}, exercise.answer));
				else if (exercise.kind === "multi") lines.push(el("p", {}, exercise.answers.join(", ")));
				else if (exercise.kind === "order") lines.push(pali(exercise.chunks.join(" ")));
				else if (exercise.kind === "match") lines.push(el("ul", {}, ...exercise.pairs.map(([w, m]) => el("li", {}, `${w}: ${m}`))));
			}
			if (exercise.note) lines.push(note(exercise.note));
			const go = button("Continue", on.done, "lpl-go");
			feedback.replaceChildren(...lines, go);
			go.focus();
		}

		const part = PARTS.find((p) => p.id === step.part);
		const card = el(
			"div",
			{ class: "lpl-card" },
			part && step.stage === "meet" ? pali(part.pali) : "",
			part && step.stage === "meet" ? el("p", {}, part.english) : "",
			part && step.stage === "meet" && part.id === "a" ? note(PASSAGE.setting) : "",
			exercise === OWN_WORDS ? pali(PARTS.map((p) => p.pali).join(" ")) : "",
			el("p", { class: "lpl-prompt" }, exercise.prompt),
			body,
			check,
			feedback,
		);
		root.replaceChildren(
			el("header", {}, el("h1", {}, heading), button("Leave", () => showGrove())),
			card,
		);
		changed();
		window.scrollTo({ top: 0 });
	}

	showGrove();
}

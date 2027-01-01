/** The walk from one grove to another: a moment on the map, then the road, and perhaps someone on it. */
import { calledOf, type LearnPaliPlace } from "../../data/learnPali/places";
import { QUIET_LINES, type RoadAnswer, type RoadMeeting, type RoadPali, type RoadScene, type RoadSource } from "../../data/learnPali/roadMeetings";
import { FOLK, LEARNER, drawPerson } from "./groveFolk";
import { onMap, paintLand } from "./groveMap";
import { button, make } from "./groveMenus";
import { LONG, MEETS, NEARER, ROAD, Roadside, TALL, bend, roadTree, type RoadTree } from "./groveRoadside";
import { isFull, leaveFull, onFull } from "./fullView";
import { paintPicture } from "./roadPictures";
import { SPRITE, oval, treeSprite, type Ctx } from "./groveTrees";

type RoadOptions = {
	from: LearnPaliPlace;
	to: LearnPaliPlace;
	meeting: RoadMeeting | null;
	/** The first walk on a road is longer than those after it. */
	isFirst: boolean;
	/** Only to try things out: visitors walk the whole way. */
	canSkip: boolean;
	/** Whether the learner has learned a passage. */
	knows: (seedId: string) => boolean;
	/** Their question was answered wrongly before, and they ask it again. */
	isAgain: boolean;
	/** Their story was heard to the end, and what they asked was answered. */
	met: () => void;
	/** What they asked was answered wrongly. */
	missed: () => void;
	arrive: () => void;
	suttaHref: (suttaId: string) => string;
};

/** Where the learner stops before whoever is met. */
const STOPS = MEETS - 260;
const ENDS = LONG - 320;
const STARTS = { first: 120, later: 1300 };
/** How much of the road a small screen shows when someone is met. */
const GROUP = 640;
/** Units of the road in a millisecond, and radians of a step. */
const PACE = 0.18;
const STEP = 0.0078;
/** The map is only there to show the way. Meanwhile the start of the road is painted. */
const MAP_MS = { first: 1500, later: 1000 };

function sheet(width: number, height: number): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	return canvas;
}

function paintMap(dark: boolean): HTMLCanvasElement {
	const map = sheet(2000, 1120);
	const g = map.getContext("2d") as Ctx;
	g.scale(2, 2);
	paintLand(g, 560, dark);
	return map;
}

export class RoadWalk {
	readonly el: HTMLElement;
	private readonly canvas = make("canvas", "");
	private readonly sign = make("p", "lp-walk-sign");
	private readonly card = make("div", "lp-walk-card");
	private readonly dark = document.documentElement.classList.contains("dark");
	private readonly isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
	private readonly isWest: boolean;
	private readonly quiet = QUIET_LINES[Math.floor(Math.random() * QUIET_LINES.length)];
	private map: HTMLCanvasElement | null = null;
	private side: Roadside | null = null;
	private view: "map" | "road" | "meets" = "map";
	private mapped = 0;
	private x: number;
	private step = 0;
	private hasMet = false;
	/** How far the view has turned to those who are met, from 0 to 1. */
	private turned = 0;
	/** The room above the card and its width, in pixels. */
	private free = 0;
	private beside = 0;
	/** What the first picture after a question is called. */
	private heard = "";
	private isWrong = false;
	private last = 0;
	private frame = 0;
	private isOver = false;
	private unheard: (() => void) | null = null;

	constructor(private readonly options: RoadOptions) {
		const { from, to, isFirst } = options;
		this.isWest = to.at[0] < from.at[0];
		this.x = isFirst ? STARTS.first : STARTS.later;
		this.canvas.setAttribute("aria-hidden", "true");
		this.sign.setAttribute("role", "status");
		this.card.hidden = true;
		const skip = options.canSkip ? [button("Skip the walk", "lp-btn lp-walk-skip", () => this.arrive())] : [];
		this.el = make("section", `lp-field lp-walk${this.isWest ? " is-westward" : ""}`, this.canvas, this.sign, ...skip, leaveFull(), this.card);
		this.el.tabIndex = -1;
		this.el.setAttribute("aria-label", `The walk to ${calledOf(to)}`);
		this.el.addEventListener("keydown", ({ key }) => {
			if (key === "Escape" && options.canSkip) this.arrive();
		});
	}

	begin(): void {
		const place = () => {
			if (!isFull()) this.el.style.setProperty("--lp-field-top", `${Math.round(this.el.getBoundingClientRect().top + scrollY)}px`);
		};
		place();
		this.unheard = onFull(place);
		this.sign.textContent = `You leave ${calledOf(this.options.from)}`;
		this.el.focus({ preventScroll: true });
		this.map = paintMap(this.dark);
		const { height } = this.canvas.getBoundingClientRect();
		this.side = new Roadside(this.options.from, this.options.to, this.dark, Math.min(1.5, Math.max(1, (height / 640) * (devicePixelRatio || 1))));
		this.frame = requestAnimationFrame((now) => {
			this.last = now;
			this.tick(now);
		});
	}

	/** Stops without going anywhere. */
	end(): void {
		this.isOver = true;
		this.unheard?.();
		cancelAnimationFrame(this.frame);
		this.side?.end();
		for (const canvas of [this.map, this.canvas]) if (canvas) canvas.width = canvas.height = 0;
	}

	private arrive(): void {
		if (this.isOver) return;
		this.end();
		this.options.arrive();
	}

	private tick(now: number): void {
		if (this.isOver) return;
		// Another page of the course took its place.
		if (!this.el.isConnected) return this.end();
		// A long pause, such as in another tab, is not walked in one leap.
		const gone = Math.min(50, now - this.last);
		this.last = now;
		this.move(gone);
		if (this.isOver) return;
		this.draw();
		this.frame = requestAnimationFrame((next) => this.tick(next));
	}

	private move(gone: number): void {
		const { meeting, to, isFirst } = this.options;
		// Without motion, there is only the start of the road, the meeting and the grove.
		if (this.isCalm && !this.hasMet) this.x = STOPS;
		const { left, wide } = this.sight();
		const isPainted = this.side?.paint(left, wide) ?? false;
		if (this.view === "map") {
			this.mapped += gone / MAP_MS[isFirst ? "first" : "later"];
			// On a slow phone the map stays until there is a road to see.
			if (this.mapped < 1 || !isPainted) return;
			this.view = "road";
			this.sign.textContent = meeting ? `On the road to ${calledOf(to)}` : "Nobody else is on the road";
			return;
		}
		const aim = this.view === "meets" ? 1 : 0;
		this.turned = this.isCalm ? aim : this.turned + (aim - this.turned) * Math.min(1, gone / 260);
		if (this.view === "meets" || !isPainted) return;
		this.step += gone * STEP;
		this.x = this.isCalm ? (this.hasMet ? ENDS : STOPS) : this.x + gone * PACE;
		if (!this.hasMet && this.x >= STOPS) {
			this.hasMet = true;
			if (meeting) this.meet(meeting);
			else this.sign.replaceChildren(`“${this.quiet.quote}” `, this.source(this.quiet.source));
		} else if (this.x >= ENDS) this.arrive();
	}

	private meet(meeting: RoadMeeting): void {
		this.view = "meets";
		this.x = STOPS;
		this.el.classList.add("is-met");
		this.sign.textContent = meeting.sign;
		const { opens, answers, source, main } = meeting;
		const { isAgain } = this.options;
		// Their story was heard then, so only the question is left.
		if (isAgain && meeting.gap) return this.gap(meeting);
		const said = [
			...(isAgain ? [make("p", "", "You were asked this on an earlier walk.")] : []),
			...this.words(opens),
			make("p", "", ...(opens.after ? [`${opens.after} `] : []), this.source(source)),
		];
		if (answers) {
			this.show(opens.title, said, ...this.choices(answers, (right) => {
				if (!right) this.miss();
				this.scene(meeting, 0, right ? "The same answer was given then" : "Another answer was given then");
			}));
			return;
		}
		this.show(
			opens.title,
			said,
			button("Hear the story", "lp-btn lp-btn-primary", () => this.scene(meeting, 0)),
			// Whoever walks on may meet them again.
			...(main ? [] : [button("Walk on", "lp-btn", () => this.walkOn())]),
		);
	}

	private choices(answers: readonly RoadAnswer[], onChoice: (right: boolean) => void): HTMLButtonElement[] {
		// In another order each time, so that it is not the place that is remembered.
		const mixed = answers.map((answer) => ({ answer, at: Math.random() })).sort((a, b) => a.at - b.at);
		return mixed.map(({ answer: { text, right } }) => button(text, "lp-btn", () => onChoice(Boolean(right))));
	}

	private miss(): void {
		this.isWrong = true;
		this.options.missed();
	}

	/** One picture of their story, with the way back and on. */
	private scene(meeting: RoadMeeting, at: number, title?: string): void {
		const { story, gap, source } = meeting;
		const { picture, ...scene } = story[at];
		const canvas = make("canvas", "lp-walk-picture");
		canvas.setAttribute("aria-hidden", "true");
		paintPicture(canvas, picture, this.dark);
		const isLast = at === story.length - 1;
		const heading = scene.title || title || this.heard;
		if (title) this.heard = title;
		this.el.classList.add("is-story");
		this.show(
			heading,
			[...this.words(scene), ...(scene.after ? [make("p", "", scene.after)] : []), ...this.pali(scene.pali), make("p", "", this.source(source)), ...(isLast ? this.comesBack() : [])],
			...(at ? [button("Back", "lp-btn", () => this.scene(meeting, at - 1))] : []),
			isLast && !gap ? this.goesOn() : button("Next", "lp-btn lp-btn-primary", () => (isLast ? this.gap(meeting) : this.scene(meeting, at + 1))),
		);
		this.card.prepend(canvas);
		if (story.length > 1) {
			const count = make("span", "lp-walk-count", `${at + 1} of ${story.length}`);
			this.card.lastElementChild?.append(count);
		}
	}

	/** Said at the end, so that the same question is no surprise. */
	private comesBack(): HTMLElement[] {
		return this.isWrong ? [make("p", "lp-walk-known", "You will be asked this again on your next walk.")] : [];
	}

	/** One word of a line the learner knows is left out. Whatever is chosen, the whole line follows. */
	private gap({ gap, story, source, ...rest }: RoadMeeting): void {
		if (!gap) return;
		const missing = gap.answers.find(({ right }) => right)?.text ?? "";
		const line = (word: string | HTMLElement) => {
			const all = make("p", "lp-walk-pali", `${gap.before} `, word, ` ${gap.after}`);
			all.lang = "pi";
			return all;
		};
		const hole = make("span", "lp-walk-gap");
		hole.append(make("span", "lp-sr-only", "missing word"));
		const choices = this.choices(gap.answers, (right) => {
			if (!right) this.miss();
			this.show(
				right ? "Yes, that is the word" : `The word is ${missing}`,
				[line(make("strong", "", missing)), make("p", "", `“${gap.meaning}”`), make("p", "", this.source(source)), ...this.comesBack()],
				this.goesOn(),
			);
		});
		for (const choice of choices) choice.lang = "pi";
		this.show(
			gap.title,
			[make("p", "", gap.text), line(hole)],
			...choices,
			...(this.options.isAgain ? [] : [button("Back", "lp-btn lp-walk-back", () => this.scene({ gap, story, source, ...rest }, story.length - 1))]),
		);
	}

	/** The way on, once everything was heard. */
	private goesOn(): HTMLButtonElement {
		return button("Walk on", "lp-btn lp-btn-primary", () => {
			if (!this.isWrong) this.options.met();
			this.walkOn();
		});
	}

	/** A line that isn't learned yet is left out, and its key words are shown alone. */
	private pali(pali?: RoadPali): HTMLElement[] {
		if (!pali) return [];
		const { line, seed, words = [] } = pali;
		const isKnown = Boolean(seed && this.options.knows(seed));
		const shown: HTMLElement[] = [];
		if (line && (!seed || isKnown)) {
			const whole = make("p", "lp-walk-pali", line);
			whole.lang = "pi";
			shown.push(whole);
			if (isKnown) shown.push(make("p", "lp-walk-known", "You know this line by heart."));
		}
		if (words.length) {
			const list = make("ul", "lp-walk-words");
			for (const [word, meaning] of words) {
				const term = make("i", "", word);
				term.lang = "pi";
				list.append(make("li", "", term, ` ${meaning}`));
			}
			shown.push(list);
		}
		return shown;
	}

	private walkOn(): void {
		this.card.hidden = true;
		this.el.classList.remove("is-met", "is-story");
		this.view = "road";
		this.sign.textContent = `On the road to ${calledOf(this.options.to)}`;
		this.el.focus({ preventScroll: true });
	}

	private source({ suttaId, label }: RoadSource): HTMLAnchorElement {
		const link = make("a", "", label);
		link.href = this.options.suttaHref(suttaId);
		link.target = "_blank";
		link.rel = "noopener";
		return link;
	}

	private words({ text, quote }: Pick<RoadScene, "text" | "quote">): HTMLElement[] {
		return [...(text ? [make("p", "", text)] : []), ...(quote ? [make("p", "lp-walk-quote", `“${quote}”`)] : [])];
	}

	private show(title: string, said: HTMLElement[], ...buttons: HTMLButtonElement[]): void {
		const heading = make("h2", "", title);
		heading.tabIndex = -1;
		this.card.replaceChildren(heading, ...said, make("div", "", ...buttons));
		this.card.hidden = false;
		this.card.scrollTop = 0;
		heading.focus({ preventScroll: true });
	}

	private draw(): void {
		const { canvas } = this;
		const { clientWidth: width, clientHeight: height } = canvas;
		const sharp = Math.min(2, devicePixelRatio || 1);
		const [w, h] = [Math.round(width * sharp), Math.round(height * sharp)];
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		const g = canvas.getContext("2d");
		if (!g || !width || !height) return;
		g.setTransform(sharp, 0, 0, sharp, 0, 0);
		if (this.view === "map") return this.drawMap(g, width, height);
		if (this.isWest) {
			g.translate(width, 0);
			g.scale(-1, 1);
		}
		this.drawRoad(g);
	}

	/** The first steps, seen from above. */
	private drawMap(g: Ctx, width: number, height: number): void {
		const { from, to } = this.options;
		const [a, b] = [onMap(from.at), onMap(to.at)];
		const scale = Math.max(width / 1000, height / 560, Math.min(width / (Math.abs(b[0] - a[0]) + 190), height / (Math.abs(b[1] - a[1]) + 200)));
		const within = (middle: number, size: number, all: number) => Math.max(0, Math.min(all - size, middle - size / 2));
		// On a narrow screen both do not fit, so the view goes from the one to the other.
		const isWide = width / scale > Math.abs(b[0] - a[0]) + 150;
		const looks = this.isCalm ? 0 : Math.max(0, Math.min(1, (this.mapped - 0.25) / 0.5));
		const middle = a[0] + (b[0] - a[0]) * (isWide ? 0.5 : looks * looks * (3 - 2 * looks));
		const left = within(middle, width / scale, 1000);
		const top = within((a[1] + b[1]) / 2 - 15, height / scale, 560);
		g.save();
		g.scale(scale, scale);
		g.translate(-left, -top);
		if (this.map) g.drawImage(this.map, 0, 0, 1000, 560);
		const way = (part: number): [number, number] => [
			a[0] + (b[0] - a[0]) * part,
			a[1] + (b[1] - a[1]) * part + Math.sin(part * Math.PI) * 14 + Math.sin(part * 9) * 3,
		];
		const part = Math.min(1, this.mapped) * 0.14;
		for (let i = 0; i <= 26; i++) {
			const [x, y] = way(i / 26);
			oval(g, x, y, 2.2, 1.8, i / 26 <= part ? (this.dark ? "#f0b77a" : "#8a4a1c") : this.dark ? "#7d8a76" : "#b89f6c");
		}
		g.font = `700 14px ${getComputedStyle(this.el).fontFamily}`;
		g.textAlign = "center";
		g.fillStyle = this.dark ? "#eef0e2" : "#2b3a2f";
		for (const [[x, y], name] of [[a, from.name], [b, to.name]] as const) {
			const tree = treeSprite("mango", { size: 3, fruit: "none", broken: false });
			g.drawImage(tree, x - 27, y - 46, 54, 47);
			g.fillText(name, x, y + 17);
		}
		const [x, y] = way(part);
		drawPerson(g, x, y, { ...LEARNER, left: this.isWest, size: 0.4 }, this.mapped * 9);
		g.restore();
	}

	/** What of the road is in sight now, in its own units, and how large it is shown. */
	private sight() {
		const { clientWidth: width, clientHeight: height } = this.canvas;
		const isSmall = width < 800;
		// While someone is met, the view moves so that the card covers nobody. On a small screen it also takes in more.
		const near = Math.max(height, 1) / 640;
		if (!this.card.hidden && !this.el.classList.contains("is-story")) [this.free, this.beside] = [this.card.offsetTop, this.card.offsetWidth];
		const far = Math.min(near, width / GROUP || near);
		const scale = isSmall ? near + (far - near) * this.turned : near;
		const wide = width / scale;
		const top = 170 + (isSmall ? (ROAD + 45 - this.free / far - 170) * this.turned : 0);
		const walks = this.x - wide * (isSmall ? 0.4 : 0.36);
		const meets = isSmall ? MEETS - 20 - wide / 2 : this.x - wide * Math.max(0.46, (this.beside + 70) / width);
		const left = Math.max(0, Math.min(LONG - wide, walks + (meets - walks) * this.turned));
		return { isSmall, scale, left, top, wide, high: height / scale };
	}

	private drawRoad(g: Ctx): void {
		const { side } = this;
		if (!side) return;
		const { isSmall, scale, left, top, wide, high } = this.sight();
		const tree = ({ kind, x, y }: RoadTree, size: number) => {
			if (x < left - 400 || x > left + wide + 400) return;
			g.drawImage(roadTree(kind), x - SPRITE.footX * size, y - SPRITE.footY * size, SPRITE.width * size, SPRITE.height * size);
		};
		g.save();
		g.scale(scale, scale);
		g.save();
		g.translate(-left, -top);
		if (top < 0) side.drawAbove(g, left, Math.ceil(-top));
		side.draw(g, left, wide);
		if (top + high > TALL) {
			// Behind the card the land goes on, as in a mirror.
			g.save();
			g.translate(0, 2 * TALL);
			g.scale(1, -1);
			side.draw(g, left, wide);
			g.restore();
		}
		for (const one of side.trees.far) tree(one, 0.62);
		const { meeting } = this.options;
		if (meeting) {
			for (const one of [...FOLK[meeting.folk]].sort((p, q) => p.y - q.y)) {
				drawPerson(g, MEETS + one.x, 660 + one.y, one);
			}
		}
		drawPerson(g, this.x, ROAD + bend(this.x), LEARNER, this.view === "road" ? this.step : undefined);
		// What stands nearest goes by faster.
		if (!this.turned || !isSmall) {
			for (const { kind, x, y } of side.trees.near) tree({ kind, x: x * NEARER - left * (NEARER - 1), y }, 0.7);
		}
		g.restore();
		g.restore();
	}
}

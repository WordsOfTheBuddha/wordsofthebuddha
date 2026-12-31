/** The walk from one grove to another: a moment on the map, then the road, and perhaps someone on it. */
import { calledOf, type LearnPaliPlace } from "../../data/learnPali/places";
import { QUIET_LINES, type RoadMeeting, type RoadSource, type RoadWords } from "../../data/learnPali/roadMeetings";
import { FOLK, LEARNER, drawPerson } from "./groveFolk";
import { paintGround } from "./groveGround";
import { onMap, paintLand } from "./groveMap";
import { button, make } from "./groveMenus";
import { FIELD, type TreeKind } from "./groveState";
import { SPRITE, oval, rng, treeSprite, type Ctx } from "./groveTrees";

type RoadOptions = {
	from: LearnPaliPlace;
	to: LearnPaliPlace;
	meeting: RoadMeeting | null;
	/** The first walk on a road is longer than those after it. */
	isFirst: boolean;
	/** They have met. */
	met: () => void;
	arrive: () => void;
	suttaHref: (suttaId: string) => string;
};

/** The picture of the road, in the units of the field. */
const LONG = 5600;
const TALL = FIELD.height;
const ROAD = 690;
/** Where someone is met, and where the learner stops before them. */
const MEETS = 3050;
const STOPS = MEETS - 260;
const ENDS = LONG - 320;
const STARTS = { first: 120, later: 1300 };
/** How much of the road a small screen shows when someone is met. */
const GROUP = 640;
/** Units of the road in a millisecond, and radians of a step. */
const PACE = 0.18;
const STEP = 0.0078;
const MAP_MS = 2600;
/** The land of the first grove runs over into the land of the next. */
const FADES = 400;
const KINDS: TreeKind[] = ["mango", "jambu", "flame", "simsapa", "palm"];

const bend = (x: number): number => Math.sin(x / 260) * 10;

type RoadTree = { kind: TreeKind; x: number; y: number };

/** Trees along both sides of the road. No two roads have the same. */
function treesOf(name: string): { far: RoadTree[]; near: RoadTree[] } {
	const random = rng([...name].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 99991);
	const far: RoadTree[] = [{ kind: "banyan", x: MEETS + 150, y: 585 }];
	for (let x = 240; x < LONG; x += 380 + random() * 200) {
		if (Math.abs(x - MEETS - 60) < 420) continue;
		far.push({ kind: KINDS[Math.floor(random() * KINDS.length)], x, y: 520 + random() * 50 });
	}
	const near = [0.1, 0.27, 0.72].map((part) => ({ kind: KINDS[Math.floor(random() * 3)], x: LONG * part, y: 965 }));
	return { far: far.sort((a, b) => a.y - b.y), near };
}

function sheet(width: number, height: number): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	return canvas;
}

/** All of the land beside the road, painted once for a walk. */
function paintRoadside(from: LearnPaliPlace, to: LearnPaliPlace, dark: boolean): HTMLCanvasElement {
	const wide = FIELD.right - FIELD.left;
	const land = ({ scene }: LearnPaliPlace) =>
		paintGround([0, 0, 0, 0], {
			scene, begun: false, way: false, road: false, stream: 0, pool: false, green: 1, wild: [], eaten: () => 0, dark, now: Date.now(),
		});
	const all = sheet(LONG, TALL);
	const g = all.getContext("2d") as Ctx;
	const next = sheet(wide, TALL);
	const n = next.getContext("2d") as Ctx;
	const [first, second] = [land(from), land(to)];
	g.drawImage(first, 0, 0, wide, TALL);
	n.drawImage(second, 0, 0, wide, TALL);
	n.globalCompositeOperation = "destination-in";
	const fade = n.createLinearGradient(0, 0, FADES, 0);
	fade.addColorStop(0, "transparent");
	fade.addColorStop(1, "#000");
	n.fillStyle = fade;
	n.fillRect(0, 0, wide, TALL);
	g.drawImage(next, LONG - wide, 0);
	// Phones have little room for canvases, and give it back late.
	for (const canvas of [first, second, next]) canvas.width = canvas.height = 0;
	const track = (y: number, width: number, color: string) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.beginPath();
		for (let x = -20; x <= LONG + 20; x += 20) g.lineTo(x, y + bend(x));
		g.stroke();
	};
	const [edge, sand, rut] = dark ? ["#5d5138", "#7d6d4b", "#6b5d40"] : ["#b99a63", "#dcc08a", "#cfb078"];
	track(ROAD + 6, 92, edge);
	track(ROAD, 84, sand);
	track(ROAD - 14, 6, rut);
	track(ROAD + 18, 6, rut);
	return all;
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
	private readonly skip: HTMLButtonElement;
	private readonly dark = document.documentElement.classList.contains("dark");
	private readonly isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
	private readonly isWest: boolean;
	private readonly trees: ReturnType<typeof treesOf>;
	private readonly quiet = QUIET_LINES[Math.floor(Math.random() * QUIET_LINES.length)];
	private map: HTMLCanvasElement | null = null;
	private land: HTMLCanvasElement | null = null;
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
	private last = 0;
	private frame = 0;
	private isOver = false;

	constructor(private readonly options: RoadOptions) {
		const { from, to, isFirst } = options;
		this.isWest = to.at[0] < from.at[0];
		this.x = isFirst ? STARTS.first : STARTS.later;
		this.trees = treesOf([from.id, to.id].sort().join());
		this.canvas.setAttribute("aria-hidden", "true");
		this.sign.setAttribute("role", "status");
		this.card.hidden = true;
		this.skip = button("Skip the walk", "lp-btn lp-walk-skip", () => this.arrive());
		this.el = make("section", `lp-field lp-walk${this.isWest ? " is-westward" : ""}`, this.canvas, this.sign, this.skip, this.card);
		this.el.setAttribute("aria-label", `The walk to ${calledOf(to)}`);
		this.el.addEventListener("keydown", ({ key }) => {
			if (key === "Escape") this.arrive();
		});
	}

	begin(): void {
		this.el.style.setProperty("--lp-field-top", `${Math.round(this.el.getBoundingClientRect().top + scrollY)}px`);
		this.sign.textContent = `You leave ${calledOf(this.options.from)}`;
		this.skip.focus({ preventScroll: true });
		this.map = paintMap(this.dark);
		this.frame = requestAnimationFrame((now) => {
			this.last = now;
			this.tick(now);
		});
	}

	/** Stops without going anywhere. */
	end(): void {
		this.isOver = true;
		cancelAnimationFrame(this.frame);
		for (const canvas of [this.map, this.land, this.canvas]) if (canvas) canvas.width = canvas.height = 0;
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
		const { meeting, to } = this.options;
		if (this.view === "map") {
			this.mapped += gone / MAP_MS;
			if (this.mapped < 1) return;
			this.land = paintRoadside(this.options.from, to, this.dark);
			this.view = "road";
			this.sign.textContent = meeting ? `On the road to ${calledOf(to)}` : "Nobody else is on the road";
			return;
		}
		const aim = this.view === "meets" ? 1 : 0;
		this.turned = this.isCalm ? aim : this.turned + (aim - this.turned) * Math.min(1, gone / 260);
		if (this.view === "meets") return;
		this.step += gone * STEP;
		// Without motion, there is only the start of the road, the meeting and the grove.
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
		this.options.met();
		const { words, more, answers } = meeting;
		const goOn = button("Walk on", "lp-btn", () => this.walkOn());
		const stay = (title = more.title) => {
			const on = button("Walk on", "lp-btn lp-btn-primary", () => this.walkOn());
			this.show({ ...more, title }, on);
		};
		if (!answers) return this.show(words, button("Stay a while", "lp-btn lp-btn-primary", () => stay()), goOn);
		this.show(
			words,
			...answers.map(({ text, right }) =>
				button(text, "lp-btn", () => stay(right ? "The same answer was given then" : "Another answer was given then")),
			),
		);
	}

	private walkOn(): void {
		this.card.hidden = true;
		this.el.classList.remove("is-met");
		this.view = "road";
		this.sign.textContent = `On the road to ${calledOf(this.options.to)}`;
		this.skip.focus({ preventScroll: true });
	}

	private source({ suttaId, label }: RoadSource): HTMLAnchorElement {
		const link = make("a", "", label);
		link.href = this.options.suttaHref(suttaId);
		link.target = "_blank";
		link.rel = "noopener";
		return link;
	}

	private show({ title, text, quote, pali, after, source }: RoadWords, ...buttons: HTMLButtonElement[]): void {
		const heading = make("h2", "", title);
		heading.tabIndex = -1;
		const inPali = pali ? make("p", "", make("i", "", pali)) : null;
		if (inPali) inPali.lang = "pi";
		this.card.replaceChildren(
			heading,
			...(text ? [make("p", "", text)] : []),
			...(quote ? [make("p", "lp-walk-quote", `“${quote}”`)] : []),
			...(inPali ? [inPali] : []),
			make("p", "", ...(after ? [`${after} `] : []), this.source(source)),
			make("div", "", ...buttons),
		);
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
		this.drawRoad(g, width, height);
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

	private drawRoad(g: Ctx, width: number, height: number): void {
		if (!this.land) return;
		const isSmall = width < 800;
		// While someone is met, the view moves so that the card covers nobody. On a small screen it also takes in more.
		const near = height / 640;
		if (!this.card.hidden) [this.free, this.beside] = [this.card.offsetTop, this.card.offsetWidth];
		const far = Math.min(near, width / GROUP);
		const scale = isSmall ? near + (far - near) * this.turned : near;
		const wide = width / scale;
		const high = height / scale;
		const top = 170 + (isSmall ? (ROAD + 45 - this.free / far - 170) * this.turned : 0);
		const walks = this.x - wide * (isSmall ? 0.4 : 0.36);
		const meets = isSmall ? MEETS - 20 - wide / 2 : this.x - wide * Math.max(0.46, (this.beside + 70) / width);
		const left = Math.max(0, Math.min(LONG - wide, walks + (meets - walks) * this.turned));
		const tree = ({ kind, x, y }: RoadTree, size: number) => {
			if (x < left - 400 || x > left + wide + 400) return;
			const sprite = treeSprite(kind, { size: 3, fruit: "none", broken: false });
			g.drawImage(sprite, x - SPRITE.footX * size, y - SPRITE.footY * size, SPRITE.width * size, SPRITE.height * size);
		};
		g.save();
		g.scale(scale, scale);
		g.save();
		g.translate(-left, -top);
		const part = Math.min(LONG - left, wide + 1);
		const from = Math.max(0, top);
		const below = top + high - TALL;
		const seen = Math.min(TALL, top + high) - from;
		g.drawImage(this.land, left, from, part, seen, left, from, part, seen);
		if (below > 0) {
			// Behind the card the land goes on, as in a mirror.
			g.save();
			g.translate(0, 2 * TALL);
			g.scale(1, -1);
			g.drawImage(this.land, left, TALL - below, part, below, left, TALL - below, part, below);
			g.restore();
		}
		for (const one of this.trees.far) tree(one, 0.62);
		const { meeting } = this.options;
		if (meeting) {
			for (const one of [...FOLK[meeting.folk]].sort((p, q) => p.y - q.y)) {
				drawPerson(g, MEETS + one.x, 660 + one.y, one);
			}
		}
		drawPerson(g, this.x, ROAD + bend(this.x), LEARNER, this.view === "road" ? this.step : undefined);
		g.restore();
		// What stands nearest goes by faster.
		if (!this.turned || !isSmall) {
			g.translate(-left * 0.25, -top);
			g.translate(-left, 0);
			for (const { kind, x, y } of this.trees.near) {
				const at = x * 1.25;
				if (at < left * 1.25 - 400 || at > left * 1.25 + wide + 400) continue;
				const sprite = treeSprite(kind, { size: 3, fruit: "none", broken: false });
				g.drawImage(sprite, at - SPRITE.footX * 0.7, y - SPRITE.footY * 0.7, SPRITE.width * 0.7, SPRITE.height * 0.7);
			}
		}
		g.restore();
	}
}

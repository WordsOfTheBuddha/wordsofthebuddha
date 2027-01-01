/** The grove as a wide field: drag to look around, tap to open a tree or to plant. */
import { calledOf, savedAs, type LearnPaliPlace, type PlaceEvent } from "../../data/learnPali/places";
import { getSeed } from "../../data/learnPali";
import { FlowerVisitor, Herd, Raid, SneakingElephant } from "./groveAnimals";
import { drawHoofprints } from "./groveCattle";
import { Herons } from "./groveHerons";
import { RIVER } from "./groveHorizon";
import { drawFootprint, drawPrints } from "./groveElephant";
import {
	bushesAround,
	type Bush,
	drawClearing,
	grassIn,
	hourOf,
	orbAt,
	paintFoot,
	paintGround,
	paintSkyAbove,
} from "./groveGround";
import { bite, eatenOf, saveBrowsed, savedBrowsed } from "./groveBrowsed";
import { IMAGE_TALL, buddhaOf } from "./groveImages";
import { drawJars, drawLotus, drawStone, isPlant } from "./groveItems";
import { WET_MS, dampAt, drawDamp, drawFuller, drawPuddle, fullAt, puddlesUnder, type Puddle } from "./groveRain";
import { drawRingWord, ringSpots, type RingSpot, type RingWord } from "./groveRing";
import { readerPanel } from "./groveReader";
import {
	addPanel,
	button,
	closeButton,
	icon,
	make,
	menuBar,
	plantPanel,
	practicePanel,
	recallPanel,
	useRelief,
	writingsPanel,
	type GroveMenus,
	type MenuName,
} from "./groveMenus";
import {
	blockedAt,
	depth,
	gateAt,
	gateSize,
	isLowSeat,
	streamX,
	thingBlockedAt,
	treeSize,
	type Blocked,
	type Coming,
	type DeerVisit,
	type Land,
	type TreeState,
	GROVE_SETTINGS,
	intrudersOf,
} from "./groveRules";
import {
	FIELD,
	TREE_KINDS,
	isCleared,
	isWithin,
	thingOf,
	type GroveState,
	type Placed,
	type ThingId,
	type TreeKind,
} from "./groveState";
import { THING_ART, drawTheGate, drawThing, paintTreePicture } from "./groveThings";
import { SPRITE, dot, drawBuddha, drawMonk, oval, rng, treeSprite, type Ctx } from "./groveTrees";
import { grownFrom, lifeOf, momentOf, noteSeen, shapeOf, type Life, type SeenTrees } from "./groveGrowing";
import { GrowingTree } from "./groveGrowingTree";
import { GroveSound, type Cue } from "./groveSound";
import { courseMediaUrl, isCourseMedia } from "./courseMedia";
import { TreePainter } from "./groveTreePainter";
import { Squirrels, type Host } from "./groveSquirrels";
import { dayNumber } from "./memory";
import { Ways } from "./groveWays";

export type FieldTree = {
	id: string;
	title: string;
	/** Its passage, for a tree in fruit that isn't waiting to be recalled. */
	pali?: string;
	/** Where it is from, and what comes next. */
	status: string;
	/** The one thing to do with it now, if any. */
	action?: string;
	/** A further step of its passage can be learned today. */
	ready: boolean;
	kind: TreeKind;
	x: number;
	y: number;
	state: TreeState;
	/** How it looked before elephants came, while nobody has seen the damage yet. */
	before?: TreeState;
};

export type FieldView = {
	place: LearnPaliPlace;
	/** The ground that is cleared so far. */
	land: Land;
	/** More of it could be cleared now. */
	canClear: boolean;
	grove: GroveState;
	trees: FieldTree[];
	/** 0 dry bed, 1 path, 2 trickle, 3 stream. */
	stream: number;
	/** 0 none stands here, 1 it is being dug, 2 it has its wall, 3 water. */
	well: number;
	/** Pots of water stand beside the well. */
	jars: boolean;
	lotus: boolean;
	garland: boolean;
	/** The rice round this grove is ripe, and the town has its lamps. */
	ripe: boolean;
	/** Some ground is cleared. Before that, there is nothing else to do. */
	begun: boolean;
	/** The gate stands. It comes with its quest, once the wall is finished. */
	gate: boolean;
	gateOpen: boolean;
	/** The way in is kept clear, with or without a gate. */
	way: boolean;
	/** The road beyond it is clear. */
	road: boolean;
	/** A quest of this grove is open, and the way in is where it begins. */
	questReady: boolean;
	/** Stones laid between the clearing and the gate. */
	stones: number;
	/** The words of this grove in order, each with its place in the wall round the clearing. */
	ring: RingWord[];
	/** Every word has all its stones. */
	ringDone: boolean;
	/** Words that elephants knocked a stone from since the last look. */
	knocked: string[];
	/** From 0, bare, to 1, green all over. */
	green: number;
	/** The deer or the cattle that graze today. */
	herd: DeerVisit;
	/** Which parts of the place's story have opened, in their order. */
	told: boolean[];
	/** The passages of this place that have a lesson, in order. */
	lessons: { id: string; title: string; learned: boolean }[];
	menus: GroveMenus;
	/** Other groves that opened, until the learner has read it. */
	news?: Message;
	/** Said on the map button while the learner has not looked at where the road leads now. */
	mapNews?: string;
	/** How many things to do wait in the other groves. */
	waitsElsewhere: number;
	/** What a thing here is, for its card. `other` is the second thing to do with it. */
	about: (id: string) => { title: string; text: string; action?: string; other?: string };
};

export type FieldEvents = {
	plant: (seedId: string, kind: TreeKind, x: number, y: number) => void;
	place: (id: ThingId, x: number, y: number) => void;
	/** The button on a tree's card. */
	tree: (id: string) => void;
	/** Say a passage from memory before it is due. */
	practise: (seedId: string) => void;
	/** Recall these passages now. */
	recall: (seedIds: string[]) => void;
	/** Open a grammar guide. */
	/** Do what an item in the menu asks for. */
	go: (itemId: string) => void;
	/** Open or close the gate. */
	gate: () => void;
	/** Clear the first ground. */
	clear: () => void;
	/** Back to the map. */
	map: () => void;
	/** The learner read the news: go and see where the road leads, or later. */
	news: (goes: boolean) => void;
	/** The passages, words and grammar of the course, to open beside the grove. */
	course: () => HTMLElement;
	/** Today's practice of words, or null when there is none. Then the course opens on its words. */
	words: () => HTMLElement | null;
	/** A menu is about to open that was not open before. */
	opens: (menu: MenuName) => void;
	/** A link to a sutta. */
	suttaHref: (suttaId: string) => string;
};

type Placing = {
	what: Coming;
	x: number;
	y: number;
	/** Shown under the pointer, or waiting to be confirmed. */
	stage: "none" | "hover" | "chosen";
};

type Message = { title: string; text: string };

const BLOCKED: Record<Blocked, string> = {
	edge: "That is too near the edge.",
	water: "A stream will run here one day.",
	taken: "Something already stands here.",
	wild: "This is wild ground.",
};
const RAIN_MS = 3200;
/** This long after the rain began, a stream that has gained water rises. */
const RISE_AFTER_MS = 3000;
/** Just before it does, the view moves over to it. */
const LOOK_OVER_MS = 900;
/** More water comes down the whole stream. */
const SWELL_MS = 2600;
const GROW_MS = 1100;
const ARRIVE_MS = 7000;
/** How long a new stone comes down, and how soon the next one follows. */
const LAY_MS = 650;
const LAY_AGAIN_MS = 260;
/** A ring of light spreads from where a stone came down. */
const GLOW_MS = 1500;
/** The grove steps aside for a menu, if this much room is left for it, in pixels. */
const MAKE_ROOM_MS = 520;
const FREE_LEAST = 400;
const SCENE_MS = 1800;
/** How long a short message stays. */
const TOLD_MS = 7000;
/** Resting animals move a little, a few times a second. */
const IDLE_MS = 140;
/** Footprints fade slowly: often enough to look smooth. */
const FADE_MS = 2500;
/** How long until an elephant is heard again while it drinks or eats: one drink, and one mouthful. */
const DRINK_AGAIN_MS = 7600;
const EAT_AGAIN_MS = 5400;
const ELEPHANT_LINES = [
	"Leaves rustle. An elephant is trying to steal a look.",
	"Someone large is tiptoeing at the edge of the grove.",
];
/** Where the five sit, round the Buddha or the middle of the story. */
const FIVE = [
	[-150, 62],
	[-82, 92],
	[0, 104],
	[82, 92],
	[150, 62],
] as const;

function pali(text: string): HTMLParagraphElement {
	const node = make("p", "lp-field-pali", text);
	node.lang = "pi";
	return node;
}

/** A pair of leaves: something here has a next step today. */
function drawLeaves(g: Ctx, x: number, y: number): void {
	dot(g, x, y, 21, "#fffdf7");
	for (const side of [-1, 1]) oval(g, x + side * 6.5, y - 2, 8.5, 4.6, "#5d9a55", side * -0.6);
	g.strokeStyle = "#5d9a55";
	g.lineWidth = 3;
	g.beginPath();
	g.moveTo(x, y + 12);
	g.lineTo(x, y);
	g.stroke();
}

/** Around the foot of the gate, for tapping it. */
const GATE = { wide: 70, tall: 110 };

/** Where the learner looks, and from how near. */
type Look = { x: number; y: number; zoom: number; covered: number };

/** What the photo's licence asks for beside the Buddha image. */
function reliefCredit(placeId: string): (Node | string)[] {
	const { carving, photographer, photo, license, licenseUrl, changes } = buddhaOf(placeId).credit;
	const link = (text: string, href: string) => {
		const a = make("a", "", text);
		Object.assign(a, { href, target: "_blank", rel: "noopener noreferrer" });
		return a;
	};
	return [
		`${carving} Photo: `,
		link(photographer, photo),
		", ",
		link(license, licenseUrl),
		`, ${changes}.`,
	];
}

/** The learner's own zoom, kept on this device for the next visit. */
const ZOOM_KEY = "learn-pali-grove-zoom";

function savedZoom(): number {
	try {
		const zoom = Number(localStorage.getItem(ZOOM_KEY));
		return zoom > 0 ? Math.min(CLOSEST, zoom) : 1;
	} catch {
		return 1;
	}
}

function saveZoom(zoom: number): void {
	try {
		localStorage.setItem(ZOOM_KEY, zoom.toFixed(3));
	} catch {
		// Without storage, the zoom lasts for this visit.
	}
}

/** The stage each tree was last seen at on this device. */
const SEEN_KEY = savedAs("trees-seen");

function savedTrees(): SeenTrees {
	try {
		const seen: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}");
		return seen && typeof seen === "object" ? (seen as SeenTrees) : {};
	} catch {
		return {};
	}
}

const ZOOM_STEP = 1.6;
const CLOSEST = 1.6;
const GLIDE_MS = 260;
/** Room for the buttons under the land, in pixels, when all of it is in view. */
const FOOT = 56;
/** So far below the field one can look, in pixels, so that the pool comes clear of the buttons. */
const BELOW = 150;

function drawGlow(g: Ctx, { x, y }: RingSpot, part: number): void {
	g.save();
	g.globalAlpha = 1 - part;
	g.strokeStyle = "#ffd98a";
	g.lineWidth = 6 * (1 - part) + 1;
	g.beginPath();
	g.ellipse(x, y, 18 + 46 * part, 9 + 24 * part, 0, 0, Math.PI * 2);
	g.stroke();
	g.restore();
}

function drawPost(g: Ctx, x: number, y: number, dark: boolean): void {
	const [body, shade, top] = dark ? ["#6f5a40", "#54432f", "#8a7252"] : ["#9a7850", "#7c5e3c", "#c09c6c"];
	oval(g, x, y + 1, 10, 3.6, "rgba(255,255,255,.35)");
	g.fillStyle = body;
	g.fillRect(x - 5, y - 40, 10, 41);
	g.fillStyle = shade;
	g.fillRect(x + 1.5, y - 40, 3.5, 41);
	oval(g, x, y - 40, 5, 2.4, top);
}

export class GroveField {
	readonly el = make("div", "lp-field");
	private readonly canvas = make("canvas", "lp-field-scene");
	private readonly mini = make("canvas", "lp-field-mini");
	private readonly status = make("p", "lp-sr-only");
	private readonly layer = make("div", "lp-field-layer");
	private readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;

	private view: FieldView | null = null;
	private ground: { key: string; image: HTMLCanvasElement } | null = null;
	private foot: ({ key: string; deep: number } & ReturnType<typeof paintFoot>) | null = null;
	private camera = { x: 0, y: 0 };
	private width = 0;
	private height = 0;
	/** How large the field is drawn, before the learner zooms, and how far they have zoomed. */
	private base = 1;
	private zoom = savedZoom();
	private glide: { at: number; lasts: number; from: Look; to: Look } | null = null;
	/** How much of the right side lies under a menu, in pixels. The grove moves over to the rest. */
	private covered = 0;
	/** The view to go back to once the menu is closed. */
	private before: Look | null = null;
	private browsed = savedBrowsed();
	private readonly fingers = new Map<number, { x: number; y: number }>();
	/** Two fingers on the field: how far apart they began, and the spot between them. */
	private pinch: { gap: number; zoom: number; at: [number, number] } | null = null;
	private placing: Placing | null = null;
	private open: { tree: string } | { thing: string } | { menu: MenuName; item?: string } | null = null;
	private rainOn = new Map<string, number>();
	/** The ground under the trees that were just watered, from when it began to rain there. */
	private wet: { id: string; x: number; y: number; at: number; puddles: Puddle[]; fuller: boolean }[] = [];
	/** The stream has more water than before. The ground as it was stays until the new water comes down. */
	private swell: { image: HTMLCanvasElement; at: number; seen?: boolean } | null = null;
	private grown: { id: string; at: number } | null = null;
	private seen = savedTrees();
	/** The tree that is growing on from where the learner saw it last. */
	private growing: GrowingTree | null = null;
	private readonly painter = new TreePainter(() => this.draw());
	private arrivedAt = 0;
	private raid: Raid | null = null;
	private raidRead = false;
	/** The way in and round whatever stands here, for each kind of animal. */
	private ways: { key: string; all: Ways } | null = null;
	private herd = new Herd();
	private herons = new Herons();
	private elephant = new SneakingElephant();
	private bushes: { key: string; all: ReturnType<typeof bushesAround> } = { key: "", all: [] };
	private visitor = new FlowerVisitor();
	/** The fallen fruit that squirrels have eaten since the page was opened. */
	private readonly fruitTaken = new Set<string>();
	private squirrels = new Squirrels(this.fruitTaken);
	private timer = 0;
	private told: { message: string; until: number } | null = null;
	private story: { index: number; at: number; reader?: HTMLElement } | null = null;
	private readonly tools = make("div", "lp-field-tools");
	private readonly sound = new GroveSound({
		where: () => (!this.el.isConnected || !this.view ? "away" : this.menu || this.story ? "behind" : "here"),
		recording: (name) => {
			const file = `grove/${name}.mp3`;
			return isCourseMedia(file) ? courseMediaUrl(file) : null;
		},
	});
	/** What an elephant was last heard doing, and when. */
	private heard = { doing: "", at: 0 };
	private raidHeard: Raid | null = null;
	private hadBird = false;
	private nextLow = 0;
	private readonly soundTool = button("", "", () => this.turnSound(!this.sound.on));
	private readonly storyTool: HTMLButtonElement;
	private readonly mapTool: HTMLButtonElement;
	private readonly fullTool: HTMLButtonElement;
	private readonly zoomIn = button(icon("in"), "", () => this.zoomBy(ZOOM_STEP));
	private readonly zoomOut = button(icon("out"), "", () => this.zoomBy(1 / ZOOM_STEP));
	/** By place id: the image of the Buddha that belongs there. */
	private readonly reliefs = new Map<string, HTMLImageElement>();
	private drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
	private frame = 0;
	private ring: { key: string; spots: RingSpot[] } = { key: "", spots: [] };
	/** When each new stone starts to come down. */
	private readonly laidAt = new Map<string, number>();
	private scrolled = { menu: "", top: 0 };

	constructor(private readonly events: FieldEvents) {
		this.canvas.tabIndex = 0;
		this.canvas.setAttribute("role", "application");
		this.mini.width = 208;
		this.mini.height = Math.round((208 * FIELD.height) / (FIELD.right - FIELD.left));
		this.mini.setAttribute("aria-hidden", "true");
		this.status.setAttribute("role", "status");
		this.fullTool = button("", "", () => this.fill(!this.isFull));
		const zoom = make("div", "lp-field-zoom", this.soundTool, this.fullTool, this.zoomIn, this.zoomOut);
		for (const [node, name] of [
			[this.zoomIn, "Zoom in"],
			[this.zoomOut, "Zoom out"],
		] as const) {
			node.title = name;
			node.setAttribute("aria-label", name);
		}
		this.el.append(this.canvas, this.mini, zoom, this.tools, this.layer, this.status);
		const course = button([icon("book"), "Course"], "lp-field-tool lp-field-course", () => {
			if (this.menu === "course") this.closeCard();
			else this.openMenu("course");
		});
		const map = button(icon("map"), "lp-field-tool lp-field-map", () => this.events.map());
		map.title = "Map";
		this.mapTool = map;
		this.storyTool = button(icon("info"), "lp-field-tool lp-field-info", () => this.tell(-1));
		this.storyTool.title = "What happened here";
		this.fill(false);
		this.showSound();
		// Browsers let a page sound only once it was pressed, so a learner who had it on hears it from the first press.
		for (const press of ["pointerup", "keydown"]) this.el.addEventListener(press, () => this.sound.wake());
		document.addEventListener("fullscreenchange", () => {
			if (!document.fullscreenElement && this.isFull) this.fill(false);
		});
		this.tools.append(course, map, this.storyTool);
		new ResizeObserver(() => this.resize()).observe(this.el);
		new MutationObserver(() => this.draw()).observe(document.documentElement, {
			attributeFilter: ["class"],
		});
		// A menu that is drawn again stays where the learner had scrolled to.
		this.layer.addEventListener(
			"scroll",
			({ target }) => {
				if (target instanceof HTMLElement)
					this.scrolled = { menu: this.menuKey(), top: target.scrollTop };
			},
			true,
		);
		this.listen();
	}

	private turnSound(on: boolean): void {
		this.sound.turn(on);
		this.showSound();
	}

	private showSound(): void {
		const { on } = this.sound;
		this.soundTool.replaceChildren(icon(on ? "sound" : "silent"));
		this.soundTool.title = on ? "Turn the sound off" : "Hear the grove";
		this.soundTool.setAttribute("aria-label", "Sound of the grove");
		this.soundTool.setAttribute("aria-pressed", String(on));
	}

	/** Lets something at this spot of the field be heard, from the side where it is seen. */
	private hear(cue: Cue, x: number, after = 0): void {
		const side = ((x - this.camera.x) * this.scale) / (this.width / 2);
		this.sound.cue(cue, { pan: side * 0.8, far: Math.min(0.6, 0.12 + Math.max(0, Math.abs(side) - 0.8)) }, after);
	}

	/** The menu that is open, if any. */
	get menu(): MenuName | null {
		return this.open && "menu" in this.open ? this.open.menu : null;
	}

	/** The practice of words is on screen. */
	get isShowingWords(): boolean {
		return this.menu === "words" && Boolean(this.layer.querySelector(".lp-practice"));
	}

	/** Close whatever is open over the grove. */
	clear(): void {
		this.open = null;
		this.story = null;
		this.showLayer();
	}

	/** The learner goes to another grove. Nothing that happens in this one goes on there. */
	leave(): void {
		this.growing?.stop();
		Object.assign(this, {
			view: null,
			open: null,
			story: null,
			placing: null,
			growing: null,
			raid: null,
		});
		Object.assign(this, { grown: null, told: null, glide: null, before: null, covered: 0 });
		this.rainOn.clear();
		this.wet = [];
		this.swell = null;
		this.laidAt.clear();
		this.herd = new Herd();
		this.herons = new Herons();
		this.elephant = new SneakingElephant();
		this.visitor = new FlowerVisitor();
		this.squirrels = new Squirrels(this.fruitTaken);
		this.sound.leave();
		this.layer.replaceChildren();
	}

	/** Which page of a menu is on screen. */
	private menuKey(): string {
		return this.menu ? (this.layer.querySelector(".lp-story")?.getAttribute("aria-label") ?? "") : "";
	}

	update(view: FieldView): void {
		const first = !this.view;
		const { stream = view.stream, place = view.place, land = view.land } = this.view ?? {};
		const rises = view.stream > stream && place === view.place && String(land) === String(view.land);
		if (rises && this.ground && !this.still) {
			this.swell = { image: this.swell?.image ?? this.ground.image, at: performance.now() + 900 };
		}
		this.view = view;
		this.sound.show({
			place: view.place,
			stream: view.stream,
			grown: view.trees.filter(({ state }) => state.size > 1).length,
		});
		useRelief(this.relief, view.place.id);
		this.canvas.setAttribute(
			"aria-label",
			`${view.place.name} grove, ${view.trees.length} trees. Arrow keys look around, plus and minus zoom. The Course button lists the same passages.`,
		);
		const told = view.told.filter(Boolean).length;
		this.storyTool.style.setProperty(
			"--lp-told",
			String(told / (view.told.length + (view.menus.coming ? 1 : 0))),
		);
		this.storyTool.setAttribute(
			"aria-label",
			`What happened here, ${told} of ${view.told.length} parts discovered${view.menus.coming ? ", with more to come" : ""}`,
		);
		this.mapTool.classList.toggle("has-news", Boolean(view.mapNews));
		const waits = view.waitsElsewhere;
		this.mapTool.setAttribute(
			"aria-label",
			`Map of the groves${view.mapNews ? `. ${view.mapNews}` : ""}${waits ? `. ${waits} waiting in other groves` : ""}`,
		);
		this.mapTool.querySelector("b")?.remove();
		if (waits) this.mapTool.append(make("b", "", String(waits)));
		if (first) this.lookAt(this.firstLook());
		if (view.news) this.status.textContent = `${view.news.title}. ${view.news.text}`;
		const hurt = view.trees.find((tree) => tree.before);
		if (hurt) {
			const side = this.raidSide(hurt);
			this.raidRead = false;
			this.lookAt([hurt.x + 120 * side, hurt.y - 110]);
			this.raid = new Raid(
				hurt,
				view.place.cattle ? "cattle" : "elephant",
				side,
				this.waysOf(view),
				this.isInView,
				performance.now(),
			);
			const line = this.raidLine(hurt);
			this.status.textContent = `${line.title}. ${line.text}`;
		} else if (view.knocked.length) {
			const spot = this.spotOf(view.knocked[0]);
			if (spot) this.lookAt([spot.x, spot.y]);
			this.say(`${intrudersOf(view.place).first} came by. ${this.knockedLine(view)}`);
		}
		// Trees that have nothing to show are noted as they stand.
		for (const { id, kind, state } of view.trees) {
			if (this.still || !grownFrom(this.seen, id, lifeOf(state))) this.note(id, state);
		}
		const now = performance.now();
		this.herd.invite(
			view.herd,
			view.land,
			() => this.waysOf(view),
			({ x, y }) => !blockedAt(view.place, view.grove, x, y),
			now,
			this.still,
			() => grassIn(view.land, view.stream, view.green),
			this.isInView,
		);
		if (view.place.squirrels) this.expectSquirrels(view, now);
		if (!this.still) {
			if (view.begun && !view.place.cattle) this.elephant.expect(now);
			this.visitor.expect(this.wildflowers, now);
		}
		this.showLayer();
		this.draw();
	}

	/** Fruit falls from the trees that bear it, inside the clearing, and squirrels live in them. */
	private expectSquirrels(view: FieldView, now: number): void {
		const { land, place } = view;
		const hosts = view.trees
			.filter(
				(tree) =>
					tree.state.fruit === "fruit" &&
					!tree.state.wild &&
					!tree.before &&
					this.growing?.tree.id !== tree.id &&
					this.lifeShown(tree).stage >= 5,
			)
			.map(
				({ id, kind, x, y, state }): Host => ({
					id,
					kind,
					x,
					y,
					scale: treeSize(y) * state.scale,
					shape: shapeOf(id),
				}),
			);
		const ways = this.waysOf(view);
		const isDry = (x: number, y: number) => place.water === "well" || Math.abs(x - streamX(y)) > 52;
		const open = (spot: { x: number; y: number }) =>
			isCleared(land, spot.x, spot.y) && isDry(spot.x, spot.y) && ways.isOpen("deer", spot);
		this.squirrels.see(hosts, dayNumber(Date.now()), open, now, this.still);
	}

	private note(id: string, state: TreeState): void {
		const seen = noteSeen(this.seen, id, lifeOf(state));
		if (seen === this.seen) return;
		this.seen = seen;
		try {
			localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
		} catch {
			// Without storage, a tree is not shown growing on the next visit.
		}
	}

	/** How many pixels of the screen one unit of a tree's picture takes up. */
	private sharpness({ y, state }: FieldTree): number {
		return treeSize(y) * state.scale * this.scale * Math.min(2, window.devicePixelRatio || 1);
	}

	/** What to show of a tree: how it stood when the learner saw it last, until it grows on from there. */
	private lifeShown({ id, kind, state }: FieldTree): Life {
		const now = lifeOf(state);
		return (!this.still && this.raid?.tree.id !== id && grownFrom(this.seen, id, now)) || now;
	}

	/** One tree after another grows to where practice has brought it, once nothing covers the grove. */
	private growNext(trees: readonly FieldTree[], now: number): void {
		const { growing } = this;
		if (growing && !trees.some(({ id }) => id === growing.tree.id)) {
			growing.stop();
			this.growing = null;
		}
		if (this.growing || !this.painter.isIdle || this.raid || this.open || this.story || this.placing)
			return;
		for (const tree of trees) {
			const { id, kind, state } = tree;
			const from = this.lifeShown(tree);
			const to = lifeOf(state);
			if (from.stage === to.stage && from.torn === to.torn) continue;
			const shape = shapeOf(id);
			const sharp = this.sharpness(tree);
			const old = this.painter.picture(kind, from, shape, sharp, now);
			if (!old) continue;
			// Its new look will be ready when it gets there.
			this.painter.picture(kind, to, shape, sharp, now);
			this.growing = new GrowingTree(
				{ id, kind, shape, from, to, sharp: Math.min(2, sharp) },
				this.painter,
				old.image,
			);
			this.note(id, state);
			if (!this.before && !this.isInSight({ x: tree.x, y: tree.y - 100 }))
				this.lookAt([tree.x, tree.y - 110]);
			return;
		}
	}

	/** Begin choosing a spot for a passage's tree. */
	startPlanting(seedId: string, kind: TreeKind): void {
		this.begin({ seedId, kind });
	}

	/** Open a menu, on one of its items if given. */
	openMenu(menu: MenuName, item?: string): void {
		const { due, known, rest, elsewhere } = (this.view as FieldView).menus;
		// One passage needs no choosing.
		if (menu === "recall" && due.length === 1) return this.events.recall([due[0].id]);
		if (menu === "recall" && !due.length && !known.length && !elsewhere()) {
			this.open = null;
			return this.say(rest);
		}
		if (this.menu !== menu) this.events.opens(menu);
		this.open = { menu, item };
		this.showLayer();
		this.layer.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
	}

	/** Say something short that goes away by itself. */
	say(message: string): void {
		this.told = { message, until: performance.now() + TOLD_MS };
		this.status.textContent = message;
		// An open menu stays as it is, with whatever is in focus.
		if (!this.menu) this.showLayer();
		this.draw();
	}

	/** Let rain fall on the trees that were just practised. */
	rain(ids: string[]): void {
		const at = performance.now() + 300;
		for (const id of ids) this.rainOn.set(id, at);
		const tree = this.view?.trees.find((entry) => ids.includes(entry.id));
		if (tree) this.lookAt([tree.x, tree.y - 60]);
		if (tree && !this.still) this.hear("rain", tree.x, 0.2);
		if (!this.still) this.wet = [...this.wet.filter(({ id }) => !ids.includes(id)), ...this.wetUnder(ids, at)];
		if (this.swell) this.swell.at = at + RISE_AFTER_MS;
		this.draw();
	}

	/** The ground gets damp under each watered tree. Inside the wall, a stream that runs gets a little fuller from it. */
	private wetUnder(ids: string[], at: number): typeof this.wet {
		const { view } = this;
		if (!view) return [];
		return view.trees
			.filter(({ id }) => ids.includes(id))
			.map(({ id, x, y, state }) => ({
				id,
				x,
				y,
				at,
				puddles: puddlesUnder({ x, y }),
				// A stream that rises for good shows that by itself. A dry bed soaks up what little comes.
				fuller: !state.wild && view.stream >= 2 && !this.swell,
			}));
	}

	private get isFull(): boolean {
		return this.el.classList.contains("is-full");
	}

	/** The grove over the whole page, and over the whole screen where the browser allows it. */
	private fill(full: boolean): void {
		const label = full ? "Leave full screen" : "Full screen";
		this.el.classList.toggle("is-full", full);
		this.fullTool.replaceChildren(icon(full ? "small" : "full"));
		this.fullTool.title = label;
		this.fullTool.setAttribute("aria-label", label);
		if (full) document.documentElement.requestFullscreen?.().catch(() => {});
		else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
	}

	/* ---------- camera ---------- */

	private firstLook(): [number, number] {
		const { trees, place, land, begun } = this.view as FieldView;
		const [x, y, rx] = land;
		// On arriving somewhere new, the learner sees where it is.
		if (!begun && place.scene) return [x, 0];
		// A wide screen shows the whole clearing. A narrow one starts at a tree that needs something.
		if (rx * 2 < this.width / this.scale) return [x + 40, y - 50];
		const tree = trees.find((entry) => entry.state.due) ?? trees[0];
		return tree ? [tree.x + 60, tree.y - 60] : [x + 90, y - 40];
	}

	private get scale(): number {
		return this.base * this.zoom;
	}

	/** The zoom at which the whole clearing and the sun are in view. */
	private get farthest(): number {
		const { width, height, view } = this;
		const [cx, , rx] = view?.land ?? [0, 0, FIELD.right];
		// A tall screen is only as wide as the clearing, or it would be nearly all sky.
		const across = 2 * Math.max(rx + 70, Math.abs(orbAt(Date.now())[0] - cx) + 60);
		const fit = Math.max(
			width / (FIELD.right - FIELD.left),
			Math.min(width / across, height / FIELD.height),
		);
		return Math.min(1, fit / this.base);
	}

	/** Whether more than the field fits from top to bottom. */
	private get tall(): boolean {
		return this.height / this.scale > FIELD.height + 1;
	}

	private lookAt(spot: readonly [number, number]): void {
		if (this.before) {
			this.zoom = Math.max(this.farthest, this.before.zoom);
			this.covered = 0;
			this.before = null;
		}
		this.pan(spot);
		// Only whoever moves the grove looks down past its edge.
		this.camera.y = Math.min(this.camera.y, this.footAt(this.zoom));
		this.zoomChanged();
	}

	/** How much an open menu covers. A glide that stops halfway must not leave the grove standing aside for nothing. */
	private get aside(): number {
		return this.before ? this.covered : 0;
	}

	/** How far down the middle of the view is when the field ends at the foot of it, above the buttons if all of it fits. */
	private footAt(zoom: number): number {
		const scale = this.base * zoom;
		const isTall = this.height / scale > FIELD.height + 1;
		return FIELD.height + ((isTall ? FOOT : 0) - this.height / 2) / scale;
	}

	private pan([x, y]: readonly [number, number]): void {
		this.glide = null;
		this.covered = this.aside;
		this.camera = { x, y };
		this.clampCamera();
	}

	private get look(): Look {
		return { ...this.camera, zoom: this.zoom, covered: this.covered };
	}

	private glideTo(to: Look, lasts: number): void {
		if (this.still) this.show(to);
		else this.glide = { at: performance.now(), lasts, from: this.look, to };
		this.draw();
	}

	/** The whole clearing in the part of the view that a menu leaves free, or null if that is too narrow. */
	private lookBeside(covered: number): Look | null {
		const free = this.width - covered;
		if (!this.view || free < FREE_LEAST) return null;
		const [x, y, rx, ry] = this.view.land;
		const fit = Math.min(free / (2 * rx + 200), this.height / (2 * ry + 210));
		const zoom = Math.min(this.before?.zoom ?? this.zoom, fit / this.base);
		return { x: x + 25 + covered / 2 / (this.base * zoom), y: y - 20, zoom, covered };
	}

	/** Moves the grove out from under an open menu, and back once it is closed. */
	private makeRoom(panel: HTMLElement | null): void {
		const covered = panel ? this.width - panel.offsetLeft : 0;
		const look = panel && this.lookBeside(covered);
		if (look) {
			if (this.before && (this.glide?.to.covered ?? this.covered) === covered) return;
			this.before ??= this.look;
			this.glideTo(look, MAKE_ROOM_MS);
		} else if (this.before) {
			const back = { ...this.before, zoom: Math.max(this.farthest, this.before.zoom) };
			this.before = null;
			this.glideTo(back, MAKE_ROOM_MS);
		}
	}

	private zoomBy(by: number): void {
		const { zoom, camera } = this;
		const { land } = this.view as FieldView;
		let to = Math.min(CLOSEST, Math.max(this.farthest, zoom * by));
		// A last small step would hardly show.
		if (to < this.farthest * 1.15) to = this.farthest;
		saveZoom(to);
		// Seen whole on a tall screen, the middle is sky. Go back in to the clearing instead.
		const look = {
			x: to === this.farthest ? land[0] : camera.x,
			// Someone who looks at the pool goes on looking at it.
			y:
				camera.y > this.footAt(zoom) + 1
					? camera.y
					: Math.min(by > 1 && this.tall ? land[1] : camera.y, this.footAt(to)),
			zoom: to,
			covered: this.aside,
		};
		this.glideTo(look, GLIDE_MS);
	}

	/** Zoom so that a spot of the field stays under the pointer or the fingers. */
	private zoomAt(zoom: number, [x, y]: [number, number], sx: number, sy: number): void {
		this.glide = null;
		const next = Math.min(CLOSEST, Math.max(this.farthest, zoom));
		saveZoom(next);
		if (this.before) this.before.zoom = next;
		const scale = this.base * next;
		this.show({
			covered: this.aside,
			zoom: next,
			x: x - (sx - this.width / 2) / scale,
			y: y - (sy - this.height / 2) / scale,
		});
		this.draw();
	}

	private show({ x, y, zoom, covered }: Look): void {
		this.zoom = zoom;
		this.covered = covered;
		this.camera = { x, y };
		this.clampCamera();
		this.zoomChanged();
		if ((this.open && !this.menu) || this.placing?.stage === "chosen") this.showLayer();
	}

	private zoomChanged(): void {
		const land = this.view?.land;
		this.mini.hidden = Boolean(land && this.width / this.scale > land[2] * 2 + 60);
		this.zoomIn.disabled = this.zoom >= CLOSEST;
		this.zoomOut.disabled = this.zoom <= this.farthest;
	}

	private clampCamera(): void {
		const halfW = this.width / 2 / this.scale;
		const halfH = this.height / 2 / this.scale;
		this.camera.x = Math.min(
			FIELD.right - halfW + this.covered / this.scale,
			Math.max(FIELD.left + halfW, this.camera.x),
		);
		// When more than the field fits, the land stays at the foot and the sky rises above it.
		const highest = Math.min(halfH, this.footAt(this.zoom));
		this.camera.y = Math.min(FIELD.height + BELOW / this.scale - halfH, Math.max(highest, this.camera.y));
	}

	private toScreen(x: number, y: number): [number, number] {
		return [
			(x - this.camera.x) * this.scale + this.width / 2,
			(y - this.camera.y) * this.scale + this.height / 2,
		];
	}

	private toField(x: number, y: number): [number, number] {
		return [
			(x - this.width / 2) / this.scale + this.camera.x,
			(y - this.height / 2) / this.scale + this.camera.y,
		];
	}

	private resize(): void {
		const top = Math.round(this.el.getBoundingClientRect().top + window.scrollY);
		this.el.style.setProperty("--lp-field-top", `${top}px`);
		const { width, height } = this.el.getBoundingClientRect();
		if (!width || !height) return;
		const first = !this.width;
		const ratio = Math.min(2, window.devicePixelRatio || 1);
		this.width = width;
		this.height = height;
		this.canvas.width = width * ratio;
		this.canvas.height = height * ratio;
		this.canvas.getContext("2d")?.setTransform(ratio, 0, 0, ratio, 0, 0);
		// A young grove is seen from closer, so one sprout does not look lost.
		const close = (this.view?.trees.length ?? 0) < 3 ? 1.2 : 1;
		this.base = Math.max(width / 1400, height / 900) * close;
		this.zoom = Math.max(this.farthest, this.zoom);
		if (first && this.view) this.lookAt(this.firstLook());
		const beside = this.before && this.lookBeside(this.glide?.to.covered ?? this.covered);
		if (beside) {
			this.glide = null;
			Object.assign(this, { zoom: beside.zoom, covered: beside.covered });
			this.camera = { x: beside.x, y: beside.y };
		}
		this.clampCamera();
		this.zoomChanged();
		// The same things are drawn again, so the keyboard stays where it was.
		const inLayer = () => [
			...this.layer.querySelectorAll<HTMLElement>("a, button, input, select, [tabindex]"),
		];
		const held = inLayer().findIndex((node) => node === document.activeElement);
		this.showLayer();
		if (held >= 0) inLayer()[held]?.focus({ preventScroll: true });
		this.draw();
	}

	/* ---------- drawing ---------- */

	/** Draws once, and again only while something is moving. */
	private draw(): void {
		if (this.frame) return;
		this.frame = requestAnimationFrame((now) => {
			this.frame = 0;
			if (!this.el.isConnected) return;
			window.clearTimeout(this.timer);
			if (this.paint(now)) this.draw();
			else {
				// Nothing moves now, but something may later.
				const wait = this.still
					? Infinity
					: this.herd.present || this.herons.present
						? IDLE_MS
						: this.elephant.tracks(now).length
							? FADE_MS
							: Math.min(
									this.elephant.wait(now),
									this.visitor.wait(now),
									this.squirrels.wait(now),
									this.herons.wait(now),
								);
				if (wait < Infinity)
					this.timer = window.setTimeout(() => this.draw(), Math.max(IDLE_MS, wait));
			}
		});
	}

	/** Footprints show on the grass, not on the bushes. */
	private isInBush(view: FieldView, x: number, y: number): boolean {
		return this.bushesOf(view).some(
			(bush) => Math.abs(bush.x - x) < 34 * bush.size && y < bush.y + 4 && y > bush.y - 30 * bush.size,
		);
	}

	private bushesOf({ place, land, way, road, ringDone, stream }: FieldView): Bush[] {
		const pool = ringDone && stream === 3;
		const key = `${place.id} ${land} ${pool} ${way} ${road}`;
		if (this.bushes.key !== key)
			this.bushes = { key, all: bushesAround(land, pool, way, road, place.scene) };
		return this.bushes.all;
	}

	/** Leaves that an elephant pulls at, a branch it breaks, water it stirs, a small bird that has come to a flower, and the cattle. */
	private hearAnimals(now: number): void {
		const { raid } = this;
		if (raid?.isBroken(now) && this.raidHeard !== raid) {
			this.raidHeard = raid;
			this.hear("branch", raid.tree.x);
		}
		const at = raid || this.story || this.placing ? null : this.elephant.at(now);
		const doing = at?.stands ? (this.elephant.comesTo ?? "") : "";
		const again = doing === "drink" ? DRINK_AGAIN_MS : EAT_AGAIN_MS;
		if (at && doing && (doing !== this.heard.doing || now - this.heard.at > again)) {
			this.hear(doing === "drink" ? "splash" : "rustle", at.x);
			this.heard = { doing, at: now };
		} else if (!doing) this.heard.doing = "";
		const bird = this.visitor.birdAt(now);
		if (bird && !this.hadBird) this.hear("smallBird", bird.x, 0.4);
		this.hadBird = Boolean(bird);
		// Cattle that graze low now and then.
		if (!this.view?.place.cattle || !this.herd.present) this.nextLow = 0;
		else if (!this.nextLow) this.nextLow = now + 7000 + Math.random() * 9000;
		else if (now > this.nextLow) {
			this.sound.cue("cow", { pan: Math.random() - 0.5, far: 0.45 });
			this.nextLow = now + 50_000 + Math.random() * 90_000;
		}
	}

	/** Where animals can walk now. It is only worked out again when something they walk round has changed. */
	private waysOf(view: FieldView): Ways {
		const { place, land, ring, ringDone, gate, gateOpen, begun, road, grove, trees } = view;
		const things = Object.entries(grove.things[place.id] ?? {});
		const closed = gate && !gateOpen;
		const key = [
			place.id,
			land,
			ring.map(({ met, stones }) => (met ? stones : 0)).join(""),
			closed,
			road,
			this.bushes.key,
			...trees.map(({ x, y, state }) => `${x} ${y} ${state.size}`),
			...things.map(([id, { x, y }]) => `${id} ${x} ${y}`),
		].join();
		if (this.ways?.key !== key) {
			const stones = this.ringOf(view).map(({ x, y, gap }, n) => ({
				x,
				y,
				gap,
				high: ring[n].met ? ring[n].stones : 0,
			}));
			const solids = [
				...trees.map(({ x, y, state }) => ({ x, y, room: 14 + state.size * 7 })),
				...things.map(([id, { x, y }]) => ({
					x,
					y,
					room: THING_ART[thingOf(id) as ThingId].wide * 0.8,
				})),
			];
			const bushes = begun ? this.bushesOf(view) : [];
			const posts = ringDone && place.water !== "well";
			this.ways = { key, all: new Ways({ land, stones, closed, posts, road, solids, bushes }) };
		}
		return this.ways.all;
	}

	/** An elephant took another mouthful, so less of the plant is left. */
	private browse(now: number): void {
		const meal = this.elephant.meal(now);
		if (!meal || meal.bites <= eatenOf(this.browsed, meal.plant, Date.now())) return;
		this.browsed = bite(this.browsed, meal.plant, Date.now());
		saveBrowsed(this.browsed);
	}

	private get wildflowers(): Placed[] {
		const { grove, place } = this.view as FieldView;
		return grove.wild[place.id] ?? [];
	}

	private get relief(): HTMLImageElement {
		const id = this.view?.place.id ?? "";
		let image = this.reliefs.get(id);
		if (!image) {
			image = new Image();
			image.addEventListener("load", () => this.draw());
			image.src = buddhaOf(id).src;
			this.reliefs.set(id, image);
		}
		return image;
	}

	private isInSight = ({ x, y }: { x: number; y: number }): boolean =>
		(x - this.camera.x) * this.scale > 30 - this.width / 2 &&
		(x - this.camera.x) * this.scale < this.width / 2 - this.covered - 30 &&
		Math.abs(y - this.camera.y) * this.scale < this.height / 2 - 60;

	/** Any part of an elephant that stands here can be seen. */
	private isInView = ({ x }: { x: number; y: number }): boolean =>
		Math.abs(x - this.camera.x) * this.scale < this.width / 2 + 190 * this.scale;

	private groundImage(dark: boolean): HTMLCanvasElement {
		const { place, land, begun, way, road, stream, green, ringDone, ripe } = this.view as FieldView;
		const { scene } = place;
		const pool = ringDone && stream >= 3;
		const now = Date.now();
		const wild = this.wildflowers;
		const eaten = (bush: Bush) => eatenOf(this.browsed, bush, now);
		const key = [
			place.id,
			land,
			begun,
			way,
			road,
			stream,
			pool,
			green,
			ripe,
			wild.length,
			wild.at(-1)?.at,
			dark,
			orbAt(now)[0],
			...Object.values(this.browsed).map(({ bites }) => bites),
		].join();
		if (this.ground?.key !== key) {
			this.ground = {
				key,
				image: paintGround(land, {
					scene,
					begun,
					way,
					road,
					stream,
					pool,
					green,
					ripe,
					wild,
					eaten,
					dark,
					now,
				}),
			};
		}
		return this.ground.image;
	}

	/** What grows below the field, as far down as one can look. */
	private footImage(dark: boolean): ReturnType<typeof paintFoot> {
		const { begun, ringDone, stream } = this.view as FieldView;
		const pool = ringDone && stream >= 3;
		const deep = Math.ceil(BELOW / this.scale / 200) * 200;
		const now = Date.now();
		const key = [begun, pool, dark, hourOf(now), Math.round(orbAt(now)[0])].join();
		if (this.foot?.key !== key || this.foot.deep < deep)
			this.foot = { key, deep, ...paintFoot(deep, { begun, pool, dark, now }) };
		return this.foot;
	}

	/** The land goes on under a menu, past the edge of the field: the same again, without a second sun. */
	private paintBeyond(paintLand: () => void): void {
		const { left, right } = FIELD;
		const g = this.canvas.getContext("2d");
		if (!g) return;
		const isSunNear = orbAt(Date.now())[0] > (left + right) / 2;
		g.save();
		g.translate(isSunNear ? right - left : 2 * right, 0);
		g.scale(isSunNear ? 1 : -1, 1);
		paintLand();
		g.restore();
	}

	/** Returns true while there is more to animate. */
	private paint(now: number): boolean {
		const g = this.canvas.getContext("2d");
		const view = this.view;
		if (!g || !view || !this.width) return false;
		const dark = document.documentElement.classList.contains("dark");
		const ground = this.groundImage(dark);
		const gliding = this.glide;
		if (gliding) {
			const part = Math.min(1, Math.max(0, now - gliding.at) / gliding.lasts);
			const mix = (a: number, b: number) => a + (b - a) * (1 - (1 - part) ** 3);
			const { from, to } = gliding;
			this.show({
				x: mix(from.x, to.x),
				y: mix(from.y, to.y),
				zoom: part < 1 ? mix(from.zoom, to.zoom) : to.zoom,
				covered: mix(from.covered, to.covered),
			});
			if (part === 1) this.glide = null;
		}
		g.save();
		g.clearRect(0, 0, this.width, this.height);
		g.translate(this.width / 2, this.height / 2);
		g.scale(this.scale, this.scale);
		g.translate(-this.camera.x, -this.camera.y);
		const above = this.height / 2 / this.scale - this.camera.y;
		const paintLand = () => {
			g.drawImage(ground, FIELD.left, 0, FIELD.right - FIELD.left, FIELD.height);
			if (this.camera.y + this.height / 2 / this.scale > FIELD.height - 80) {
				const { image, from } = this.footImage(dark);
				g.drawImage(image, FIELD.left, from);
			}
			this.paintSwell(g, now);
			if (above > 0) paintSkyAbove(g, above, dark, Date.now());
		};
		paintLand();
		if (this.camera.x + this.width / 2 / this.scale > FIELD.right) this.paintBeyond(paintLand);
		this.drawStones(g, view);

		let moving = Boolean(this.glide ?? this.swell);
		const items: { y: number; draw: () => void }[] = [];
		const things = view.grove.things[view.place.id] ?? {};
		/** What the quest brings: the Buddha’s image, or the stupa. */
		const gift = things.buddha ?? things.stupa;
		const arriving = this.still || !this.arrivedAt ? 1 : Math.min(1, (now - this.arrivedAt) / ARRIVE_MS);
		const hour = hourOf(Date.now());
		const lamps = hour === "night" || hour === "dusk";
		for (const [key, { x, y }] of Object.entries(things)) {
			const id = thingOf(key) as ThingId;
			if (id === "buddha" && arriving < 1) {
				items.push({
					y,
					draw: () => {
						g.globalAlpha = Math.min(1, arriving * 4);
						drawBuddha(g, this.relief, x, y, {
							...buddhaOf(view.place.id),
							light: 1 - arriving,
							lamps,
						});
						g.globalAlpha = 1;
					},
				});
				continue;
			}
			const grow = this.growth(key, now);
			if (grow !== 1) moving = true;
			const relief = id === "buddha" ? this.relief : undefined;
			const lit = lamps && ["buddha", "stupa", "hut"].includes(id);
			items.push({
				y,
				draw: () =>
					this.scaled(g, x, y, grow, () =>
						drawThing(g, id, x, y, {
							relief,
							placeId: view.place.id,
							lamps: lit,
							garland: view.garland && id === "buddha",
							well: id === "well" ? view.well : undefined,
						}),
					),
			});
			if (id === "well" && view.jars) {
				// They stand on the side where the clearing goes on.
				const side = { x: x + (x > view.land[0] ? -92 : 92), y: y + 20 };
				items.push({ y: side.y, draw: () => drawJars(g, side.x, side.y, 0.9 * depth(side.y)) });
			}
		}
		const gate = gateAt(view.land);
		if (view.gate) {
			items.push({
				y: gate.y,
				draw: () =>
					this.scaled(g, gate.x, gate.y, gateSize(gate), () =>
						drawTheGate(g, gate.x, gate.y, view.gateOpen),
					),
			});
		}
		if (view.questReady) {
			items.push({
				y: gate.y + 1,
				draw: () => drawLeaves(g, gate.x, gate.y - (view.gate ? GATE.tall : 30) * depth(gate.y) - 26),
			});
		}
		items.push(...this.ringStones(g, view, dark, now));
		if (view.ringDone && view.place.water !== "well") items.push(...this.posts(g, view.land, dark));
		for (const [id, at] of this.laidAt) {
			if (now - at > LAY_MS + GLOW_MS || this.still) this.laidAt.delete(id);
			else moving = true;
		}
		if (view.lotus && view.begun) items.push(...this.lotuses(g, view.land, now));
		const { actors, walking } = this.herd.actors(now, depth);
		const busy = this.raid || this.story || this.placing;
		if (view.place.water === "river" && !this.still) {
			const shallows = { land: view.land, stream: view.begun && view.stream === 3, lotus: view.lotus };
			this.herons.move(shallows, this.isInSight, now);
			for (const heron of this.herons.actors(now))
				items.push({ y: heron.y, draw: () => heron.draw(g) });
			if (this.herons.isMoving(now)) moving = true;
		}
		if (this.elephant.isDue(now) && !busy) this.sendElephant(now);
		this.browse(now);
		this.hearAnimals(now);
		const elephants = busy ? [] : this.elephant.actors(now);
		if (!this.still) this.visitor.move(this.wildflowers, this.isInSight, now);
		const visitor = this.visitor.actor(now, depth);
		for (const actor of [...actors, ...elephants, ...(visitor ? [visitor] : [])]) {
			items.push({ y: actor.y, draw: () => actor.draw(g) });
		}
		if (view.place.squirrels) {
			if (!this.still && !busy) this.squirrels.move(this.isInSight, now);
			for (const actor of this.squirrels.actors(now))
				items.push({ y: actor.y, draw: () => actor.draw(g) });
			if (this.squirrels.present) moving = true;
		}
		if (walking || elephants.length || visitor) moving = true;
		for (const { x, y, size, right, left } of this.still ? [] : this.elephant.tracks(now)) {
			if (this.isInBush(view, x, y) || (view.place.water === "river" && y < RIVER.low + 4)) continue;
			items.push({
				y: 0,
				draw: () => {
					g.globalAlpha = left;
					drawFootprint(g, x, y, size, right, dark);
					g.globalAlpha = 1;
				},
			});
		}
		const raid = this.raid;
		const raided = raid && view.trees.find((tree) => tree.id === raid.tree.id);
		if (raid && (!raided || raid.isOver(now) || this.still)) {
			this.raid = null;
			queueMicrotask(() => this.showLayer());
		} else if (raid) {
			moving = true;
			const raider = raid.actor(now);
			items.push({ y: raider.y, draw: () => raider.draw(g) });
			// What it did can be read until it turns to go. Then the menus come back.
			if (raid.isLeaving(now) && !this.raidRead) {
				this.raidRead = true;
				queueMicrotask(() => this.showLayer());
			}
		}
		const event = this.story && view.place.events[this.story.index];
		if (event?.scene && this.story) {
			const since = this.still ? 1 : Math.min(1, (now - this.story.at) / SCENE_MS);
			if (since < 1) moving = true;
			items.push(...this.scene(g, event.scene, since, dark));
		}
		this.growNext(view.trees, now);
		for (const tree of view.trees) {
			if (this.growing) moving = true;
			const grow = this.growth(tree.id, now);
			if (grow !== 1) moving = true;
			const isWhole = raid && raided === tree && tree.before && !raid.isBroken(now);
			// How it looks with its branch gone is drawn beforehand, so that it never blinks.
			if (isWhole)
				this.painter.picture(
					tree.kind,
					lifeOf(tree.state),
					shapeOf(tree.id),
					this.sharpness(tree),
					now,
				);
			const shown = isWhole ? { ...tree, state: tree.before as TreeState } : tree;
			if (tree.state.atRisk)
				items.push({
					y: 0,
					draw: () => (view.place.cattle ? drawHoofprints : drawPrints)(g, tree.x, tree.y, dark),
				});
			items.push({ y: 0, draw: () => this.drawShade(g, shown, grow, dark, now) });
			items.push({ y: tree.y, draw: () => this.drawTree(g, shown, grow, now) });
		}
		const placing = this.placing;
		if (placing && !view.stream && view.place.water !== "well") {
			items.push({ y: 0, draw: () => this.drawCourse(g, view, dark) });
		}
		if (placing && placing.stage !== "none") {
			items.push({ y: placing.y, draw: () => this.drawPlacing(g, placing, dark) });
		}
		if (this.wet.length) {
			// The stream lies under the shade of the trees, and the puddles stand in it.
			items.push({ y: -1, draw: () => this.drawRise(g, view, dark, now) });
			items.push({ y: 0, draw: () => this.drawWet(g, view, dark, now) });
		}
		items.sort((a, b) => a.y - b.y);
		for (const item of items) item.draw();

		if (gift && arriving < 1) {
			moving = true;
			this.drawPetals(g, gift.x, gift.y, arriving);
		}
		if (this.wet.length) moving = true;
		for (const [id, at] of this.rainOn) {
			const tree = view.trees.find((entry) => entry.id === id);
			if (!tree || now - at > RAIN_MS || this.still) {
				this.rainOn.delete(id);
				continue;
			}
			moving = true;
			if (now > at) this.drawRain(g, tree, now);
		}
		g.restore();
		this.paintMini(ground);
		if (this.told) {
			if (now < this.told.until) moving = true;
			else {
				this.told = null;
				if (!this.menu) queueMicrotask(() => this.showLayer());
			}
		}
		return moving;
	}

	/** A thing that was just placed springs up. */
	private growth(id: string, now: number): number {
		if (this.grown?.id !== id || this.still) return 1;
		const part = Math.min(1, Math.max(0, now - this.grown.at) / GROW_MS);
		return part < 1 ? 1 - (1 - part) ** 3 * Math.cos(part * 7) : 1;
	}

	private ringOf({ land, ring, place }: FieldView): RingSpot[] {
		const key = `${place.id} ${land} ${ring.length}`;
		if (this.ring.key !== key)
			this.ring = { key, spots: ringSpots(land, ring.length, place.water !== "well") };
		return this.ring.spots;
	}

	/** The wall, in front of or behind whatever stands near it. */
	private ringStones(
		g: Ctx,
		view: FieldView,
		dark: boolean,
		now: number,
	): { y: number; draw: () => void }[] {
		return this.ringOf(view).flatMap((spot, n) => {
			const word = view.ring[n];
			if (!word.met) return [];
			const laid = this.laidAt.get(word.id);
			const part = laid === undefined || this.still ? 1 : Math.min(1, Math.max(0, now - laid) / LAY_MS);
			const glow = laid === undefined || this.still ? 0 : (now - laid - LAY_MS) / GLOW_MS;
			const look = { depth: depth(spot.y), dark, lift: (1 - part) ** 2 * 90 };
			return [
				{
					y: spot.y,
					draw: () => {
						drawRingWord(g, spot, n, word, look);
						if (glow > 0 && glow < 1) drawGlow(g, spot, glow);
					},
				},
			];
		});
	}

	/** Posts in the stream where it passes the finished wall. A deer slips between them, an elephant can't. */
	private posts(g: Ctx, [, cy, , ry]: Land, dark: boolean): { y: number; draw: () => void }[] {
		return [cy - ry + 6, cy + ry + 6].flatMap((y) =>
			[-1.5, -0.5, 0.5, 1.5].map((k) => {
				const x = streamX(y) + k * 22 * depth(y);
				return { y, draw: () => this.scaled(g, x, y, depth(y), () => drawPost(g, x, y, dark)) };
			}),
		);
	}

	private spotOf(wordId: string): RingSpot | undefined {
		const { view } = this;
		return view ? this.ringOf(view)[view.ring.findIndex(({ id }) => id === wordId)] : undefined;
	}

	/** New stones come down onto the wall, one after another, beside an open menu. */
	lay(ids: string[]): void {
		const at = performance.now() + 300;
		ids.forEach((id, i) => this.laidAt.set(id, at + i * LAY_AGAIN_MS));
		// Many stones at once are heard as a few.
		ids.slice(0, 5).forEach((id, i) => this.hear("stone", this.spotOf(id)?.x ?? this.camera.x, (300 + LAY_MS * 0.9 + i * LAY_AGAIN_MS) / 1000));
		// Beside an open menu, all of the wall is in view.
		const spot = this.before ? undefined : this.spotOf(ids[0]);
		const beside = this.menu && this.isWide ? 240 / this.scale : 0;
		if (spot) this.lookAt([spot.x + beside, spot.y]);
		this.draw();
	}

	/** There is room to see the grove beside an open menu. */
	get isWide(): boolean {
		return this.width > 700;
	}

	private scaled(g: Ctx, x: number, y: number, by: number, draw: () => void): void {
		if (by === 1) return draw();
		g.save();
		g.translate(x, y);
		g.scale(by, by);
		g.translate(-x, -y);
		draw();
		g.restore();
	}

	/** Stones from the stream to the gate, one for each new line read. */
	private drawStones(g: Ctx, { place, land, stones }: FieldView): void {
		const gate = gateAt(land);
		const start = streamX(gate.y) + 95;
		// It bends enough to run down through the gate the way the road goes on.
		const bend = Math.max(34, Math.min(62, (gate.x - start) * 0.1));
		for (let i = 0; i < stones; i++) {
			const part = i / (place.planned - 1);
			// The last stone lies midway between the posts.
			const y = gate.y + 2 - Math.sin(part * Math.PI) * bend + (i % 2 ? 8 : -6) * (1 - part);
			drawStone(g, start + (gate.x - 6 - start) * part, y, i, 0.86 * depth(y));
		}
	}

	private lotuses(g: Ctx, [, cy, , ry]: Land, now: number): { y: number; draw: () => void }[] {
		return [-0.42, 0.14, 0.62].map((along, i) => {
			const y = cy + ry * along;
			const x = streamX(y) + (i % 2 ? 10 : -9);
			const lift = this.still ? 0 : Math.sin(now / 700 + i);
			return {
				y,
				draw: () =>
					drawLotus(g, x, y + lift, (["red", "white", "blue"] as const)[i], 1.05 * depth(y)),
			};
		});
	}

	private sendElephant(now: number): void {
		const view = this.view as FieldView;
		const { land, ringDone, stream, place, grove } = view;
		const plants = this.bushesOf(view).filter(
			(bush) => isPlant(bush.kind) && !eatenOf(this.browsed, bush, Date.now()),
		);
		const water =
			place.water === "river" && Math.random() < GROVE_SETTINGS.riverChance
				? "river"
				: stream < 3
					? "none"
					: ringDone
						? "outside"
						: "inside";
		// It keeps off whatever stands by the water, and the buttons don't cover it.
		const open = (spot: { x: number; y: number }) => {
			const [left, top] = this.toScreen(spot.x, spot.y);
			if (water === "river") return top > 150 || left > this.tools.offsetWidth + 70;
			return water === "outside" || blockedAt(place, grove, spot.x, spot.y) !== "taken";
		};
		this.elephant.come(
			land,
			water,
			plants,
			{ ways: this.waysOf(view), inSight: this.isInSight, open },
			now,
		);
		// One that comes to eat or drink is simply there to be noticed.
		const { kinds } = this.elephant;
		if (kinds.length && !this.elephant.comesTo) {
			this.say(
				kinds.includes("calf")
					? "Leaves rustle. An elephant has brought her calf."
					: kinds.length > 1
						? "Leaves rustle. Two elephants are trying to steal a look."
						: ELEPHANT_LINES[Math.floor(Math.random() * ELEPHANT_LINES.length)],
			);
			this.hear("rustle", this.elephant.at(now)?.x ?? land[0]);
		}
	}

	/** It comes out of the nearer woods: -1 left, 1 right. Once the wall is finished, the only way in is on the right. */
	private raidSide({ x }: FieldTree): number {
		const { land, ringDone } = this.view as FieldView;
		return x < land[0] && !ringDone ? -1 : 1;
	}

	/** Where the story takes place: before the Buddha, or in the open. */
	private stage(): [number, number] {
		const { place, grove } = this.view as FieldView;
		const { buddha, stupa } = grove.things[place.id] ?? {};
		// In Kesamutta it is before the stupa.
		const at = buddha ?? stupa;
		return at ? [at.x, at.y] : [place.land[0] + 175, place.land[1] - 120];
	}

	private scene(
		g: Ctx,
		kind: NonNullable<PlaceEvent["scene"]>,
		since: number,
		dark: boolean,
	): { y: number; draw: () => void }[] {
		const [cx, cy] = this.stage();
		const items: { y: number; draw: () => void }[] = [];
		if (kind === "arrive" || kind === "seated") {
			const shown = kind === "arrive" ? since : 1;
			items.push({
				y: 0,
				draw: () => {
					for (let i = 0; i < 26 * shown; i++) {
						const k = i / 25;
						const x = cx + 520 * (1 - k) + Math.sin(k * 5) * 14;
						const y = cy + 40 + 170 * (1 - k) + (i % 2 ? 7 : -5);
						oval(g, x, y, 9, 4.5, dark ? "rgba(255,218,146,.75)" : "rgba(112,70,36,.6)");
					}
				},
			});
		}
		if (kind !== "arrive") {
			FIVE.forEach(([dx, dy], i) => {
				const lit = kind === "all" || (kind === "one" && i === 2);
				items.push({ y: cy + dy, draw: () => drawMonk(g, cx + dx, cy + dy, lit) });
			});
		}
		return items;
	}

	/** Blossoms fall round the image when it is placed. */
	private drawPetals(g: Ctx, x: number, y: number, part: number): void {
		const random = rng(21);
		for (let i = 0; i < 90; i++) {
			const start = random() * 0.6;
			const side = (random() - 0.5) * 560;
			const land = (random() - 0.5) * 120;
			const color = ["#fdf4e4", "#f3c4b4", "#f0c266"][i % 3];
			const fall = Math.min(1, (part - start) / 0.3);
			if (fall <= 0) continue;
			g.globalAlpha = Math.min(1, (1 - part) * 5);
			const px = x + side + Math.sin(fall * 7 + i) * 16 * (1 - fall);
			oval(g, px, y + land - (1 - fall) * 430, 6, 3.4, color, fall * 5 + i);
		}
		g.globalAlpha = 1;
	}

	/** How big a tree is drawn now, while it grows as well. */
	private sizeNow(tree: FieldTree, grow: number, now: number): number {
		const { id, y, state } = tree;
		const growing = this.growing?.tree.id === id ? this.growing : null;
		// A longer passage's tree reaches its larger size as it becomes a full tree.
		const wider =
			growing && growing.tree.from.stage < 3
				? growing.part(now)
				: this.lifeShown(tree).stage < 3
					? 0
					: 1;
		return treeSize(y) * grow * (1 + (state.scale - 1) * wider);
	}

	/** The ground under a tree, with its shade. It lies under a seat that stands there, too. */
	private drawShade(g: Ctx, tree: FieldTree, grow: number, dark: boolean, now: number): void {
		const { id, x, y, state } = tree;
		const growing = this.growing?.tree.id === id ? this.growing : null;
		const s = this.sizeNow(tree, grow, now);
		if (state.wild) drawClearing(g, x, y, grow, dark);
		if (state.evergreen) oval(g, x, y + 3, 122 * s * 1.6, 40 * s * 1.6, "rgba(255,226,140,.5)");
		if (state.size) {
			const size = growing
				? growing.tree.from.stage +
					(growing.tree.to.stage - growing.tree.from.stage) * growing.part(now)
				: this.lifeShown(tree).stage;
			const wide = Math.min(3, size);
			oval(g, x + 6, y + 4, (24 + wide * 22) * grow, (8 + wide * 6) * grow, "rgba(20,50,30,.28)");
		}
	}

	private drawTree(g: Ctx, tree: FieldTree, grow: number, now: number): void {
		const { id, x, y, state, kind } = tree;
		const growing = this.growing?.tree.id === id ? this.growing : null;
		const life = this.lifeShown(tree);
		const s = this.sizeNow(tree, grow, now);
		const box = [
			x - SPRITE.footX * s,
			y - SPRITE.footY * s,
			SPRITE.width * s,
			SPRITE.height * s,
		] as const;
		if (growing) {
			if (!growing.draw(g, ...box, now)) {
				this.growing = null;
				// It may bear fruit now.
				if (this.view?.place.squirrels) this.expectSquirrels(this.view, now);
			}
			return;
		}
		if (state.size) {
			const picture = this.painter.picture(kind, life, shapeOf(id), this.sharpness(tree), now);
			if (!picture) return;
			if (picture.shown < 1) this.draw();
			g.globalAlpha = picture.shown;
			g.drawImage(picture.image, ...box);
			g.globalAlpha = 1;
		} else g.drawImage(treeSprite(kind, state), ...box);
		if (!state.due && !tree.ready) return;
		const top = y - this.treeHeight(tree) - 26;
		// The mark keeps its size on the screen when the whole grove is in view.
		this.scaled(g, x, top + 21, Math.max(1, 0.55 / this.scale), () =>
			this.drawMark(g, x, top, state.due),
		);
	}

	private drawMark(g: Ctx, x: number, top: number, due: boolean): void {
		if (!due) return drawLeaves(g, x, top);
		dot(g, x, top, 21, "#fffdf7");
		// A drop of water: this one is ready for review.
		g.fillStyle = "#4f93ad";
		g.beginPath();
		g.moveTo(x, top - 14);
		g.bezierCurveTo(x + 14, top + 3, x + 9, top + 13, x, top + 13);
		g.bezierCurveTo(x - 9, top + 13, x - 14, top + 3, x, top - 14);
		g.fill();
	}

	private treeHeight({ y, kind, state }: Pick<FieldTree, "y" | "kind" | "state">): number {
		const full = kind === "sal" ? 500 : 440;
		const { a } = momentOf(lifeOf(state).stage);
		const tall = state.size ? 90 + (full - 90) * Math.max(0, (a - 0.1) / 0.9) ** 0.7 : 50;
		return treeSize(y) * state.scale * tall;
	}

	/** Where the water will be one day, shown only while the learner looks for a spot. */
	private drawCourse(g: Ctx, { land: [cx, cy, rx, ry] }: FieldView, dark: boolean): void {
		g.save();
		g.beginPath();
		g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
		g.clip();
		g.lineWidth = 60;
		g.strokeStyle = "rgba(110,170,200,.28)";
		g.beginPath();
		for (let y = cy - ry - 20; y <= cy + ry + 20; y += 10) g.lineTo(streamX(y), y);
		g.stroke();
		g.restore();
		// The label stays readable however far the learner has zoomed out.
		const text = "A stream will run here";
		const size = 15 / this.scale;
		const y = cy + ry * 0.5;
		const x = streamX(y);
		g.font = `600 ${size}px ${getComputedStyle(this.el).fontFamily}`;
		g.textAlign = "center";
		g.textBaseline = "middle";
		const wide = g.measureText(text).width + size * 1.6;
		g.fillStyle = dark ? "rgba(20,44,52,.9)" : "rgba(255,255,255,.88)";
		g.beginPath();
		g.roundRect(x - wide / 2, y - size, wide, size * 2, size);
		g.fill();
		g.fillStyle = dark ? "#cfe6ee" : "#2c5a6b";
		g.fillText(text, x, y);
	}

	private drawPlacing(g: Ctx, { what, x, y }: Placing, dark: boolean): void {
		const open = !this.blocked(x, y);
		g.lineWidth = 5;
		g.strokeStyle = open ? "#fff6d2" : "#c9553a";
		g.setLineDash([12, 9]);
		g.beginPath();
		g.ellipse(x, y, 66, 24, 0, 0, Math.PI * 2);
		g.stroke();
		g.setLineDash([]);
		g.globalAlpha = open ? 0.85 : 0.4;
		if ("thing" in what) {
			drawThing(g, what.thing, x, y, {
				relief: what.thing === "buddha" ? this.relief : undefined,
				placeId: this.view?.place.id,
				well: 1,
			});
		} else {
			const state: TreeState = {
				size: 1,
				scale: 1,
				fruit: "none",
				full: 0,
				broken: false,
				evergreen: false,
				due: false,
				atRisk: false,
				wild: !isWithin((this.view as FieldView).land, x, y),
			};
			const now = performance.now();
			const tree = { id: "", title: "", status: "", ready: false, kind: what.kind, x, y, state };
			this.drawShade(g, tree, 1, dark, now);
			this.drawTree(g, tree, 1, now);
		}
		g.globalAlpha = 1;
	}

	private drawRain(g: Ctx, tree: FieldTree, now: number): void {
		const random = rng(3);
		const top = Math.max(150, this.treeHeight(tree) + 40);
		g.strokeStyle = "rgba(95,160,190,.8)";
		g.lineWidth = 3;
		g.lineCap = "round";
		for (let i = 0; i < 34; i++) {
			const x = tree.x - 90 + random() * 180;
			const y = tree.y - top + ((now * 0.45 + random() * top) % top);
			g.beginPath();
			g.moveTo(x, y);
			g.lineTo(x - 2, y + 13);
			g.stroke();
		}
		oval(g, tree.x - 30, tree.y - top - 8, 58, 22, "rgba(240,245,240,.9)");
		oval(g, tree.x + 26, tree.y - top - 16, 64, 27, "rgba(240,245,240,.9)");
	}

	/** Move over so far that a stream that rises after rain is in sight beside the tree. */
	private showStream(): void {
		const tree = this.wet.at(-1);
		if (!tree || this.menu) return;
		const y = tree.y + 46;
		const x = streamX(y);
		if ([-70, 70].every((aside) => this.isInSight({ x: x + aside, y }))) return;
		this.glideTo({ ...this.look, x: (tree.x + x) / 2, y: (tree.y + y) / 2 - 60 }, LOOK_OVER_MS);
	}

	/** The new water comes down the stream from the hills. Below it, the ground still is as it was. */
	private paintSwell(g: Ctx, now: number): void {
		if (!this.swell) return;
		const { image, at, seen } = this.swell;
		if (now > at - LOOK_OVER_MS && !seen) {
			this.swell.seen = true;
			this.showStream();
		}
		const part = Math.max(0, now - at) / SWELL_MS;
		if (part >= 1) {
			this.swell = null;
			return;
		}
		const { left, right, height } = FIELD;
		const front = height * (0.14 + 0.86 * part);
		const from = (front / height) * image.height;
		g.drawImage(image, 0, from, image.width, image.height - from, left, front, right - left, height - front);
	}

	/** The stream is a little fuller beside each tree that was just watered. */
	private drawRise(g: Ctx, view: FieldView, dark: boolean, now: number): void {
		for (const { y, at, fuller } of this.wet)
			if (fuller) drawFuller(g, view, { y: y + 40, full: fullAt(now - at) }, dark, Date.now());
	}

	/** Rain darkens the ground under a tree and gathers in small puddles, until all of it has soaked in. */
	private drawWet(g: Ctx, view: FieldView, dark: boolean, now: number): void {
		this.wet = this.wet.filter(({ at }) => now - at < WET_MS);
		for (const { x, y, at, puddles } of this.wet) {
			drawDamp(g, { x, y }, dampAt(now - at), view.stream);
			for (const puddle of puddles) drawPuddle(g, puddle, now - at, RAIN_MS, dark);
		}
	}

	private paintMini(ground: HTMLCanvasElement): void {
		const g = this.mini.getContext("2d");
		if (!g || this.mini.hidden || !this.view) return;
		const s = this.mini.width / (FIELD.right - FIELD.left);
		g.drawImage(ground, 0, 0, this.mini.width, this.mini.height);
		for (const { x, y, state } of this.view.trees) {
			dot(g, (x - FIELD.left) * s, y * s, 5, "#fffdf7");
			dot(g, (x - FIELD.left) * s, y * s, 3.6, state.wild ? "#c9703a" : "#2f6b46");
		}
		const { buddha, stupa } = this.view.grove.things[this.view.place.id] ?? {};
		const gift = buddha ?? stupa;
		if (gift) dot(g, (gift.x - FIELD.left) * s, gift.y * s, 5, "#e6b143");
		const [left, top] = this.toField(0, 0);
		g.strokeStyle = "#fffdf7";
		g.lineWidth = 3;
		g.strokeRect(
			(left - FIELD.left) * s,
			top * s,
			(this.width / this.scale) * s,
			(this.height / this.scale) * s,
		);
	}

	/* ---------- cards and buttons over the field ---------- */

	private showLayer(): void {
		const { view, placing, layer } = this;
		if (!view || !this.width) return;
		this.el.classList.toggle("is-placing", Boolean(placing));
		this.el.classList.toggle("is-wild", !view.begun);
		const isNews = view.begun && Boolean(view.news) && !this.open && !this.story && !placing;
		this.el.classList.toggle("has-dock", isNews);
		layer.replaceChildren();
		if (!this.menu || this.story || placing) this.makeRoom(null);
		this.el.classList.toggle("is-telling", Boolean(this.story));
		if (this.story) {
			layer.append(this.story.reader ?? this.storyPanel(this.story.index));
			return;
		}
		const raid = this.raid;
		const raided =
			raid && !raid.isLeaving(performance.now()) && view.trees.find((tree) => tree.id === raid.tree.id);
		if (raided) {
			layer.append(this.message(this.raidLine(raided)));
			return;
		}
		if (placing) {
			layer.append(this.placingDock(placing));
			if (placing.stage === "chosen" && !this.blocked(placing.x, placing.y)) this.addConfirm(placing);
			return;
		}
		const { open, menu } = this;
		if (!view.begun && !menu) {
			const clear = button("Clear the ground", "lp-btn lp-field-gold", () => this.events.clear());
			const text = `This is ${calledOf(view.place)}, and all of it is still wild. Clear a little ground, and plant your first passage there.`;
			layer.append(this.message({ title: "A grove begins here", text }, clear));
			return;
		}
		if (isNews && view.news) {
			layer.append(
				this.message(
					view.news,
					button("Later", "lp-btn lp-field-quiet", () => this.answerNews(false)),
					button("See where it leads", "lp-btn lp-field-gold", () => this.answerNews(true)),
				),
			);
			return;
		}
		this.el.classList.toggle("has-menu", Boolean(menu));
		layer.append(menuBar(view.menus, menu, (name) => this.openMenu(name)));
		if (menu) {
			const events = {
				recall: (ids: string[]) => {
					this.open = null;
					this.events.recall(ids);
				},
				practise: (id: string) => {
					this.open = null;
					this.events.practise(id);
				},
				open: (id: string) => this.showTree(id),
				plant: (seedId: string, kind: TreeKind) => this.begin({ seedId, kind }),
				place: (thing: ThingId) => this.begin({ thing }),
				go: this.events.go,
				close: () => this.closeCard(),
				suttaHref: this.events.suttaHref,
			};
			const item = open && "menu" in open ? open.item : undefined;
			const panels: Record<MenuName, () => HTMLElement> = {
				recall: () => (view.menus.due.length ? recallPanel : practicePanel)(view.menus, events),
				plant: () => plantPanel(view.menus, item ?? null, events),
				add: () => addPanel(view.menus, item ?? null, events),
				writings: () => writingsPanel(view.menus, events),
				words: () => this.pagePanel(this.events.words() ?? this.events.course()),
				course: () => this.pagePanel(this.events.course()),
			};
			layer.append(panels[menu]());
			this.makeRoom(layer.querySelector(".lp-story"));
			const body = layer.querySelector(".lp-story-body");
			if (body && this.scrolled.menu === this.menuKey()) body.scrollTop = this.scrolled.top;
			return;
		}
		if (this.told) layer.append(make("p", "lp-field-told", this.told.message));
		if (open) this.addCard();
	}

	/** A panel that the page draws itself. */
	private pagePanel(panel: HTMLElement): HTMLElement {
		panel.querySelector("header")?.append(closeButton(() => this.closeCard()));
		panel.addEventListener("keydown", (event) => {
			if (event.key === "Escape") this.closeCard();
		});
		return panel;
	}

	/** Look at a tree, with its card open. */
	private showTree(id: string): void {
		const tree = this.view?.trees.find((entry) => entry.id === id);
		if (!tree) return;
		this.story = null;
		this.open = { tree: id };
		this.lookAt([tree.x, tree.y - 60]);
		this.showLayer();
		this.draw();
	}

	private knockedLine({ knocked }: FieldView): string {
		return knocked.length === 1
			? "They knocked a stone off the wall. Its word puts it back."
			: `They knocked ${knocked.length} stones off the wall. Their words put them back.`;
	}

	private raidLine(tree: FieldTree): Message {
		const what = tree.state.size === 1 ? "They ate it down to a sprout." : "They broke some branches.";
		const { knocked } = this.view as FieldView;
		return {
			title: `${intrudersOf((this.view as FieldView).place).first} came to “${tree.title}”`,
			text: `${what} What you learned is safe, and one clear recall grows it back.${knocked.length ? ` ${this.knockedLine(this.view as FieldView)}` : ""}`,
		};
	}

	private answerNews(goes: boolean): void {
		this.status.textContent = "";
		this.events.news(goes);
	}

	private message({ title, text }: Message, ...more: Node[]): HTMLElement {
		return make(
			"div",
			"lp-field-dock",
			make("div", "", make("h2", "", title), make("p", "", text)),
			...more,
		);
	}

	private placingDock({ what, stage, x, y }: Placing): HTMLElement {
		const { land, canClear } = this.view as FieldView;
		const blocked = stage === "chosen" ? this.blocked(x, y) : null;
		const isTree = "kind" in what;
		const wild = isTree && stage === "chosen" && !blocked && !isWithin(land, x, y);
		const title = blocked
			? BLOCKED[blocked]
			: wild
				? "This is wild ground"
				: isTree
					? "Choose a spot for your tree"
					: what.thing.startsWith("flower-")
						? "Where should these flowers grow?"
						: "Where should it stand?";
		const text = blocked
			? blocked === "wild"
				? `Choose a spot inside the clearing. ${canClear ? "To make it bigger, clear more ground under Add." : "You can clear more ground as you learn."}`
				: "Tap open ground."
			: wild
				? `Once your tree has branches, ${intrudersOf((this.view as FieldView).place).many} can come on any day you don’t look in. It can’t become evergreen out here.${canClear ? " For more room, you can clear more ground under Add." : ""}`
				: stage === "chosen"
					? "Once it’s there, it stays there."
					: "Tap anywhere on open ground. Drag to look around.";
		this.status.textContent = `${title}. ${text}`;
		return this.message(
			{ title, text },
			button("Cancel", "lp-btn lp-field-quiet", () => this.stopPlacing()),
		);
	}

	private addConfirm({ what, x, y }: Placing): void {
		const node = button(
			"kind" in what ? "Plant it here" : "Place it here",
			"lp-btn lp-field-gold lp-field-confirm",
			() => this.commit(),
		);
		this.layer.append(node);
		const [sx, sy] = this.toScreen(x, y);
		const half = node.offsetWidth / 2 + 8;
		node.style.left = `${Math.min(this.width - half, Math.max(half, sx))}px`;
		// Above the spot, or below it when there is no room.
		const tall = "kind" in what ? 110 : THING_ART[what.thing].tall + 15;
		const above = sy - tall * this.scale - 40;
		node.style.top = `${above > 8 ? above : sy + 36 * this.scale}px`;
	}

	private addCard(): void {
		const { place, trees } = this.view as FieldView;
		let card: HTMLElement;
		let x: number;
		let y: number;
		const story = (index: number) =>
			button("What happened here", "lp-btn lp-btn-small lp-btn-primary", () => this.tell(index));
		const open = this.open as { tree: string } | { thing: string };
		const { grove, land } = this.view as FieldView;
		const thing =
			"thing" in open
				? open.thing === "gate"
					? gateAt(land)
					: grove.things[place.id]?.[open.thing]
				: undefined;
		const id = "thing" in open ? thingOf(open.thing) : "";
		if ("thing" in open && !thing) {
			this.open = null;
			return this.showLayer();
		}
		if (thing && id === "wheel") {
			card = make(
				"section",
				"lp-field-card",
				make("h3", "", "The Dhamma wheel"),
				make("p", "", "Set in motion here, when the Buddha taught the four noble truths."),
				make("div", "lp-field-row", story(-1)),
			);
			x = thing.x;
			y = thing.y - 118;
		} else if (thing && id === "buddha") {
			const { action } = (this.view as FieldView).about(id);
			const teaches = action
				? [button(action, "lp-btn lp-btn-small lp-btn-primary", () => this.events.go(id))]
				: [];
			const picture = make("img", "lp-field-relief");
			const { src, alt, title, text } = buddhaOf(place.id);
			Object.assign(picture, { src, alt });
			card = make(
				"section",
				"lp-field-card is-wide",
				picture,
				make(
					"div",
					"",
					make("h3", "", title),
					make("p", "", text),
					make("p", "lp-field-credit", ...reliefCredit(place.id)),
					make(
						"div",
						"lp-field-row",
						...teaches,
						story(place.events.findIndex((event) => event.relief)),
					),
				),
			);
			x = thing.x;
			y = thing.y - IMAGE_TALL - 30;
		} else if (thing) {
			const { title, text, action, other } = (this.view as FieldView).about(id);
			const row = make("div", "lp-field-row");
			if (action)
				row.append(button(action, "lp-btn lp-btn-small lp-btn-primary", () => this.events.go(id)));
			if (other) row.append(button(other, "lp-btn lp-btn-small", () => this.events.gate()));
			if (id === "stupa") row.append(story(-1));
			card = make("section", "lp-field-card", make("h3", "", title), make("p", "", text), row);
			x = thing.x;
			y =
				thing.y -
				(id === "gate" ? (this.view?.gate ? GATE.tall : 40) : THING_ART[id as ThingId].tall) -
				8;
		} else {
			const id = (open as { tree: string }).tree;
			const tree = trees.find((entry) => entry.id === id);
			if (!tree) {
				this.open = null;
				return this.showLayer();
			}
			const row = make("div", "lp-field-row");
			if (tree.action) {
				row.append(
					button(tree.action, "lp-btn lp-btn-small lp-btn-primary", () => this.events.tree(id)),
				);
			}
			card = make(
				"section",
				"lp-field-card",
				make("h3", "", tree.title),
				...(tree.pali ? [pali(tree.pali)] : []),
				make("p", "", tree.status),
				make("div", "lp-field-foot", row, this.pictureOf(tree.kind)),
			);
			x = tree.x;
			y = tree.y - this.treeHeight(tree) - (tree.state.due || tree.ready ? 54 : 8);
		}
		card.querySelector(".lp-field-row:empty")?.remove();
		card.prepend(closeButton(() => this.closeCard()));
		card.setAttribute("aria-live", "polite");
		card.addEventListener("keydown", (event) => {
			if (event.key === "Escape") this.closeCard();
		});
		this.layer.append(card);
		const [sx, sy] = this.toScreen(x, y);
		const { offsetWidth: w, offsetHeight: h } = card;
		card.style.left = `${Math.min(this.width - w - 12, Math.max(12, sx - w / 2))}px`;
		card.style.top = `${Math.min(this.height - h - 12, Math.max(12, sy - h))}px`;
	}

	/** The same picture that the learner chose while planting. */
	private pictureOf(kind: TreeKind): HTMLCanvasElement {
		const picture = make("canvas", "");
		const name = TREE_KINDS.find(({ id }) => id === kind)?.name ?? "";
		picture.setAttribute("role", "img");
		picture.setAttribute("aria-label", name);
		picture.title = name;
		paintTreePicture(picture, kind);
		return picture;
	}

	private closeCard(): void {
		this.open = null;
		this.showLayer();
		this.canvas.focus({ preventScroll: true });
	}

	/* ---------- what happened here ---------- */

	/** Opens the story of the place: -1 for its list, or one event. */
	private tell(index: number): void {
		if (this.placing) return;
		this.raid = null;
		this.open = null;
		this.story = { index, at: performance.now() };
		const [x, y] = this.stage();
		const narrow = this.width <= 700;
		this.lookAt(narrow ? [x, y + (this.height * 0.27) / this.scale] : [x + 200 / this.scale, y]);
		this.showLayer();
		this.draw();
		this.layer.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
	}

	/** Opens the discourse that tells an event, over the event's own card. */
	private read(index: number, event: PlaceEvent): void {
		if (!this.story) return;
		this.story.reader = readerPanel(event, {
			back: () => this.tell(index),
			close: () => this.endStory(),
			suttaHref: this.events.suttaHref,
		});
		this.showLayer();
		this.layer.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
	}

	private endStory(): void {
		this.story = null;
		this.showLayer();
		this.draw();
		this.canvas.focus({ preventScroll: true });
	}

	private heading(text: string): HTMLElement {
		const node = make("h2", "", text);
		node.tabIndex = -1;
		return node;
	}

	/** What to learn for a part of the story that has not opened. */
	private opens({ opensAfter = 0 }: PlaceEvent): string {
		if (typeof opensAfter === "number") {
			return `Learn ${opensAfter === 1 ? "one passage" : `${opensAfter} passages`} of this grove.`;
		}
		const names = opensAfter.flatMap((id) => getSeed(id)?.title ?? []);
		return names.length > 2
			? `Learn all ${names.length} noble truths.`
			: `Learn ${names.map((name) => `“${name}”`).join(" and ")}.`;
	}

	private discovered(): HTMLElement {
		const { told, menus } = this.view as FieldView;
		const open = told.filter(Boolean).length;
		const bar = make("progress", "");
		bar.max = told.length + (menus.coming ? 1 : 0);
		bar.value = open;
		bar.setAttribute("aria-hidden", "true");
		return make(
			"div",
			"lp-story-told",
			make(
				"span",
				"",
				open === told.length
					? `You have discovered all ${open} parts there are so far`
					: `${open} of the ${told.length} parts there are so far`,
			),
			bar,
		);
	}

	/** Says which lessons a part of the story is also in. */
	private fromLessons({ seedIds = [], lessonComing }: PlaceEvent): HTMLElement[] {
		const taught = (this.view as FieldView).lessons.filter(({ id }) => seedIds.includes(id));
		const coming = lessonComing ? [make("small", "", this.lessonComing(taught.length))] : [];
		if (!taught.length) return coming;
		const learned = taught.filter((lesson) => lesson.learned).length;
		const count = taught.length === 1 ? "1 passage" : `${taught.length} passages`;
		const text = learned === taught.length ? `${count}, learned` : `${count}, ${learned} learned`;
		return [make("small", "lp-story-lesson", icon("leaf"), text), ...coming];
	}

	private lessonComing(already: number): string {
		return already ? "Another passage is being written" : "A passage from it is being written";
	}

	private goPlant(): void {
		this.story = null;
		this.openMenu("plant");
	}

	private storyPanel(index: number): HTMLElement {
		const { place, told, lessons, menus } = this.view as FieldView;
		const panel = make("section", "lp-story");
		panel.setAttribute("aria-label", `What happened at ${calledOf(place)}`);
		panel.addEventListener("keydown", (event) => {
			if (event.key === "Escape") this.endStory();
		});
		const close = closeButton(() => this.endStory());
		const event = place.events[index];
		if (!event) {
			const list = (also: boolean) => {
				const rows = place.events.flatMap((entry, i) => {
					if (Boolean(entry.also) !== also) return [];
					if (!told[i]) {
						return [
							make(
								"li",
								"lp-menu-later",
								make("b", "", "Still to be discovered"),
								make("small", "", this.opens(entry)),
							),
						];
					}
					const node = make(
						"button",
						"",
						make("b", "", entry.title),
						make("small", "", entry.who === "alone" ? `${entry.label}, alone` : `${entry.label}, with ${entry.who}`),
						...this.fromLessons(entry),
					);
					node.type = "button";
					node.addEventListener("click", () => this.tell(i));
					return [make("li", "", node)];
				});
				if (also && menus.coming) {
					rows.push(
						make(
							"li",
							"lp-menu-later",
							make("b", "", "More to come"),
							make("small", "", "New parts open here as more passages are written."),
						),
					);
				}
				return make(also ? "ul" : "ol", "", ...rows);
			};
			panel.append(
				make(
					"header",
					"",
					make(
						"div",
						"",
						this.heading("What happened here"),
						make("p", "", `${place.name}. ${place.about}`),
					),
					close,
				),
				make(
					"div",
					"lp-story-body",
					make("p", "", place.story),
					this.discovered(),
					list(false),
					// A place where all of it is told in order has nothing else to list.
					...(menus.coming || place.events.some(({ also }) => also)
						? [make("h3", "", `Also at ${calledOf(place)}`), list(true)]
						: []),
					make("h3", "", "What you learn here"),
					make(
						"p",
						"",
						`${lessons.filter(({ learned }) => learned).length} of ${lessons.length} passages learned.${menus.coming ? ` ${menus.coming} more are still being written.` : ""} The story opens as you learn them. A leaf marks the parts your passages come from. You can read any part you have discovered.`,
					),
				),
				make(
					"footer",
					"",
					button("Walk through it", "lp-btn lp-field-gold", () => this.tell(0)),
				),
			);
			return panel;
		}
		const inOrder = place.events.filter((entry) => !entry.also).length;
		const body = make(
			"div",
			"lp-story-body",
			make(
				"p",
				"lp-story-when",
				event.also ? "Also taught here, time not given" : `${index + 1} of ${inOrder}`,
			),
			this.heading(event.title),
		);
		if (event.relief) {
			const picture = make("img", "");
			const { src, alt } = buddhaOf(place.id);
			Object.assign(picture, { src, alt });
			body.append(make("figure", "", picture, make("figcaption", "", ...reliefCredit(place.id))));
		}
		body.append(make("p", "", event.text));
		if (event.pali) {
			body.append(make("div", "lp-story-said", pali(event.pali), make("p", "", event.english ?? "")));
		}
		body.append(
			make(
				"div",
				"lp-field-row",
				button(`Read ${event.label}`, "lp-btn lp-btn-small lp-btn-primary", () =>
					this.read(index, event),
				),
			),
		);
		const taught = lessons.filter(({ id }) => event.seedIds?.includes(id));
		if (taught.length) {
			const planted = new Set((this.view as FieldView).trees.map(({ id }) => id));
			body.append(
				make("h3", "", "Your passages from it"),
				make(
					"ul",
					"",
					...taught.map(({ id, title, learned }) => {
						const text = [
							make("b", "", title),
							make(
								"small",
								"",
								learned ? "Learned" : planted.has(id) ? "Growing" : "Not planted yet",
							),
						];
						return make(
							"li",
							"",
							button(text, "", () => (planted.has(id) ? this.showTree(id) : this.goPlant())),
						);
					}),
				),
			);
		}
		if (event.lessonComing) {
			body.append(make("p", "lp-story-when", `${this.lessonComing(taught.length)} for you to learn.`));
		}
		/** The nearest open part before or after this one. */
		const step = (label: string, name: string, by: 1 | -1) => {
			let to = index + by;
			while (place.events[to] && !told[to]) to += by;
			const node = button(label, "lp-story-round", () => this.tell(to));
			node.setAttribute("aria-label", name);
			node.disabled = !place.events[to];
			return node;
		};
		panel.append(
			make(
				"header",
				"",
				button(`← ${place.name}`, "lp-btn lp-btn-small", () => this.tell(-1)),
				close,
			),
			body,
			make("footer", "", step("‹", "Previous", -1), step("›", "Next", 1)),
		);
		return panel;
	}

	/* ---------- planting ---------- */

	private blocked(x: number, y: number): Blocked | null {
		const { place, land, grove } = this.view as FieldView;
		const what = this.placing?.what;
		return what && "thing" in what
			? thingBlockedAt(place, grove, land, what.thing, x, y)
			: blockedAt(place, grove, x, y, what);
	}

	private begin(what: Placing["what"]): void {
		this.open = null;
		this.placing = { what, x: this.camera.x, y: this.camera.y, stage: "none" };
		this.showLayer();
		this.draw();
		this.canvas.focus({ preventScroll: true });
	}

	private stopPlacing(): void {
		this.placing = null;
		this.showLayer();
		this.draw();
	}

	private commit(): void {
		const placing = this.placing;
		if (placing?.stage !== "chosen" || this.blocked(placing.x, placing.y)) return;
		const { what, x, y } = placing;
		this.placing = null;
		if ("thing" in what) {
			if (what.thing === "buddha" || what.thing === "stupa") {
				this.arrivedAt = performance.now();
				this.lookAt([x, y - 110]);
			}
			const before = Object.keys(this.view?.grove.things[this.view.place.id] ?? {});
			this.events.place(what.thing, x, y);
			const key = Object.keys(this.view?.grove.things[this.view.place.id] ?? {}).find(
				(name) => !before.includes(name),
			);
			if (key) this.grown = { id: key, at: performance.now() };
			this.status.textContent = "It stands in the grove.";
			this.draw();
		} else {
			const at = performance.now();
			this.grown = { id: what.seedId, at };
			this.rainOn.set(what.seedId, at + GROW_MS);
			this.events.plant(what.seedId, what.kind, x, y);
			this.status.textContent = "Planted.";
			// Its card says what the seed needs next.
			this.open = { tree: what.seedId };
			this.showLayer();
		}
		this.canvas.focus({ preventScroll: true });
	}

	/* ---------- pointer and keys ---------- */

	private listen(): void {
		const { canvas } = this;
		canvas.addEventListener("pointerdown", (event) => {
			canvas.setPointerCapture(event.pointerId);
			this.fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
			if (this.fingers.size === 2) {
				const { gap, x, y } = this.spread();
				this.drag = null;
				this.pinch = { gap, zoom: this.zoom, at: this.toField(x, y) };
			}
			if (this.fingers.size > 1) return;
			this.drag = {
				x: event.offsetX,
				y: event.offsetY,
				cx: this.camera.x,
				cy: this.camera.y,
				moved: false,
			};
		});
		canvas.addEventListener("pointermove", (event) => {
			const { drag, placing, pinch } = this;
			if (this.fingers.has(event.pointerId)) {
				this.fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
			}
			if (pinch) {
				const { gap, x, y } = this.spread();
				this.zoomAt((pinch.zoom * gap) / pinch.gap, pinch.at, x, y);
			} else if (drag) {
				const dx = event.offsetX - drag.x;
				const dy = event.offsetY - drag.y;
				if (Math.hypot(dx, dy) > 7) drag.moved = true;
				if (!drag.moved) return;
				this.pan([drag.cx - dx / this.scale, drag.cy - dy / this.scale]);
				if ((this.open && !this.menu) || placing?.stage === "chosen") this.showLayer();
				this.draw();
			} else if (placing && placing.stage !== "chosen" && event.pointerType === "mouse") {
				[placing.x, placing.y] = this.toField(event.offsetX, event.offsetY);
				placing.stage = "hover";
				this.draw();
			}
		});
		canvas.addEventListener("pointercancel", (event) => {
			this.drag = null;
			this.lift(event);
		});
		canvas.addEventListener(
			"wheel",
			(event) => {
				// A pinch on a trackpad arrives as a wheel with Ctrl. A plain wheel scrolls the page, if there is one.
				if (!event.ctrlKey && !this.isFull) return;
				event.preventDefault();
				const turn = event.deltaY * (event.deltaMode ? 16 : 1);
				const { offsetX: x, offsetY: y } = event;
				this.zoomAt(
					this.zoom * Math.exp(-turn * (event.ctrlKey ? 0.01 : 0.002)),
					this.toField(x, y),
					x,
					y,
				);
			},
			{ passive: false },
		);
		canvas.addEventListener("pointerup", (event) => {
			this.lift(event);
			const { drag } = this;
			this.drag = null;
			if (drag && !drag.moved) this.tap(...this.toField(event.offsetX, event.offsetY));
		});
		canvas.addEventListener("keydown", (event) => this.key(event));
	}

	private lift({ pointerId }: PointerEvent): void {
		this.fingers.delete(pointerId);
		if (this.fingers.size < 2) this.pinch = null;
	}

	/** How far apart two fingers are, and the middle between them. */
	private spread(): { gap: number; x: number; y: number } {
		const [a, b] = [...this.fingers.values()];
		return { gap: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
	}

	private tap(x: number, y: number): void {
		const view = this.view;
		if (!view || this.story) return;
		const now = performance.now();
		const elephant = this.placing || this.raid ? null : this.elephant.at(now);
		if (elephant && this.elephant.isOn(x, y, now)) {
			const { comesTo, kinds } = this.elephant;
			const many = kinds.length > 1;
			if (comesTo === "drink")
				return this.say(
					`${many ? "They have" : "It has"} come to the ${elephant.y < RIVER.low ? "river" : "stream"} to drink.`,
				);
			if (comesTo === "eat")
				return this.say(
					kinds.includes("calf")
						? "She is eating leaves, with her calf beside her. They grow back in a few days."
						: "It is eating leaves. They grow back in a few days.",
				);
			this.elephant.startle(now, this.waysOf(view));
			this.say(`Seen! ${many ? "They weren’t" : "It wasn’t"} doing anything. Really.`);
			return;
		}
		if (this.raid && !this.raid.isLeaving(now)) {
			this.raid = null;
		} else if (this.placing) {
			Object.assign(this.placing, { x, y, stage: "chosen" });
		} else {
			// Seen from far away, things are small. Then a tap near one is enough, and the nearest is meant.
			const slack = Math.max(0, 24 / this.scale - 44);
			const nearer = (a: { x: number; y: number }, b: { x: number; y: number }) =>
				slack ? Math.abs(x - a.x) - Math.abs(x - b.x) : b.y - a.y;
			const hit = [...view.trees].sort(nearer).find((tree) => {
				const reach = (tree.state.size < 2 ? 44 : 95 * depth(tree.y)) + slack;
				const top = this.treeHeight(tree) + (tree.state.due || tree.ready ? 50 : 10);
				return (
					Math.abs(x - tree.x) < reach &&
					y < tree.y + 22 + slack &&
					y > tree.y - Math.max(70, top) - slack
				);
			});
			const thing = Object.entries(view.grove.things[view.place.id] ?? {})
				.sort(([, a], [, b]) => nearer(a, b))
				.find(([key, at]) => {
					const { wide, tall } = THING_ART[thingOf(key) as ThingId];
					return Math.abs(x - at.x) < wide + slack && y < at.y + 16 + slack && y > at.y - tall;
				});
			// A seat in the shade of a tree is meant when the tap is on it, and nearer to it than to the trunk.
			const onSeat =
				hit &&
				thing &&
				isLowSeat(thingOf(thing[0])) &&
				(y > hit.y || Math.abs(x - thing[1].x) < Math.abs(x - hit.x));
			const gate = gateAt(view.land);
			const atGate =
				view.way &&
				Math.abs(x - gate.x) < GATE.wide + slack &&
				y < gate.y + 16 &&
				y > gate.y - (view.gate ? GATE.tall : 40) - 40;
			this.open =
				hit && !onSeat
					? { tree: hit.id }
					: thing || atGate
						? { thing: thing ? thing[0] : "gate" }
						: null;
			if (!this.open) this.tapRing(view, x, y, slack);
		}
		this.showLayer();
		this.draw();
	}

	/** Says which passage a stretch of the wall comes from. */
	private tapRing(view: FieldView, x: number, y: number, slack: number): void {
		const near = this.ringOf(view)
			.map((spot, n) => ({ far: Math.hypot(spot.x - x, spot.y - 10 - y), word: view.ring[n] }))
			.filter(({ far, word }) => far < 28 + slack && word.met)
			.sort((a, b) => a.far - b.far)[0];
		if (!near) return;
		if (view.ringDone) return this.say("The wall is finished.");
		const words = view.ring.filter(({ from }) => from === near.word.from);
		const stones = words.reduce((sum, word) => sum + word.stones, 0);
		this.say(`Words from “${near.word.from}”: ${stones} of ${words.length * 3} stones.`);
	}

	private key(event: KeyboardEvent): void {
		const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -18], ArrowDown: [0, 18] }[
			event.key
		];
		const { placing } = this;
		if (step) {
			event.preventDefault();
			if (placing) {
				placing.x += step[0];
				placing.y += step[1];
				placing.stage = "chosen";
				this.lookAt([placing.x, placing.y]);
			} else {
				this.pan([this.camera.x + step[0] * 2, this.camera.y + step[1] * 2]);
			}
		} else if (/^[-+=]$/.test(event.key) && !event.ctrlKey && !event.metaKey) {
			event.preventDefault();
			this.zoomBy(event.key === "-" ? 1 / ZOOM_STEP : ZOOM_STEP);
			return;
		} else if (event.key === "Enter" && placing) {
			event.preventDefault();
			this.commit();
			return;
		} else if (event.key === "Escape" && (placing || this.open)) {
			this.open = null;
			this.stopPlacing();
			return;
		} else {
			return;
		}
		this.showLayer();
		this.draw();
	}
}

/** The map of the places where the Buddha taught, drawn like the groves. */
import { COMING_PLACES, type LearnPaliPlace } from "../../data/learnPali/places";
import { SPRITE, oval, rng, treeSprite, type Ctx } from "./groveTrees";

/** A phone gets a taller map, so that the names have room. */
const SIZE = { width: 1000, wide: 560, tall: 1050 };
const WEST = 80.5;
const NORTH = 28.6;

export const onMap = ([east, north]: readonly [number, number]): [number, number] => [
	(east - WEST) * 178,
	(NORTH - north) * 126,
];

const RIVERS: { width: number; course: [number, number][] }[] = [
	{ width: 13, course: [[80.4, 26.5], [81.1, 26.0], [81.85, 25.43], [82.5, 25.1], [83.03, 25.3], [83.6, 25.5], [84.2, 25.75], [85.15, 25.62], [86.6, 25.4]] },
	{ width: 9, course: [[80.3, 25.95], [81.2, 25.4], [81.85, 25.43]] },
	{ width: 8, course: [[81.3, 28.2], [81.6, 27.3], [82.2, 26.8], [83.2, 26.3], [84.2, 25.9], [84.8, 25.7]] },
	{ width: 6, course: [[83.9, 27.6], [84.3, 26.8], [84.9, 26.1], [85.15, 25.62]] },
];

/** All the land, 1000 wide. */
export function paintLand(g: Ctx, height: number, dark: boolean): void {
	const stretch = height / SIZE.wide;
	g.fillStyle = dark ? "#2c3d36" : "#efe3c4";
	g.fillRect(0, 0, SIZE.width, height);
	for (const [x, y, rx, ry] of [[180, 340, 260, 130], [620, 290, 300, 100], [820, 530, 260, 90], [300, 560, 300, 80]]) {
		oval(g, x, y * stretch, rx, ry * stretch, dark ? "#33493f" : "#e2dcb2");
	}
	const random = rng(5);
	for (let i = 0; i < 26; i++) {
		const x = i * 42 - 20;
		const base = 34 + i * 2.4;
		const top = base - (34 + random() * 46) * 0.6;
		g.fillStyle = dark ? "#4b5f5c" : "#c3c8b6";
		g.beginPath();
		g.moveTo(x - 44, base + 26);
		g.lineTo(x, top);
		g.lineTo(x + 44, base + 26);
		g.fill();
		g.fillStyle = dark ? "#9fb0ab" : "#fffdf5";
		g.beginPath();
		g.moveTo(x - 13, top + 17);
		g.lineTo(x, top);
		g.lineTo(x + 13, top + 17);
		g.lineTo(x + 3, top + 12);
		g.fill();
	}
	g.lineCap = "round";
	g.lineJoin = "round";
	g.strokeStyle = dark ? "#5d93a0" : "#8fc0c9";
	for (const { width, course } of RIVERS) {
		const points = course.map(onMap).map(([x, y]): [number, number] => [x, y * stretch]);
		g.lineWidth = width;
		g.beginPath();
		g.moveTo(...points[0]);
		for (let i = 1; i < points.length - 1; i++) {
			const [x, y] = points[i];
			g.quadraticCurveTo(x, y, (x + points[i + 1][0]) / 2, (y + points[i + 1][1]) / 2);
		}
		g.lineTo(...points[points.length - 1]);
		g.stroke();
	}
	for (let i = 0; i < 90; i++) {
		oval(g, random() * SIZE.width, (140 + random() * 420) * stretch, 6, 8, dark ? "#3f5b48" : "#b7c791");
	}
}

export type MapPlace = {
	place: LearnPaliPlace;
	note: string;
	/** What waits there today, such as “2 recalls, 10 words”. */
	waits?: string;
	/** Something grows there. */
	begun: boolean;
	/** What opens it, while the learner can't go there yet. */
	closed?: string;
	/** The grove that the learner came from. */
	isHere: boolean;
};

/** Fills `box` with the map. Places without a grove yet say so. */
export function mountMap(
	box: HTMLElement,
	open: MapPlace[],
	/** Said until a place is tapped. */
	line: string,
	onOpen: (id: string) => void,
): void {
	const canvas = document.createElement("canvas");
	const height = matchMedia("(max-width: 700px)").matches ? SIZE.tall : SIZE.wide;
	canvas.width = SIZE.width * 2;
	canvas.height = height * 2;
	canvas.setAttribute("aria-hidden", "true");
	const g = canvas.getContext("2d");
	const paint = () => {
		if (!g) return;
		g.setTransform(2, 0, 0, 2, 0, 0);
		paintLand(g, height, document.documentElement.classList.contains("dark"));
	};
	paint();
	const themes = new MutationObserver(() => (canvas.isConnected ? paint() : themes.disconnect()));
	themes.observe(document.documentElement, { attributeFilter: ["class"] });

	const about = document.createElement("p");
	about.className = "lp-map-about";
	about.textContent = line;
	about.setAttribute("role", "status");
	const list = document.createElement("ul");
	const add = (name: string, note: string, at: readonly [number, number], onClick: () => void, nudge = [0, 0]) => {
		const item = document.createElement("li");
		const button = document.createElement("button");
		const [x, y] = onMap(at);
		item.style.left = `${(x / SIZE.width) * 100}%`;
		item.style.top = `${(y / SIZE.wide) * 100}%`;
		item.style.margin = `${nudge[1]}px 0 0 ${nudge[0]}px`;
		button.type = "button";
		const title = document.createElement("strong");
		title.textContent = name;
		const small = document.createElement("small");
		small.textContent = note;
		button.append(title, small);
		button.addEventListener("click", onClick);
		item.append(button);
		list.append(item);
		return { item, button };
	};
	for (const { place, note, waits, begun, closed, isHere } of open) {
		const go = () => {
			if (closed) about.textContent = `${place.name}: ${closed}`;
			else onOpen(place.id);
		};
		const { item, button } = add(place.name, note, place.at, go, place.nudge);
		if (closed) {
			item.className = "is-next";
			continue;
		}
		item.className = begun ? "is-open" : "is-open is-new";
		if (isHere) button.setAttribute("aria-current", "location");
		if (waits) {
			const line = document.createElement("small");
			line.className = "lp-map-waits";
			line.textContent = waits;
			button.append(line);
		}
		if (!begun) continue;
		const picture = document.createElement("canvas");
		picture.width = SPRITE.width / 3;
		picture.height = SPRITE.height / 3;
		picture.getContext("2d")?.drawImage(treeSprite("mango", { size: 3, fruit: "fruit", broken: false }), 0, 0, picture.width, picture.height);
		button.prepend(picture);
	}
	for (const { name, about: line, at, nudge } of COMING_PLACES) {
		add(name, "Coming soon", at, () => {
			about.textContent = `${name}, coming soon: ${line}`;
		}, nudge);
	}
	const frame = document.createElement("div");
	frame.className = "lp-map";
	frame.append(canvas, list);
	box.replaceChildren(frame, about);
}

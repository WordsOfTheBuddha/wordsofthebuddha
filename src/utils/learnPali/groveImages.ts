/** The image of the Buddha that belongs to each grove, and what the learner reads beside it. */
export type BuddhaImage = {
	src: string;
	/** How large it stands in the grove. */
	width: number;
	height: number;
	/** The slab behind it is drawn round, for a carving that was cut out of its frame. */
	slab: boolean;
	alt: string;
	/** Its name among the things that can come to the grove. */
	name: string;
	title: string;
	text: string;
	credit: {
		carving: string;
		photographer: string;
		photo: string;
		license: string;
		licenseUrl: string;
		changes: string;
	};
};

/**
 * The Buddha teaching, a carving from Sarnath of about 475. Made from a photo by Tevaprapas, recoloured and
 * cut out, and shared under the photo's own licence, CC BY-SA 3.0. Wherever it shows large, credit it.
 */
const SARNATH: BuddhaImage = {
	src: "/images/learn-pali/buddha-sarnath.webp",
	width: 150,
	height: 192,
	slab: true,
	alt: "The Buddha seated cross-legged, hands raised in the teaching gesture",
	name: "The Buddha teaching",
	title: "The first teaching",
	text: "The Buddha’s hands turn the wheel of Dhamma, as he taught the four noble truths to the group of five.",
	credit: {
		carving: "The Buddha teaching, Sarnath, about 475 CE. Sarnath Museum.",
		photographer: "Tevaprapas",
		photo: "https://commons.wikimedia.org/wiki/File:Buddha_in_Sarnath_Museum_(Dhammajak_Mutra).jpg",
		license: "CC BY-SA 3.0",
		licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
		changes: "cut out and recoloured",
	},
};

const GAYA: BuddhaImage = {
	src: "/images/learn-pali/buddha-gaya.webp",
	width: 126,
	height: 207,
	slab: false,
	alt: "The Buddha seated under a tree, right hand reaching down to the earth, with small scenes from his life around him",
	name: "The Buddha under the tree",
	title: "Under the tree",
	text: "The Buddha sits under the tree at Uruvelā, near Gayā, where he awakened. His right hand touches the earth. The small scenes around him come from the rest of his life.",
	credit: {
		carving: "Stele with eight great events, eastern India, 11th to 12th century.",
		photographer: "The Metropolitan Museum of Art",
		photo: "https://www.metmuseum.org/art/collection/search/705435",
		license: "public domain",
		licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
		changes: "cut out and lightened",
	},
};

/** A grove without an image of its own shows the first one. */
export const buddhaOf = (placeId: string): BuddhaImage => (placeId === "gaya" ? GAYA : SARNATH);

/** How far the tallest of them reaches above its steps. */
export const IMAGE_TALL = 214;

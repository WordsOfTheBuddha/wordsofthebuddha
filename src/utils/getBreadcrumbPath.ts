import { entryIndexHref } from "./entryIndexList";
import { wordAddresses } from "./wordAddresses";
import { directoryStructure } from "../data/directoryStructure";
import { transformId } from "../utils/transformId";
import { keyMap } from "./transformId";
import { vaggaSectionHref } from "./vaggaSections";
import { findContentBySlug } from "./discover-data";
import { findWotbNode, wotbHref } from "./wordOfTheBuddha";
import { formatDhpVerseLabel, getDhpStoryBySlug } from "./dhpStories";

export interface BreadcrumbItem {
	label: string;
	path: string;
	title?: string;
}

const wordOfTheBuddhaChapters: Record<string, string> = {
	introduction: "Introduction",
	"the-four-noble-truths": "The Four Noble Truths",
	suffering: "I. The Noble Truth of Suffering",
	origin: "II. The Noble Truth of the Origin of Suffering",
	extinction: "III. The Noble Truth of the Extinction of Suffering",
	path: "IV. The Path that Leads to the Extinction of Suffering",
	"gradual-development": "Gradual Development of the Eightfold Path",
	"chain-of-causes": "The Path as a Chain of Causes",
};

function anthologyChapterTitle(book: string, chapter: string): string {
	if (book === "the-word-of-the-buddha") {
		return (
			findWotbNode([chapter])?.title ||
			wordOfTheBuddhaChapters[chapter] ||
			chapter
		);
	}
	return chapter;
}

export function getBreadcrumbPath(idPath: string[]): BreadcrumbItem[] {
	const path: BreadcrumbItem[] = [{ label: "Discover", path: "/discover" }];

	const id = idPath[idPath.length - 1];
	// Handle non-collection routes
	if (idPath[0] === "anthologies") {
		path.push({
			label: "Anthologies",
			path: "/anthologies",
		});
		// On the listing page itself (`/anthologies`), `idPath` is just
		// ["anthologies"]; emitting another crumb here would duplicate the
		// label. Only push the per-book crumb when we have a child segment.
		const book = idPath[1];
		if (book) {
			path.push({
				label: keyMap[book] || book,
				path: `/anthologies/${book}`,
			});
		}
		const chapter = idPath[2];
		if (book && chapter) {
			path.push({
				label: anthologyChapterTitle(book, chapter),
				path: `/anthologies/${book}/${chapter}`,
			});
		}
		if (book === "the-word-of-the-buddha" && idPath.length > 3) {
			const section = findWotbNode(idPath.slice(2));
			if (section && section.segments.length > 1) {
				path.push({
					label: section.title,
					path: wotbHref(section.segments),
				});
			}
		}
		return path;
	}

	// Handle qualities pages
	if (idPath[0] === "qualities") {
		path.push({
			label: "Qualities",
			path: "/qualities",
		});
		return path;
	}

	// Handle similes paths
	if (idPath[0] === "simile") {
		path.push({
			label: "Simile",
			path: "/simile",
		});
		return path;
	}

	if (idPath[0] === "dhp" && idPath[1] === "stories") {
		const dhpCollection = directoryStructure.dhp;
		path.push({
			label: "DHP",
			path: "/dhp",
			title: dhpCollection?.title,
		});
		path.push({
			label: "Illustrated Stories",
			path: "/dhp/stories",
		});
		const storySlug = idPath[2];
		if (storySlug) {
			const story = getDhpStoryBySlug(storySlug);
			path.push({
				label: story
					? formatDhpVerseLabel(story.verses)
					: transformId(storySlug),
				path: `/dhp/stories/${storySlug}`,
				title: story?.title,
			});
		}
		return path;
	}

	// Legacy /topic index now lives on /qualities
	if (idPath[0] === "topic") {
		path.push({
			label: "Qualities",
			path: "/qualities",
		});
		return path;
	}

	// Only persons and words have a list to lead back to.
	if (idPath[0] === "on") {
		const onSlug = idPath[1];
		if (onSlug) {
			const { item, type } = findContentBySlug(onSlug);
			if (type === "person" && item) {
				path.push({
					label: "Persons",
					path: "/person",
				});
				path.push({
					label: item.title,
					path: `/on/${onSlug}`,
				});
			} else if (!item && wordAddresses.ownWord(onSlug)) {
				path.push({
					label: "Words",
					path: entryIndexHref({ kind: "word" }),
				});
				path.push({
					label: onSlug.replace(/-/g, " "),
					path: `/on/${onSlug}`,
				});
			}
		}
		return path;
	}

	// Extract prefix and numbers
	const prefix = id.match(/^[a-z]+/i)?.[0] || "";
	const [baseId, _] = id.split(".");
	if (prefix && prefix in directoryStructure) {
		// Add collection level (e.g., "SN")
		const collection = directoryStructure[prefix];
		path.push({
			label: prefix.toUpperCase(),
			path: `/${prefix}`,
			title: collection.title,
		});
		if (!collection.children) {
			if (id !== prefix) {
				path.push({
					label: transformId(id),
					path: `/${id}`,
				});
			}
			return path;
		}

		// MN vagga section slug (e.g. mn1-10) — anchor in paṇṇāsa discourses view
		for (const [pannasaKey, pannasaData] of Object.entries(
			collection.children,
		)) {
			if (pannasaData.vaggaSections?.[id]) {
				const vagga = pannasaData.vaggaSections[id];
				path.push({
					label: transformId(pannasaKey),
					path: `/${pannasaKey}`,
					title: pannasaData.title,
				});
				path.push({
					label: transformId(id),
					path: vaggaSectionHref(pannasaKey, id),
					title: vagga.title,
				});
				return path;
			}
		}

		// If the id is a range key or a direct child, add it once
		if (collection.children?.[id]) {
			const child = collection.children[id];
			path.push({
				label: transformId(id),
				path: `/${id}`,
				title: child.title,
			});
			return path;
		}

		// AN vagga section when the slug is itself a grouped discourse (e.g. an1.1-10)
		const bookChild = collection.children?.[baseId];
		if (bookChild?.vaggaSections?.[id]) {
			const vagga = bookChild.vaggaSections[id];
			path.push({
				label: transformId(baseId),
				path: `/${baseId}`,
				title: bookChild.title,
			});
			path.push({
				label: transformId(id),
				path: vaggaSectionHref(baseId, id),
				title: vagga.title,
			});
			return path;
		}

		// Otherwise, look for matching range
		const num = parseInt(baseId.replace(prefix, ""), 10);
		if (collection.children) {
			for (const [rangeKey, rangeData] of Object.entries(
				collection.children,
			)) {
				if (
					!Number.isNaN(num) &&
					rangeData.range &&
					num >= rangeData.range.start &&
					num <= rangeData.range.end
				) {
					path.push({
						label: transformId(rangeKey),
						path: `/${rangeKey}`,
						title: rangeData.title,
					});
					// Check if there is a baseId level match in a child of the range
					if (rangeData.children?.[baseId]) {
						const child = rangeData.children[baseId];
						path.push({
							label: transformId(baseId),
							path: `/${baseId}`,
							title: child.title,
						});
						if (baseId !== id) {
							path.push({
								label: transformId(id),
								path: `/${id}`,
							});
						}
					} else {
						path.push({
							label: transformId(id),
							path: `/${id}`,
						});
					}
					break;
				}
			}
		}

		// Add the baseId level if present
		if (collection.children?.[baseId]) {
			const child = collection.children[baseId];
			path.push({
				label: transformId(baseId),
				path: `/${baseId}`,
				title: child.title,
			});
			if (baseId !== id) {
				path.push({
					label: transformId(id),
					path: `/${id}`,
				});
			}
			return path;
		}
	}

	return path;
}

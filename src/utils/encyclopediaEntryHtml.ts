/**
 * Server-rendered encyclopedia entry markup. Shared by the full entry page and
 * the bottom-drawer reader fragment so both show the same content.
 */

import { personSlugs } from "../data/personSlugs";
import { qualitySideOf } from "./ContentTagUtils";
import { renderSideSign } from "./qualitySide";
import type {
	EncyclopediaEntry,
	EncyclopediaPassage,
	EncyclopediaRelated,
} from "../types/encyclopedia";
import {
	ENCYCLOPEDIA_FOCUS,
	automationKeyForText,
	collectionGroups,
	discourseCount,
	discourseCountLabel,
	senseGroups,
} from "./encyclopedia";
import { passageAnchor, passageParagraphs } from "./entryPassageView";
import { transformId } from "./transformId";
import { wordSectionId } from "./wordAddress";
import { wordAddresses } from "./wordAddresses";

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#039;");
}

function escapeAttribute(value: string): string {
	return escapeHtml(value);
}

const movedPersons = new Set(Object.values(personSlugs));

function relatedLinks(items: EncyclopediaRelated[]): string {
	return items
		.map(
			(item, index) =>
				{
				const side = item.kind === "person" || item.kind === "simile" ? undefined : qualitySideOf(item.slug);
				return `${index > 0 ? ", " : ""}<a href="${escapeAttribute(`/on/${item.slug}`)}" class="${ENCYCLOPEDIA_FOCUS}">${side ? renderSideSign(side) : ""}${escapeHtml(item.title)}</a>`;
			},
		)
		.join("");
}

function passageHtml(passage: EncyclopediaPassage): string {
	const paragraphs = passageParagraphs(passage)
		.map(
			(segments) =>
				`<p>${segments
					.map((segment) =>
						segment.marked
							? `<mark>${escapeHtml(segment.text)}</mark>`
							: escapeHtml(segment.text),
					)
					.join("")}</p>`,
		)
		.join("");
	const pali = passage.pali
		? `<p class="passage-pali" lang="pi">${escapeHtml(passage.pali)}</p>`
		: "";
	return `
		<figure class="passage">
			<blockquote>
				${paragraphs}
				${pali}
			</blockquote>
			<figcaption>
				<a href="${escapeAttribute(`/${passage.id}#${passageAnchor(passage)}`)}" class="${ENCYCLOPEDIA_FOCUS}">
					${escapeHtml(transformId(passage.id))} ${escapeHtml(passage.title)}
				</a>
			</figcaption>
		</figure>
	`;
}

type SenseTargets = Map<string, Map<number, number[]>>;

function discourseListHtml(
	occurrences: Array<{ id: string; title: string }>,
	senses: SenseTargets,
): string {
	return `
		<ul class="discourse-list">
			${occurrences
				.map(({ id, title }) => {
					const targets = [...(senses.get(id) ?? [])];
					const paragraphs = [...new Set(targets.flatMap(([, numbers]) => numbers))]
						.sort((a, b) => a - b);
					const hash = paragraphs.length ? `#${paragraphs.join(",")}` : "";
					// A single sense already has the right hash. Only encode alternate
					// destinations when the same discourse appears under multiple senses.
					const keys = targets.map(([index, numbers]) =>
						targets.length > 1 ? `${index}:${numbers.join(",")}` : String(index),
					).join(" ");
					return `<li data-senses="${escapeAttribute(keys)}"><a href="${escapeAttribute(`/${id}${hash}`)}" class="${ENCYCLOPEDIA_FOCUS}"><span class="discourse-id">${escapeHtml(transformId(id))}</span> ${escapeHtml(title)}</a></li>`;
				})
				.join("")}
		</ul>
	`;
}

function senseListHtml(groups: ReturnType<typeof senseGroups>): string {
	const rows = groups
		.map((group, index) => {
			const head =
				groups.length > 1
					? `<p>
						<strong>${escapeHtml(group.head)}</strong>
						${group.form ? `<span class="muted" lang="pi"> ${escapeHtml(group.form)}</span>` : ""}
						${
							group.occurrences.length > 0
								? `<span class="muted"> in ${escapeHtml(discourseCountLabel(group.occurrences.length))}</span>`
								: ""
						}
					</p>`
					: "";
			const definition =
				index > 0 && group.definition
					? `<p>${escapeHtml(group.definition)}</p>`
					: "";
			const variants =
				group.variants.length > 0
					? groups.length > 1
						? `<details class="variants">
							<summary class="${ENCYCLOPEDIA_FOCUS}">
								${group.variants.length === 1 ? "1 other wording" : `${group.variants.length} other wordings`}
							</summary>
							<ul>${group.variants.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>
						</details>`
						: `<ul class="variant-list">${group.variants.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`
					: "";
			return `<li>${head}${definition}${variants}</li>`;
		})
		.join("");
	return `
		<section class="entry-senses" aria-labelledby="senses">
			<h2 id="senses">${groups.length > 1 ? "Senses" : "Also explained as"}</h2>
			<ul class="sense-list">${rows}</ul>
		</section>
	`;
}

function familyListHtml(entry: EncyclopediaEntry): string {
	const family = entry.family ?? [];
	if (family.length === 0) return "";
	return `
		<section class="entry-family" aria-labelledby="related-words">
			<h2 id="related-words">Related words</h2>
			<ul class="family-list">
				${family
					.map(
						(member) =>
							`<li><a href="${escapeAttribute(wordAddresses.href(member.norm))}" class="${ENCYCLOPEDIA_FOCUS}" data-encyclopedia-entry="${escapeAttribute(member.norm)}"><span class="pali-paragraph" lang="pi">${escapeHtml(member.pali)}</span>${member.label ? `<span class="muted">${escapeHtml(member.label)}</span>` : ""}</a></li>`,
					)
					.join("")}
			</ul>
		</section>
	`;
}

export interface EntryArticleOptions {
	/** Put the Pāli of the passages behind a button; the page runs `initPaliButtons`. */
	paliButton?: boolean;
}

/**
 * The entry header and article body (no `<article>` wrapper, report link, or
 * page chrome). Safe to embed on the full page or fetch into the drawer.
 */
export function renderEncyclopediaEntryArticleHtml(
	entry: EncyclopediaEntry,
	{ paliButton = false }: EntryArticleOptions = {},
): string {
	const groups = senseGroups(entry);
	const lead = groups[0];
	const leadIsHeadword =
		!!lead &&
		automationKeyForText(lead.head) === automationKeyForText(entry.pali);
	const totalDiscourses = discourseCount(entry);
	const countLabel = discourseCountLabel(totalDiscourses);
	const collections = collectionGroups(entry);
	/** A short list is easier to read open than folded. */
	const foldCollections = totalDiscourses > 10;
	const passages = entry.passages ?? [];
	const hidePali = paliButton && passages.some((passage) => passage.pali);
	const family = entry.family ?? [];
	const explore = entry.related.filter((item) => item.kind !== "person");
	const people = entry.related.filter((item) => item.kind === "person");
	const hasAside =
		groups.length > 1 ||
		groups.some((group) => group.variants.length > 0) ||
		family.length > 0;

	const leadMeaning = lead
		? `<p class="entry-meaning">
				${!leadIsHeadword ? `<strong>${escapeHtml(lead.head)}</strong>${lead.definition ? ": " : ""}` : ""}${escapeHtml(lead.definition)}
			</p>`
		: "";
	const exploreLine =
		explore.length > 0
			? `<p class="entry-meta">Explore the theme: ${relatedLinks(explore)}</p>`
			: "";
	// The word took this person's short address, so the way on comes first.
	const namesake = people.find((item) => movedPersons.has(item.slug));
	const nameBanner = namesake
		? `<p class="entry-banner">Looking for the person? ${relatedLinks([namesake, ...people.filter((item) => item !== namesake)])}</p>`
		: "";
	const peopleLine =
		people.length > 0 && !namesake
			? `<p class="entry-meta">${entry.kind === "person" ? "Read about" : "Also a name"}: ${relatedLinks(people)}</p>`
			: "";

	const passagesSection =
		passages.length > 0
			? `<section class="entry-passages${hidePali ? " entry-passages--pali-off" : ""}" aria-labelledby="passages">
					<div class="entry-bar">
						<h2 id="passages">In the discourses</h2>
						${hidePali ? `<button type="button" class="entry-text-btn ${ENCYCLOPEDIA_FOCUS}" data-entry-pali aria-pressed="false">Show Pāli</button>` : ""}
					</div>
					${passages.map(passageHtml).join("")}
				</section>`
			: "";

	const senses: SenseTargets = new Map();
	const filters = groups.filter((group) => group.occurrences.length > 0);
	const chips = filters.map((group, index) => {
		for (const { id, paragraphs } of group.occurrences) {
			const targets = senses.get(id) ?? new Map<number, number[]>();
			targets.set(index, paragraphs ?? []);
			senses.set(id, targets);
		}
		const form = group.form ? ` <span lang="pi">${escapeHtml(group.form)}</span>` : "";
		return `<button type="button" class="${ENCYCLOPEDIA_FOCUS}" data-sense="${index}" aria-pressed="false">${escapeHtml(group.head)}${form} (${group.occurrences.length})</button>`;
	});
	const finder = filters.length > 1 && totalDiscourses > 1
		? `<div class="entry-finder print:hidden" hidden data-sense-finder>
				<span class="entry-label">Filter by sense${senses.size < totalDiscourses ? ` · Glossed in ${senses.size} of ${totalDiscourses} discourses` : ""}</span>
				<div class="entry-chips" role="group" aria-label="Filter by sense">
					<button type="button" class="${ENCYCLOPEDIA_FOCUS}" data-sense="" aria-pressed="true">All (${totalDiscourses})</button>
					${chips.join("")}
				</div>
			</div>`
		: "";
	const discoursesSection =
		totalDiscourses > 0
			? `<section class="entry-list" aria-labelledby="discourses">
					<h2 id="discourses">${totalDiscourses === 1 ? "Discourse" : `All ${escapeHtml(countLabel)}`}</h2>
					${finder}
					${collections
						.map((group) => {
							const list = discourseListHtml(group.occurrences, senses);
							return foldCollections
								? `<details class="collection">
										<summary class="${ENCYCLOPEDIA_FOCUS}">
											<span>${escapeHtml(group.name)}</span>
											<span class="collection-count">${group.occurrences.length}</span>
										</summary>
										${list}
									</details>`
								: list;
						})
						.join("")}
				</section>`
			: "";

	const asideBlock = hasAside
		? `<aside class="entry-aside">
				${groups.length > 1 || groups.some((group) => group.variants.length > 0) ? senseListHtml(groups) : ""}
				${family.length > 0 ? familyListHtml(entry) : ""}
			</aside>`
		: "";

	return `
		${nameBanner}
		<header class="entry-head">
			<h1 class="pali-paragraph" lang="pi">${escapeHtml(entry.pali)}</h1>
			<p class="entry-kind">Pāli word</p>
			${leadMeaning}
			<p class="entry-meta">Found in ${escapeHtml(countLabel)}.</p>
			${exploreLine}
			${peopleLine}
		</header>
		<div class="entry-body${hasAside ? " entry-body--split" : ""}">
			<div class="entry-main">
				${passagesSection}
				${discoursesSection}
			</div>
			${asideBlock}
		</div>
	`;
}

export interface WordSectionOptions {
	/** The page the section is on; it needs no link to itself. */
	pageSlug: string;
	/** Discourses the page already quotes. */
	quoted?: ReadonlySet<string>;
	/** Only the meaning: the page itself quotes the person and lists the discourses. */
	brief?: boolean;
}

const SECTION_PASSAGES = 2;

/**
 * One Pāli word as part of another page, such as vedanā on Felt Experience.
 * A word with a page of its own shows its first meaning and leads there; a word
 * told here shows its senses, passages, related words and discourses too.
 */
export function renderWordSectionHtml(
	entry: EncyclopediaEntry,
	{ pageSlug, quoted = new Set(), brief = false }: WordSectionOptions,
): string {
	const groups = senseGroups(entry);
	const lead = groups[0];
	const ownPage = !wordAddresses.pageOf(entry.norm);
	const total = discourseCount(entry);
	const count = `<span class="muted">Found in ${escapeHtml(discourseCountLabel(total))}.</span>`;
	const sense = (group: (typeof groups)[number]) => {
		const same =
			automationKeyForText(group.head) === automationKeyForText(entry.pali);
		const head = same ? "" : `<strong>${escapeHtml(group.head)}</strong>${group.definition ? ": " : ""}`;
		return `${head}${escapeHtml(group.definition)}`;
	};
	const heading = ownPage
		? `<a href="${escapeAttribute(wordAddresses.href(entry.norm))}" class="${ENCYCLOPEDIA_FOCUS}">${escapeHtml(entry.pali)}</a>`
		: escapeHtml(entry.pali);
	const parts = [
		`<h3 class="pali-paragraph" lang="pi">${heading}</h3>`,
		lead ? `<p>${sense(lead)}</p>` : "",
	];
	const others = entry.related.filter(
		(item) => item.kind === "person" && item.slug !== pageSlug,
	);
	if (others.length > 0 && !ownPage) {
		parts.push(`<p class="muted">Also the name of ${relatedLinks(others)}.</p>`);
	}
	if (ownPage) {
		const more = groups.length - 1;
		parts.push(
			`<p>${more > 0 ? `<span class="muted">${more === 1 ? "1 other sense" : `${more} other senses`}.</span> ` : ""}${count}</p>`,
		);
	} else if (!brief) {
		if (groups.length > 1) {
			parts.push(`<details class="variants">
				<summary class="${ENCYCLOPEDIA_FOCUS}">${groups.length === 2 ? "1 other sense" : `${groups.length - 1} other senses`}</summary>
				<ul>${groups.slice(1).map((group) => `<li>${sense(group)}</li>`).join("")}</ul>
			</details>`);
		}
		parts.push(
			...(entry.passages ?? [])
				.filter((passage) => !quoted.has(passage.id))
				.slice(0, SECTION_PASSAGES)
				.map(passageHtml),
		);
		const family = entry.family ?? [];
		if (family.length > 0) {
			parts.push(
				`<p class="entry-meta">Related words: ${family
					.map(
						(member) =>
							`<a href="${escapeAttribute(wordAddresses.href(member.norm))}" class="${ENCYCLOPEDIA_FOCUS}" lang="pi">${escapeHtml(member.pali)}</a>`,
					)
					.join(", ")}</p>`,
			);
		}
		if (total > 0) {
			parts.push(`<details class="collection">
				<summary class="${ENCYCLOPEDIA_FOCUS}">
					<span>${total === 1 ? "The discourse" : "All discourses"} with <span lang="pi">${escapeHtml(entry.pali)}</span></span>
					<span class="collection-count">${total}</span>
				</summary>
				${discourseListHtml(
					collectionGroups(entry).flatMap((group) => group.occurrences),
					new Map(),
				)}
			</details>`);
		}
	}
	return `<div class="entry-word" id="${wordSectionId(entry.norm)}">${parts.join("")}</div>`;
}

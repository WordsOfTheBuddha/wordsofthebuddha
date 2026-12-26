/**
 * Server-rendered encyclopedia entry markup. Shared by the full entry page and
 * the bottom-drawer reader fragment so both show the same content.
 */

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
	encyclopediaPath,
	senseGroups,
} from "./encyclopedia";
import { transformId } from "./transformId";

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

function passageParagraphs(passage: EncyclopediaPassage) {
	const marks = (
		passage.marks?.length
			? passage.marks
			: passage.mark
				? [passage.mark]
				: []
	)
		.filter(([start, end]) => end > start)
		.sort((a, b) => a[0] - b[0]);
	const paragraphs: Array<Array<{ text: string; marked: boolean }>> = [];
	let offset = 0;
	for (const part of passage.english.split("\n\n")) {
		const start = offset;
		const end = offset + part.length;
		const segments: Array<{ text: string; marked: boolean }> = [];
		let cursor = start;
		for (const [rawStart, rawEnd] of marks) {
			const markStart = Math.max(start, rawStart);
			const markEnd = Math.min(end, rawEnd);
			if (markEnd <= markStart || markStart < cursor) continue;
			if (markStart > cursor) {
				segments.push({
					text: passage.english.slice(cursor, markStart),
					marked: false,
				});
			}
			segments.push({
				text: passage.english.slice(markStart, markEnd),
				marked: true,
			});
			cursor = markEnd;
		}
		if (cursor < end) {
			segments.push({ text: passage.english.slice(cursor, end), marked: false });
		}
		if (segments.length > 0) paragraphs.push(segments);
		offset = end + 2;
	}
	return paragraphs;
}

function passageAnchor(passage: EncyclopediaPassage) {
	const end = passage.endParagraph;
	return end && end > passage.paragraph
		? `${passage.paragraph}-${end}`
		: `${passage.paragraph}`;
}

function relatedLinks(items: EncyclopediaRelated[]): string {
	return items
		.map(
			(item, index) =>
				`${index > 0 ? ", " : ""}<a href="${escapeAttribute(`/on/${item.slug}`)}" class="${ENCYCLOPEDIA_FOCUS}">${escapeHtml(item.title)}</a>`,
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

function discourseListHtml(
	occurrences: Array<{ id: string; title: string }>,
): string {
	return `
		<ul class="discourse-list">
			${occurrences
				.map(
					(occurrence) =>
						`<li><a href="${escapeAttribute(`/${occurrence.id}`)}" class="${ENCYCLOPEDIA_FOCUS}"><span class="discourse-id">${escapeHtml(transformId(occurrence.id))}</span> ${escapeHtml(occurrence.title)}</a></li>`,
				)
				.join("")}
		</ul>
	`;
}

function senseListHtml(entry: EncyclopediaEntry): string {
	const groups = senseGroups(entry);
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
		<section aria-labelledby="senses">
			<h2 id="senses">${groups.length > 1 ? "Senses" : "Also explained as"}</h2>
			<ul class="sense-list">${rows}</ul>
		</section>
	`;
}

function familyListHtml(entry: EncyclopediaEntry): string {
	const family = entry.family ?? [];
	if (family.length === 0) return "";
	return `
		<section aria-labelledby="related-words">
			<h2 id="related-words">Related words</h2>
			<ul class="family-list">
				${family
					.map(
						(member) =>
							`<li><a href="${escapeAttribute(encyclopediaPath(member.norm))}" class="${ENCYCLOPEDIA_FOCUS}" data-encyclopedia-entry="${escapeAttribute(member.norm)}"><span class="pali-paragraph" lang="pi">${escapeHtml(member.pali)}</span>${member.label ? `<span class="muted">${escapeHtml(member.label)}</span>` : ""}</a></li>`,
					)
					.join("")}
			</ul>
		</section>
	`;
}

/**
 * The entry header and article body (no `<article>` wrapper, report link, or
 * page chrome). Safe to embed on the full page or fetch into the drawer.
 */
export function renderEncyclopediaEntryArticleHtml(
	entry: EncyclopediaEntry,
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
	const family = entry.family ?? [];
	const explore = entry.related.filter((item) => item.kind !== "person");
	const people = entry.related.filter((item) => item.kind === "person");
	const hasAside =
		groups.length > 1 ||
		groups.some((group) => group.variants.length > 0) ||
		family.length > 0;

	const leadMeaning = lead
		? `<p class="entry-meaning">
				${!leadIsHeadword ? `<strong>${escapeHtml(lead.head)}</strong>` : ""}
				${!leadIsHeadword && lead.definition ? ": " : ""}
				${escapeHtml(lead.definition)}
			</p>`
		: "";
	const exploreLine =
		explore.length > 0
			? `<p class="entry-meta">Explore the theme: ${relatedLinks(explore)}</p>`
			: "";
	const peopleLine =
		people.length > 0
			? `<p class="entry-meta">${entry.kind === "person" ? "Read about" : "Also a name"}: ${relatedLinks(people)}</p>`
			: "";

	const passagesSection =
		passages.length > 0
			? `<section aria-labelledby="passages">
					<h2 id="passages">In the discourses</h2>
					${passages.map(passageHtml).join("")}
				</section>`
			: "";

	const discoursesSection =
		totalDiscourses > 0
			? `<section aria-labelledby="discourses">
					<h2 id="discourses">${totalDiscourses === 1 ? "Discourse" : `All ${escapeHtml(countLabel)}`}</h2>
					${collections
						.map((group) => {
							const list = discourseListHtml(group.occurrences);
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
				${groups.length > 1 || groups.some((group) => group.variants.length > 0) ? senseListHtml(entry) : ""}
				${family.length > 0 ? familyListHtml(entry) : ""}
			</aside>`
		: "";

	return `
		<header class="entry-head">
			<h1 class="pali-paragraph" lang="pi">${escapeHtml(entry.pali)}</h1>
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

import type { UnifiedContentItem } from "../types/discover";
import {
	generateContentTagHtml,
	getContentTypeFromApiData,
	qualityListIncludes,
} from "./ContentTagUtils";
import {
	DISCOURSE_LIST_PREVIEW_COUNT,
	discourseShowMoreLabel,
} from "./discourseListPreview";
import { audioSlugs } from "../data/audioStatus";
import qualities from "../data/qualities.json";
import topicMappings from "../data/topicMappings.json";
import "../styles/topicTag.css";
import graphSvg from "../assets/graph.svg?raw";

// Ensure the inline SVG renders at the expected size
const graphIcon = graphSvg.replace("<svg", '<svg class="w-6 h-6"');

export class DiscoverRenderer {
	private highlightFn?: (text: string) => string;

	constructor(
		private expandedItems: Set<string>,
		private toggleExpanded: (itemId: string) => void,
		highlightFn?: (text: string) => string,
	) {
		this.highlightFn = highlightFn;
	}

	/**
	 * Helper to apply highlighting if function is provided
	 */
	private highlight(text: string): string {
		return this.highlightFn ? this.highlightFn(text) : text;
	}

	renderResults(
		filteredData: UnifiedContentItem[],
		resultsEl: HTMLElement | null,
	): void {
		if (!resultsEl) return;

		// Group by first letter
		const groupedData = new Map<string, UnifiedContentItem[]>();
		filteredData.forEach((item) => {
			const firstLetter = (
				item.browseLetter || item.title.charAt(0)
			).toUpperCase();
			if (!groupedData.has(firstLetter)) {
				groupedData.set(firstLetter, []);
			}
			groupedData.get(firstLetter)!.push(item);
		});

		const sortedLetters = Array.from(groupedData.keys()).sort();

		resultsEl.innerHTML = sortedLetters
			.map((letter) => {
				const items = groupedData.get(letter)!;
				return `
			<div id="letter-${letter}" class="mb-8 scroll-mt-32">
				<h2 class="text-2xl font-bold mb-4 text-gray-800 dark:text-gray-200 border-b pb-2">${letter}</h2>
				<div class="space-y-4">
					${items.map((item) => this.renderItem(item)).join("")}
				</div>
			</div>
		`;
			})
			.join("");
	}

	/**
	 * Render a single item card. Useful for search results.
	 */
	public renderSingleItem(item: UnifiedContentItem): string {
		return this.renderItem(item);
	}

	private renderItem(item: UnifiedContentItem): string {
		const isExpanded = this.expandedItems.has(item.id);

		// Get the content type and generate the tag HTML
		const contentType = getContentTypeFromApiData(item);

		// Determine if we should show dual tags
		let isTopic = item.type === "topic";
		if (!isTopic) {
			// Check if this slug is a synonym for any topic
			const slugLower = item.slug.toLowerCase();
			for (const [topicSlug, topicData] of Object.entries(
				topicMappings,
			)) {
				const tData = topicData as any;
				if (
					tData.synonyms &&
					tData.synonyms.some(
						(s: string) =>
							s.toLowerCase().replace(/\s+/g, "-") === slugLower,
					)
				) {
					isTopic = true;
					break;
				}
			}
		}

		const isQuality =
			item.type === "quality" ||
			qualityListIncludes(qualities.positive, item.slug) ||
			qualityListIncludes(qualities.negative, item.slug) ||
			qualityListIncludes(qualities.neutral, item.slug);

		let contentTagHtml = "";

		if (isTopic) {
			contentTagHtml += generateContentTagHtml("topic");
		}

		if (isQuality) {
			let qualityType = "neutral-quality";
			if (qualityListIncludes(qualities.positive, item.slug))
				qualityType = "bright-quality";
			else if (qualityListIncludes(qualities.negative, item.slug))
				qualityType = "negative-quality";

			contentTagHtml += generateContentTagHtml(qualityType as any);
		}

		if (!contentTagHtml) {
			contentTagHtml = generateContentTagHtml(contentType);
		}

		const itemUrl = `/on/${item.slug}`;

		return `
        <div class="post-item relative flex flex-col w-full p-5 rounded-lg border border-[color:var(--surface-border)] bg-[var(--surface-elevated)] text-[var(--surface-ink)] shadow-md hover:shadow-lg transition-shadow duration-200 cursor-pointer" data-href="${itemUrl}">
			<div class="flex items-start justify-between mb-2">
				<div class="flex items-start flex-grow min-w-0">
					<h3 class="text-lg mt-1 mb-1 flex items-center gap-2 flex-wrap">
						<a href="${itemUrl}" class="font-normal hover:text-link-color">${this.highlight(item.title)}</a>
						${contentTagHtml}
					</h3>
				</div>
			</div>

            ${
				item.type === "topic" || item.type === "quality"
					? `
				<div class="mt-2 ml-2 space-y-2 text-sm">
					${
						item.description
							? `
						<div class="text-text">${this.highlight(item.description)}</div>
					`
							: ""
					}

					${
						item.synonyms && item.synonyms.length > 0
							? `
						<div class="text-gray-600 dark:text-gray-400 text-xs">
							${item.type === "person" ? "Also called" : "Synonyms"}: ${this.highlight(item.synonyms.join(", "))}
						</div>
					`
							: ""
					}

                    ${
						item.pali && item.pali.length > 0
							? `
						<div class="pali-paragraph font-semibold text-text text-xs">
							Pāli: ${this.highlight(item.pali.join(", "))}
						</div>
					`
							: ""
					}

                    ${
						isExpanded
							? `
                        ${
							item.supportedBy?.length ||
							item.leadsTo?.length ||
							item.related?.length ||
							(item as any).opposite?.length
								? `
                        <div class="meta-grid text-xs text-gray-600 dark:text-gray-400 mt-2">
                            ${
								item.supportedBy?.length
									? `
                            <div class="meta-row">
                                <div class="soft meta-label">Supported by</div>
                                <div class="inline-tags">
                                    ${item.supportedBy
										.map((slug: string) => {
											const name = slug
												.split("-")
												.map(
													(w: string) =>
														w
															.charAt(0)
															.toUpperCase() +
														w.slice(1),
												)
												.join(" ");
											const isPositive =
												qualities.positive.includes(
													slug,
												);
											const isNegative =
												qualities.negative.includes(
													slug,
												);
											const tagClass = isPositive
												? "topic-tag positive"
												: isNegative
													? "topic-tag negative"
													: "topic-tag neutral";
											return `<a href="/on/${slug}" class="${tagClass}">${name}</a>`;
										})
										.join("")}
                                </div>
                            </div>`
									: ""
							}

                            ${
								item.leadsTo?.length
									? `
                            <div class="meta-row">
                                <div class="soft meta-label">Leads to</div>
                                <div class="inline-tags">
                                    ${item.leadsTo
										.map((slug: string) => {
											const name = slug
												.split("-")
												.map(
													(w: string) =>
														w
															.charAt(0)
															.toUpperCase() +
														w.slice(1),
												)
												.join(" ");
											const isPositive =
												qualities.positive.includes(
													slug,
												);
											const isNegative =
												qualities.negative.includes(
													slug,
												);
											const tagClass = isPositive
												? "topic-tag positive"
												: isNegative
													? "topic-tag negative"
													: "topic-tag neutral";
											return `<a href="/on/${slug}" class="${tagClass}">${name}</a>`;
										})
										.join("")}
                                </div>
                            </div>`
									: ""
							}

                            ${
								item.related?.length
									? `
                            <div class="meta-row">
                                <div class="soft meta-label">Related</div>
                                <div class="inline-tags">
                                    ${item.related
										.map((slug: string) => {
											const name = slug
												.split("-")
												.map(
													(w: string) =>
														w
															.charAt(0)
															.toUpperCase() +
														w.slice(1),
												)
												.join(" ");
											const isPositive =
												qualities.positive.includes(
													slug,
												);
											const isNegative =
												qualities.negative.includes(
													slug,
												);
											const tagClass = isPositive
												? "topic-tag positive"
												: isNegative
													? "topic-tag negative"
													: "topic-tag neutral";
											return `<a href="/on/${slug}" class="${tagClass}">${name}</a>`;
										})
										.join("")}
                                </div>
                            </div>`
									: ""
							}

                            ${
								(item as any).opposite?.length
									? `
                            <div class="meta-row">
                                <div class="soft meta-label">Opposite</div>
                                <div class="inline-tags">
                                    ${(item as any).opposite
										.map((slug: string) => {
											const name = slug
												.split("-")
												.map(
													(w: string) =>
														w
															.charAt(0)
															.toUpperCase() +
														w.slice(1),
												)
												.join(" ");
											const isPositive =
												qualities.positive.includes(
													slug,
												);
											const isNegative =
												qualities.negative.includes(
													slug,
												);
											const tagClass = isPositive
												? "topic-tag positive"
												: isNegative
													? "topic-tag negative"
													: "topic-tag neutral";
											return `<a href="/on/${slug}" class="${tagClass}">${name}</a>`;
										})
										.join("")}
                                </div>
                            </div>`
									: ""
							}
                        </div>
                        `
								: ""
						}

                        <div class="mt-2 text-xs flex items-center gap-2">
                            ${
								item.type === "topic" || item.type === "quality"
									? `
                            <a href="/explorer?focus=${encodeURIComponent(
								item.slug,
							)}&full=1" aria-label="View in explorer" title="View in explorer" class="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--background-color)] text-[var(--link-color)] hover:text-[var(--link-hover-color)] hover:border-[var(--primary-color)] transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-color)] focus-visible:ring-opacity-50">
                                <span class="mt-1">${graphIcon}</span>
                                <span>View in explorer</span>
                            </a>
                            `
									: ""
							}
                        </div>

                    `
							: ""
					}
				</div>
			`
					: item.type === "person"
						? `
				<div class="mt-2 ml-2 space-y-2 text-sm">
					${
						item.description
							? `
						<div class="text-text">${this.highlight(item.description)}</div>
					`
							: ""
					}
				</div>
			`
						: `
				<!-- Simile Description (only when expanded) -->
				${
					item.description && isExpanded
						? `
					<div class="mt-2 ml-2 text-sm">
						<div class="text-text">${this.highlight(item.description)}</div>
					</div>
				`
						: ""
				}
			`
			}

			<!-- Use consistent discourse section for all types -->
			${this.renderDiscourseSection(item)}
		</div>
	`;
	}

	private renderDiscourseSection(item: UnifiedContentItem): string {
		const isExpanded = this.expandedItems.has(item.id);
		const discourseCount = item.discourses.length;

		return `
		<div class="discourses-section mt-4">
			${this.renderDiscourseList(item, isExpanded)}
			${!isExpanded ? this.renderExpandButton(item.id, discourseCount) : ""}
		</div>
	`;
	}

	private renderDiscourseList(
		item: UnifiedContentItem,
		isExpanded: boolean,
	): string {
		const discoursesToShow = isExpanded
			? item.discourses
			: item.discourses.slice(0, DISCOURSE_LIST_PREVIEW_COUNT);
		const showDescriptions = isExpanded;

		const scrollContainer = isExpanded
			? `style="max-height: 50vh; overflow-y: auto; position: relative;"`
			: "";

		return `
		<div class="discourse-list" ${scrollContainer}>
			<div class="space-y-3 border-l-2 border-[var(--primary-color)] border-opacity-30 py-1">
				${discoursesToShow
					.map((discourse) =>
						this.renderSingleDiscourse(
							discourse,
							showDescriptions,
							item.type,
						),
					)
					.join("")}
			</div>

			${isExpanded ? this.renderStickyCollapseButton(item.id) : ""}
		</div>
	`;
	}

	private renderSingleDiscourse(
		discourse: any,
		showDescription: boolean,
		_contentType: string,
	): string {
		const href = `/${discourse.id}`;
		const idLabel = discourse.id.replace(
			/([a-zA-Z]+)(\d+)/,
			(_: string, chars: string, digits: string) => {
				return `${chars.toUpperCase()} ${digits}`;
			},
		);

		const noteBlock = discourse.note
			? `<span class="discourse-row-note px-2 py-0.5 text-xs rounded-full font-normal bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">${discourse.note}</span>`
			: "";

		const descriptionBlock =
			showDescription && discourse.description
				? `<p class="text-gray-600 dark:text-gray-400 text-xs leading-relaxed my-1">${discourse.description}</p>`
				: "";

		const listenHref = `/listen/${discourse.id}`;
		const voiceIcon = audioSlugs.has(discourse.id)
			? `<span class="voice-listen-icon voice-listen-action ml-1 align-middle" role="link" tabindex="0" aria-label="Listen" title="Listen" onclick="event.preventDefault();event.stopPropagation();window.location.href='${listenHref}'" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();window.location.href='${listenHref}'}"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="width:0.875rem;height:0.875rem"><path stroke-linecap="round" stroke-linejoin="round" d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z"/></svg></span>`
			: "";
		const referenceBadge = discourse.referenceOnly
			? `<span class="post-card-ref-badge" title="Reference translation">Ref</span>`
			: "";

		/* One block link so ID, title, note, and description all go to the discourse (not the card’s /on/… target). */
		return `
		<a
			href="${href}"
			class="discourse-row-link block text-sm rounded-lg px-2 py-1 mt-1 w-full text-left border border-transparent hover:border-[color:var(--surface-border)] hover:bg-[var(--surface-elevated)]/80 transition-colors"
		>
			<span class="discourse-row-heading">
				<span class="discourse-row-title">
					<span class="text-[var(--link-color)] hover:text-[var(--link-hover-color)] font-medium">${idLabel}</span>
					<span class="discourse-row-name text-[var(--text-color)]">${discourse.title}</span>
					${referenceBadge}
					${voiceIcon}
				</span>
				${noteBlock}
			</span>
			${descriptionBlock}
		</a>
	`;
	}

	private renderExpandButton(itemId: string, discourseCount: number): string {
		const buttonText = this.getConsistentButtonText(discourseCount, false);

		return `
		<button
			onclick="toggleExpanded('${itemId}')"
			class="flex items-center gap-2 text-sm text-[var(--primary-color)] hover:text-[var(--link-hover-color)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)] focus:ring-opacity-50 rounded mt-3 ml-1"
		>
			${buttonText}
		</button>
	`;
	}

	private renderStickyCollapseButton(slug: string): string {
		return `
		<div style="position: sticky; bottom: 0; padding-top: 20px; text-align: left;">
			<button onclick="toggleExpanded('${slug}')" class="flex items-center gap-2 text-sm text-[var(--primary-color)] hover:text-[var(--link-hover-color)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)] focus:ring-opacity-50 rounded border border-[color:var(--surface-border)] bg-[var(--surface-elevated)] px-2 py-1 mb-2 ml-1">
				[- Show Less]
			</button>
		</div>
	`;
	}

	private getConsistentButtonText(
		discourseCount: number,
		isExpanded: boolean,
	): string {
		if (isExpanded) {
			return "[- Show Less]";
		}

		return discourseShowMoreLabel(discourseCount);
	}
}

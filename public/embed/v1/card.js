/*!
 * Words of the Buddha: encyclopedia card, version 1. This script is public
 * domain (CC0 1.0). The entries it shows are not all: each file says under
 * `license` what covers it. See https://www.wordsofthebuddha.org/embed
 *
 * <script src="https://www.wordsofthebuddha.org/embed/v1/card.js" async></script>
 *
 * Links on your page to wordsofthebuddha.org/on/... open a card in place, and so
 * do older links to /encyclopedia/..., where Pāli words used to be. Without this script they are ordinary links.
 *
 * Settings, on the script tag:
 *   data-theme="light" or "dark"   default: matches the page behind the link
 *   data-link="off"                no links from the card to Words of the Buddha;
 *                                  it credits CC BY entries in plain text
 *   data-hover="off"               open on click or tap only
 *
 * On any element: data-wotb="craving" opens that entry without a link, and
 * data-wotb="off" leaves a link alone.
 *
 * It sets no cookies, stores nothing and tracks nobody. It only fetches the
 * entry a reader opens or points at.
 */
(function () {
	"use strict";
	if (window.wotbCard) return;

	var script = document.currentScript;
	var settings = (script && script.dataset) || {};
	var base = new URL(".", (script && script.src) || "https://www.wordsofthebuddha.org/embed/v1/");
	var HOSTS = ["www.wordsofthebuddha.org", "wordsofthebuddha.org", base.host];
	var ENTRY = /^\/?(on|encyclopedia)\/([^/]+)\/?$/;
	var linksOn = settings.link !== "off";
	var hoverOn = settings.hover !== "off";
	var OPEN_DELAY = 250;
	var CLOSE_DELAY = 250;
	var SHEET = "(max-width: 520px)";
	var LIST_SHOWN = 10;

	var CONNECTIONS = [
		["supportedBy", "Supported by"],
		["guardedBy", "Guarded by"],
		["leadsTo", "Leads to"],
		["related", "Related"],
		["opposite", "Opposite"],
	];
	var KIND = {
		topic: "Topic",
		quality: "Quality",
		person: "Person",
		simile: "Simile",
		word: "Pāli word",
	};
	var SIGN = { bright: "☀️", dark: "☁️" };

	var CSS = [
		":host{all:initial;font-family:inherit;color-scheme:light}",
		":host([data-theme=dark]){color-scheme:dark}",
		"*,*::before,*::after{box-sizing:border-box}",
		".card{--bg:var(--wotb-card-background,#fdfaf2);--ink:var(--wotb-card-text,#2c2c2c);--soft:var(--wotb-card-muted,#5f5a50);--link:var(--wotb-card-link,#0c47a1);--line:rgba(44,44,44,.16);--mark:rgba(217,119,6,.2);",
		"position:fixed;z-index:2147483647;display:flex;flex-direction:column;width:min(var(--wotb-card-width,24rem),calc(100vw - 1rem));max-height:min(34rem,calc(100vh - 1rem));background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:var(--wotb-card-radius,12px);box-shadow:0 12px 32px rgba(0,0,0,.18),0 2px 6px rgba(0,0,0,.08);font-family:var(--wotb-card-font,inherit);font-size:16px;font-weight:400;line-height:1.5;text-align:left;overflow-wrap:break-word}",
		":host([data-theme=dark]) .card{--bg:var(--wotb-card-background,#262018);--ink:var(--wotb-card-text,#e7dcc4);--soft:var(--wotb-card-muted,#b3a88f);--link:var(--wotb-card-link,#87cefa);--line:rgba(231,220,196,.22);--mark:rgba(245,158,11,.28)}",
		".card[hidden]{display:none}",
		".card:focus{outline:none}",
		".body{overflow-y:auto;overscroll-behavior:contain;padding:16px 18px 6px}",
		"h2,h3,p,blockquote,figure,ul,dl,dt,dd{margin:0;padding:0;font:inherit}",
		"ul{list-style:none}",
		".top{display:flex;align-items:flex-start;gap:8px}",
		".name{flex:1;min-width:0}",
		"h2{font-size:1.375rem;font-weight:600;line-height:1.25}",
		".pali,.kind{color:var(--soft);font-size:.9375rem}",
		".pali{font-style:italic}",
		".meaning{margin-top:10px;white-space:pre-line}",
		".sense+.sense{margin-top:8px}",
		"figure{margin-top:14px;padding-left:12px;border-left:3px solid var(--mark)}",
		"blockquote{white-space:pre-line}",
		"blockquote[lang]{margin-top:6px;color:var(--soft);font-style:italic;font-size:.9375rem}",
		"figcaption{margin-top:4px;color:var(--soft);font-size:.875rem}",
		"mark{background:var(--mark);color:inherit;border-radius:3px;padding:0 .1em}",
		".short .clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:6;overflow:hidden}",
		"h3{margin-top:18px;font-weight:600}",
		"dt{margin-top:8px;color:var(--soft);font-size:.875rem}",
		".chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}",
		".list li{margin-top:6px}",
		".list .note{color:var(--soft);font-size:.9375rem}",
		"a{color:var(--link);text-decoration:underline;text-underline-offset:2px;text-decoration-thickness:1px}",
		"button{font:inherit;color:var(--link);background:none;border:0;margin:0;padding:0;cursor:pointer;text-align:left}",
		".chips button{border:1px solid var(--line);border-radius:999px;padding:3px 11px;font-size:.9375rem}",
		".icon{flex:none;display:grid;place-items:center;width:36px;height:36px;margin:-6px -8px 0 0;border-radius:8px;color:var(--soft)}",
		".icon.back{margin:-6px 0 0 -10px}",
		".icon svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}",
		"button:hover,a:hover{text-decoration-thickness:2px}",
		".chips button:hover,.icon:hover{background:var(--mark)}",
		"a:focus-visible,button:focus-visible{outline:2px solid var(--link);outline-offset:2px;border-radius:4px}",
		".foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 16px;padding:8px 18px 12px;font-size:.9375rem}",
		".foot>*{padding:6px 0}",
		".credit{color:var(--soft);font-size:.875rem}",
		".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
		"@media " + SHEET + "{.card{left:0!important;right:0;top:auto!important;bottom:0;width:100%;max-height:75vh;border-width:1px 0 0;border-radius:16px 16px 0 0;padding-bottom:env(safe-area-inset-bottom)}.icon{width:44px;height:44px;margin:-10px -12px 0 0}.icon.back{margin:-10px 0 0 -12px}.chips button{padding:7px 14px}.foot>*{padding:10px 0}}",
		"@media (prefers-reduced-motion:no-preference){.card{animation:in .14s ease-out}@keyframes in{from{opacity:0;transform:translateY(4px)}}}",
		"@media (forced-colors:active){.card{border:2px solid CanvasText}}",
	].join("\n");

	var cache = Object.create(null);
	var host, card, body, foot;
	/** The open card: its link, entry, whether a click opened it, and the way back. */
	var state = null;
	/** Grows with every open and close, so a slow answer never reopens a card. */
	var turn = 0;
	/** A click whose entry is still on its way; moving the mouse must not drop it. */
	var clicked = false;
	var openTimer, closeTimer;

	function el(tag, props, children) {
		var node = document.createElement(tag);
		for (var key in props || {}) {
			if (props[key] === undefined || props[key] === null) continue;
			if (key === "text") node.textContent = props[key];
			else if (key === "onclick") node.addEventListener("click", props[key]);
			else node.setAttribute(key, props[key]);
		}
		(children || []).forEach(function (child) {
			if (child) node.append(child);
		});
		return node;
	}

	function icon(path) {
		var ns = "http://www.w3.org/2000/svg";
		var svg = document.createElementNS(ns, "svg");
		svg.setAttribute("viewBox", "0 0 24 24");
		svg.setAttribute("aria-hidden", "true");
		var line = document.createElementNS(ns, "path");
		line.setAttribute("d", path);
		svg.append(line);
		return svg;
	}

	/** `on/craving` for a link or a marked element, or null. */
	function entryId(node) {
		var named = node.getAttribute("data-wotb");
		if (named === "off") return null;
		var path = named && named.indexOf("/") < 0 ? "on/" + named : named;
		if (!path) {
			if (!node.href || typeof node.href !== "string") return null;
			var url;
			try {
				url = new URL(node.href);
			} catch (error) {
				return null;
			}
			if (HOSTS.indexOf(url.host) < 0) return null;
			path = url.pathname;
		}
		var match = ENTRY.exec(path);
		if (!match) return null;
		try {
			return match[1] + "/" + decodeURIComponent(match[2]).toLowerCase();
		} catch (error) {
			return null;
		}
	}

	function triggerOf(event) {
		var target = event.target;
		var node = target && target.closest && target.closest("[data-wotb],a[href]");
		return node && entryId(node) ? node : null;
	}

	function load(id) {
		if (!cache[id]) {
			var parts = id.split("/");
			// The file names of embedFileName in src/utils/embedData.ts.
			var name = parts[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "")
				.replace(/\s*\+\s*/g, "_").replace(/[^a-z0-9_]+/g, "-");
			var url = new URL(parts[0] + "/" + name + ".json", base);
			// From another site this sends no cookies. A preview of this site needs its own.
			cache[id] = fetch(url, { credentials: "same-origin", referrerPolicy: "no-referrer" })
				.then(function (response) {
					if (!response.ok) throw new Error("wotb-card: " + response.status);
					return response.json();
				})
				.then(function (entry) {
					return entry.movedTo ? load(entry.movedTo) : entry;
				});
			cache[id].catch(function () {
				delete cache[id];
			});
		}
		return cache[id];
	}

	/** Dark only when the page behind the link is dark. */
	function themeFor(node) {
		if (settings.theme === "light" || settings.theme === "dark") return settings.theme;
		for (var at = node; at && at.nodeType === 1; at = at.parentElement) {
			var parts = getComputedStyle(at).backgroundColor.match(/[\d.]+/g);
			if (!parts || parts.length < 3 || (parts.length > 3 && Number(parts[3]) < 0.5)) continue;
			if (!/^rgb/.test(getComputedStyle(at).backgroundColor)) continue;
			return parts[0] * 0.299 + parts[1] * 0.587 + parts[2] * 0.114 < 128 ? "dark" : "light";
		}
		var scheme = getComputedStyle(document.documentElement).colorScheme || "";
		return /dark/.test(scheme) &&
			(!/light/.test(scheme) || matchMedia("(prefers-color-scheme: dark)").matches)
			? "dark"
			: "light";
	}

	function build() {
		host = el("div", { "data-wotb-card": "" });
		var root = host.attachShadow({ mode: "open" });
		try {
			var sheet = new CSSStyleSheet();
			sheet.replaceSync(CSS);
			root.adoptedStyleSheets = [sheet];
		} catch (error) {
			root.append(el("style", { text: CSS }));
		}
		body = el("div", { class: "body" });
		foot = el("div", { class: "foot" });
		card = el("section", {
			class: "card short",
			role: "dialog",
			"aria-labelledby": "wotb-title",
			tabindex: "-1",
			hidden: "",
		}, [body, foot]);
		card.addEventListener("pointerenter", function () {
			clearTimeout(closeTimer);
		});
		card.addEventListener("pointerleave", leave);
		root.append(card);
		document.body.append(host);
	}

	function siteLink(url, text) {
		return linksOn
			? el("a", { href: url, target: "_blank", rel: "noopener", text: text })
			: el("span", { text: text });
	}

	function quoteNode(quote, withPali) {
		var text = el("blockquote", { class: "clamp" });
		var at = 0;
		(quote.marks || []).forEach(function (mark) {
			if (mark[0] < at) return;
			text.append(quote.english.slice(at, mark[0]));
			text.append(el("mark", { text: quote.english.slice(mark[0], mark[1]) }));
			at = mark[1];
		});
		text.append(quote.english.slice(at));
		return el("figure", {}, [
			text,
			withPali && quote.pali ? el("blockquote", { lang: "pi", text: quote.pali }) : null,
			el("figcaption", {}, [siteLink(quote.url, quote.ref + " " + quote.title)]),
		]);
	}

	/** The first quote that fits the short card, or the shortest there is. */
	function shortQuote(quotes) {
		return (
			quotes.find(function (quote) {
				return quote.english.length <= 320;
			}) ||
			quotes.slice().sort(function (a, b) {
				return a.english.length - b.english.length;
			})[0]
		);
	}

	function chips(links) {
		return el("div", { class: "chips" }, links.map(function (link) {
			return el("button", {
				type: "button",
				onclick: function () {
					go(link.id);
				},
			}, [
				link.side ? el("span", { "aria-hidden": "true", text: SIGN[link.side] + " " }) : null,
				link.side ? el("span", { class: "sr", text: link.side + ": " }) : null,
				document.createTextNode(link.title),
			]);
		}));
	}

	function senseNode(sense, entry, full) {
		var same = sense.head.toLowerCase() === entry.title.toLowerCase();
		var node = el("p", { class: "sense" });
		if (!same) node.append(el("strong", { text: sense.head }));
		if (sense.form) node.append(" (", el("i", { lang: "pi", text: sense.form }), ")");
		if (sense.meaning) node.append((same ? "" : ": ") + sense.meaning);
		if (full && sense.also) node.append("; " + sense.also.join("; "));
		return node;
	}

	/** The first two meanings; the same English word twice is for the full card. */
	function shortSenses(senses) {
		return senses.filter(function (sense, index) {
			return senses.findIndex(function (other) {
				return other.head.toLowerCase() === sense.head.toLowerCase();
			}) === index;
		}).slice(0, 2);
	}

	function discourseList(rows) {
		var list = el("ul", { class: "list" });
		function add(row) {
			var url = "https://www.wordsofthebuddha.org/" + row.id;
			list.append(el("li", {}, [
				siteLink(url, row.ref + " " + row.title),
				row.note ? el("p", { class: "note", text: row.note }) : null,
			]));
		}
		rows.slice(0, LIST_SHOWN).forEach(add);
		if (rows.length <= LIST_SHOWN) return [list];
		var more = el("button", {
			type: "button",
			text: "Show all " + rows.length,
			onclick: function () {
				rows.slice(LIST_SHOWN).forEach(add);
				var next = list.children[LIST_SHOWN];
				var focus = next.querySelector("a") || next;
				if (focus === next) next.tabIndex = -1;
				more.remove();
				focus.focus({ preventScroll: true });
			},
		});
		more.style.marginTop = "8px";
		return [list, more];
	}

	function section(title, children) {
		return [el("h3", { text: title })].concat(children);
	}

	function render() {
		var entry = state.entry;
		var full = state.full;
		var quotes = entry.quotes || [];
		var lead = quotes.length ? shortQuote(quotes) : null;
		var parts = [];

		var kinds = entry.kind.map(function (kind, index) {
			return index ? KIND[kind].toLowerCase() : KIND[kind];
		}).join(" and ");
		if (entry.side) {
			kinds = entry.kind.length > 1
				? kinds.replace("quality", entry.side + " quality")
				: entry.side.charAt(0).toUpperCase() + entry.side.slice(1) + " quality";
		}
		parts.push(el("div", { class: "top" }, [
			state.back.length
				? el("button", { type: "button", class: "icon back", "aria-label": "Back", onclick: back }, [icon("M15 5l-7 7 7 7")])
				: null,
			el("div", { class: "name" }, [
				el("h2", { id: "wotb-title", lang: entry.kind[0] === "word" ? "pi" : undefined, text: entry.title }),
				entry.pali
					? el("p", { class: "pali", lang: "pi", text: entry.pali.map(function (word) {
						return word.text;
					}).join(", ") })
					: null,
				el("p", { class: "kind" }, [
					entry.side ? el("span", { "aria-hidden": "true", text: SIGN[entry.side] + " " }) : null,
					document.createTextNode(kinds),
				]),
			]),
			el("button", { type: "button", class: "icon", "aria-label": "Close", onclick: function () {
				close(true);
			} }, [icon("M6 6l12 12M18 6L6 18")]),
		]));

		if (entry.meaning) parts.push(el("p", { class: "meaning clamp", text: entry.meaning }));
		if (entry.senses) {
			parts.push(el("div", { class: "meaning" }, (full ? entry.senses : shortSenses(entry.senses)).map(function (sense) {
				return senseNode(sense, entry, full);
			})));
		}
		if (lead) parts.push(quoteNode(lead, full));

		var rest = quotes.filter(function (quote) {
			return quote !== lead;
		});
		var hasMore = Boolean(
			rest.length || entry.also || entry.connections || entry.similes || entry.entries ||
			entry.start || entry.simileQuotes || (entry.discourses && entry.discourses.length > 1) ||
			(lead && lead.pali) || (entry.senses && entry.senses.length > shortSenses(entry.senses).length) ||
			(entry.meaning && entry.meaning.length > 320)
		);
		if (full) {
			if (entry.also) parts = parts.concat(section("Also known as", [el("p", { text: entry.also.join(", ") })]));
			if (rest.length) parts = parts.concat(section("More in the discourses", rest.map(function (quote) {
				return quoteNode(quote, true);
			})));
			if (entry.simileQuotes) parts = parts.concat(section("As a simile", entry.simileQuotes.map(function (quote) {
				return quoteNode(quote, true);
			})));
			if (entry.connections) {
				var rows = el("dl");
				CONNECTIONS.forEach(function (row) {
					var links = entry.connections[row[0]];
					if (links) rows.append(el("dt", { text: row[1] }), el("dd", {}, [chips(links)]));
				});
				parts = parts.concat(section("How it connects", [rows]));
			}
			if (entry.similes) parts = parts.concat(section("Similes", [chips(entry.similes)]));
			if (entry.entries) parts = parts.concat(section("Related entries", [chips(entry.entries)]));
			if (entry.start) parts = parts.concat(section("Where to start", discourseList(entry.start)));
			if (entry.discourses) parts = parts.concat(section(
				entry.discourses.length === 1 ? "In 1 discourse" : "In " + entry.discourses.length + " discourses",
				discourseList(entry.discourses),
			));
		}

		body.replaceChildren.apply(body, parts);
		foot.replaceChildren();
		if (hasMore) {
			foot.append(el("button", {
				type: "button",
				"aria-expanded": String(full),
				text: full ? "Show less" : "Show more",
				onclick: function () {
					state.full = !state.full;
					pin();
					render();
					body.scrollTop = 0;
					place();
					foot.querySelector("button").focus({ preventScroll: true });
				},
			}));
		}
		if (linksOn) foot.append(el("a", { href: entry.url, target: "_blank", rel: "noopener", text: "Read on Words of the Buddha" }));
		else if (entry.license && entry.license.entry === "CC-BY-4.0") {
			foot.append(el("span", { class: "credit", text: "Words of the Buddha, CC BY 4.0" }));
		}
		foot.hidden = !foot.childNodes.length;
		card.classList.toggle("short", !full);
	}

	/** Beside the line of the link the reader pointed at, inside the window. */
	function place() {
		if (!state) return;
		var gap = 8;
		var rects = Array.prototype.slice.call(state.trigger.getClientRects());
		var rect = rects.find(function (box) {
			return state.y !== null && state.y >= box.top - 1 && state.y <= box.bottom + 1;
		}) || rects[0];
		if (!rect) return close(false);
		var width = card.offsetWidth;
		var height = card.offsetHeight;
		var view = document.documentElement;
		var left = Math.max(gap, Math.min(rect.left, view.clientWidth - width - gap));
		var below = innerHeight - rect.bottom - gap * 2;
		var above = rect.top - gap * 2;
		var top = height <= below || below >= above ? rect.bottom + gap : rect.top - gap - height;
		top = Math.max(gap, Math.min(top, innerHeight - height - gap));
		card.style.left = left + "px";
		card.style.top = top + "px";
	}

	function pin() {
		state.pinned = true;
		clearTimeout(closeTimer);
	}

	function show(trigger, entry, pinned, y) {
		if (!host || !host.isConnected) build();
		if (state && state.trigger !== trigger) state.trigger.removeAttribute("aria-expanded");
		state = { trigger: trigger, entry: entry, pinned: pinned, y: y, full: false, back: [] };
		host.setAttribute("data-theme", themeFor(trigger));
		card.hidden = false;
		trigger.setAttribute("aria-expanded", "true");
		render();
		body.scrollTop = 0;
		place();
		if (pinned) card.focus({ preventScroll: true });
	}

	function open(trigger, pinned, y) {
		var id = entryId(trigger);
		var mine = ++turn;
		clearTimeout(openTimer);
		clearTimeout(closeTimer);
		clicked = pinned;
		load(id).then(
			function (entry) {
				if (mine === turn) clicked = false;
				if (mine === turn && trigger.isConnected) show(trigger, entry, pinned, y);
			},
			function () {
				// No entry, or no connection: a click still takes the reader there.
				if (mine !== turn) return;
				clicked = false;
				if (pinned && trigger.href) location.assign(trigger.href);
			},
		);
	}

	function close(returnFocus) {
		turn++;
		clicked = false;
		clearTimeout(openTimer);
		clearTimeout(closeTimer);
		if (!state) return;
		var trigger = state.trigger;
		state = null;
		card.hidden = true;
		trigger.removeAttribute("aria-expanded");
		if (returnFocus) trigger.focus({ preventScroll: true });
	}

	/** Another entry in the same card. */
	function go(id) {
		var mine = ++turn;
		pin();
		load(id).then(function (entry) {
			if (mine !== turn || !state) return;
			state.back.push({ entry: state.entry, full: state.full, scroll: body.scrollTop });
			state.entry = entry;
			state.full = false;
			render();
			body.scrollTop = 0;
			place();
			card.focus({ preventScroll: true });
		}, function () {});
	}

	function back() {
		var last = state.back.pop();
		state.entry = last.entry;
		state.full = last.full;
		render();
		body.scrollTop = last.scroll;
		place();
		card.focus({ preventScroll: true });
	}

	function leave(event) {
		if (event.pointerType && event.pointerType !== "mouse") return;
		if (clicked) return;
		clearTimeout(openTimer);
		if (!state) {
			turn++;
			return;
		}
		if (state.pinned) return;
		clearTimeout(closeTimer);
		closeTimer = setTimeout(function () {
			close(false);
		}, CLOSE_DELAY);
	}

	document.addEventListener("pointerover", function (event) {
		if (!hoverOn || event.pointerType !== "mouse") return;
		var trigger = triggerOf(event);
		if (!trigger || (event.relatedTarget && trigger.contains(event.relatedTarget))) return;
		if (state && state.trigger === trigger) {
			clearTimeout(closeTimer);
			return;
		}
		if (clicked || (state && state.pinned)) return;
		clearTimeout(openTimer);
		var y = event.clientY;
		openTimer = setTimeout(function () {
			open(trigger, false, y);
		}, OPEN_DELAY);
	});
	document.addEventListener("pointerout", function (event) {
		var trigger = triggerOf(event);
		if (trigger && !(event.relatedTarget && trigger.contains(event.relatedTarget))) leave(event);
	});

	document.addEventListener("click", function (event) {
		if (host && event.composedPath().indexOf(host) >= 0) return;
		var trigger = event.defaultPrevented ? null : triggerOf(event);
		if (!trigger) {
			if (state) close(false);
			return;
		}
		if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		if (state && state.trigger === trigger && state.pinned) return close(true);
		if (state && state.trigger === trigger) {
			pin();
			card.focus({ preventScroll: true });
			return;
		}
		// A key press on a link is a click with no pointer position.
		open(trigger, true, event.detail ? event.clientY : null);
	});

	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape" && state) {
			event.preventDefault();
			close(state.pinned);
			return;
		}
		var node = event.target;
		if (
			(event.key === "Enter" || event.key === " ") &&
			node && node.matches && node.matches("[data-wotb]:not(a):not(button)") && entryId(node)
		) {
			event.preventDefault();
			open(node, true, null);
		}
	});

	/** Tabbing out of a card closes it. */
	document.addEventListener("focusin", function (event) {
		if (state && state.pinned && event.target !== host && event.target !== state.trigger) close(false);
	});

	addEventListener("resize", place);
	addEventListener("scroll", function (event) {
		if (!state || (host && event.target === host)) return;
		if (matchMedia(SHEET).matches) return;
		var rect = state.trigger.getBoundingClientRect();
		state.y = null;
		if (rect.bottom < 0 || rect.top > innerHeight) close(false);
		else place();
	}, { capture: true, passive: true });

	/** Marked elements that are not links need a name and a place in the tab order. */
	function prepare() {
		document.querySelectorAll("[data-wotb]:not(a):not(button)").forEach(function (node) {
			if (!entryId(node)) return;
			if (!node.hasAttribute("tabindex")) node.tabIndex = 0;
			if (!node.hasAttribute("role")) node.setAttribute("role", "button");
		});
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", prepare);
	else prepare();

	window.wotbCard = {
		version: 1,
		close: function () {
			close(false);
		},
		/** Call after adding marked elements that are not links. */
		refresh: prepare,
	};
})();

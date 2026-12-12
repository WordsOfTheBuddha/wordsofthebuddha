// @ts-nocheck
/* Vanilla Service Worker for Words of the Buddha
 * - On install: cache a minimal, durable core from offline-manifest.json
 * - Fetch: navigation NetworkFirst with offline fallback; static assets CacheFirst
 * - Message API: CACHE_URLS (bulk), CANCEL_JOB, CLEAR_ALL
 */

declare let self: ServiceWorkerGlobalScope;

const CORE_CACHE = "core-v4";
const NAV_CACHE = "navigations-v1";
const ASSETS_CACHE = "assets-v1";
const FONTS_LOCAL_CACHE = "fonts-local-v1";
const FONTS_WEB_CACHE = "fonts-web-v1";

/** Prefer a short timeout only when we already have that page cached. */
const NAV_TIMEOUT_CACHED_MS = 8000;
const NAV_TIMEOUT_UNCACHED_MS = 28000;

// Consider URLs without a known file extension as HTML-like navigations.
// Slugs like "/sn12.2" include a dot but are NOT file extensions; we only
// treat it as an asset if the extension is in this known set.
const KNOWN_ASSET_EXT = new Set([
	"css",
	"js",
	"mjs",
	"json",
	"png",
	"jpg",
	"jpeg",
	"svg",
	"webp",
	"ico",
	"woff",
	"woff2",
	"ttf",
	"otf",
	"map",
	"txt",
	"pdf",
]);

function isHtmlLikePath(pathname: string): boolean {
	// Trailing slash or index.html are clearly navigations
	if (pathname.endsWith("/")) return true;
	if (/\/index\.html$/.test(pathname)) return true;
	// If there's no dot in the last path segment, it's HTML-like
	const last = pathname.split("/").pop() || "";
	const dotIdx = last.lastIndexOf(".");
	if (dotIdx === -1) return true;
	const ext = last.slice(dotIdx + 1).toLowerCase();
	// Treat unknown extensions as HTML-like to be safe
	return !KNOWN_ASSET_EXT.has(ext);
}

/* Cache Storage keeps decoded bodies, so transfer compression is lost the moment
 * a page is cached: the prerendered corpus costs ~177MB on disk versus ~30MB
 * gzipped. We therefore gzip HTML ourselves before storing it and decode on the
 * way out. A private marker header is used rather than Content-Encoding because
 * the browser does not re-apply content decoding to responses a service worker
 * synthesizes — every read must go through decodeCachedResponse.
 */
const CACHE_ENCODING_HEADER = "x-wotb-cache-encoding";

const canCompressCache =
	typeof CompressionStream !== "undefined" &&
	typeof DecompressionStream !== "undefined";

function isCompressibleResponse(res): boolean {
	if (!res || !res.ok || !res.body) return false;
	if (res.type === "opaque") return false;
	return (res.headers.get("content-type") || "").includes("text/html");
}

/** Stores `res` gzipped when possible, falling back to an as-is put. */
async function putMaybeCompressed(cache, key, res) {
	if (!canCompressCache || !isCompressibleResponse(res)) {
		return cache.put(key, res);
	}
	const fallback = res.clone();
	try {
		const compressed = await new Response(
			res.body.pipeThrough(new CompressionStream("gzip")),
		).arrayBuffer();
		const headers = new Headers(res.headers);
		headers.set(CACHE_ENCODING_HEADER, "gzip");
		headers.delete("content-length");
		await cache.put(
			key,
			new Response(compressed, {
				status: res.status,
				statusText: res.statusText,
				headers,
			}),
		);
	} catch {
		await cache.put(key, fallback);
	}
}

/** Inverse of putMaybeCompressed; a no-op for entries we did not compress. */
function decodeCachedResponse(res) {
	if (!res || res.headers.get(CACHE_ENCODING_HEADER) !== "gzip") return res;
	if (!res.body || typeof DecompressionStream === "undefined") return res;
	const headers = new Headers(res.headers);
	headers.delete(CACHE_ENCODING_HEADER);
	headers.delete("content-length");
	return new Response(
		res.body.pipeThrough(new DecompressionStream("gzip")),
		{
			status: res.status,
			statusText: res.statusText,
			headers,
		},
	);
}

/** Put each URL individually so one 404 does not abort the whole core. */
async function putCoreUrls(urls: string[]) {
	const cache = await caches.open(CORE_CACHE);
	for (const url of urls) {
		try {
			// Fonts have immutable HTTP caching; refresh the mutable shell only.
			const res = await fetch(url, {
				cache: url.startsWith("/assets/fonts/") ? "default" : "reload",
			});
			if (res && res.ok) await cache.put(url, res.clone());
		} catch {}
	}
}

/** Ensure shell pages stay interactive offline by caching their /_astro assets. */
async function precacheShellAssets(paths: string[]) {
	for (const path of paths) {
		try {
			const hit =
				(await caches.match(path)) ||
				(await fetch(path, { cache: "reload" }).catch(() => null));
			if (!hit || !hit.ok) continue;
			const html = await hit.clone().text();
			await prefetchLinkedAssets(html, new URL(path, self.location.origin));
		} catch {}
	}
}

self.addEventListener("install", (event) => {
	event.waitUntil(
		(async () => {
			try {
				let manifest: any = null;
				try {
					const res = await fetch("/offline-manifest.json", {
						cache: "no-store",
					});
					if (res.ok) {
						manifest = await res.clone().json();
						const core = await caches.open(CORE_CACHE);
						await core.put("/offline-manifest.json", res);
					}
				} catch {}
				// Minimal, durable core; do NOT include collection pages here
				const coreList = new Set<string>([
					"/",
					"/offline",
					"/search",
					"/manifest.webmanifest",
					...((manifest && manifest.coreAssets) || []),
				]);
				await putCoreUrls(Array.from(coreList));
				// Offline control center / home / search need their JS/CSS offline
				await precacheShellAssets(["/", "/offline", "/search"]);
			} catch (e) {
				// ignore
			}
			await self.skipWaiting();
		})(),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			// Drop old core caches when we bump the version
			try {
				const names = await caches.keys();
				await Promise.all(
					names.map((n) => {
						if (n.startsWith("core-") && n !== CORE_CACHE) {
							return caches.delete(n);
						}
						return Promise.resolve(false);
					}),
				);
			} catch {}
			// The browser starts the navigation request while this worker boots,
			// instead of after it has started and run its fetch handler.
			try {
				await self.registration.navigationPreload?.enable();
			} catch {}
			await self.clients.claim();
		})(),
	);
});

/**
 * Warms the nav + asset caches from a response. Never await this on the path
 * that produces a navigation response: reading the body and prefetching assets
 * would hold the document back by however long those fetches take.
 */
function warmFromResponse(res, cacheKey, cache, url) {
	const copy = res.clone();
	return (async () => {
		try {
			await putMaybeCompressed(cache, cacheKey, copy.clone());
			const ct = copy.headers.get("content-type") || "";
			if (ct.includes("text/html")) {
				await prefetchLinkedAssets(await copy.text(), url);
			}
		} catch {}
	})();
}

async function matchNavigationCache(req, url, cache) {
	const tryMatch = async (key) =>
		(await cache.match(key)) || (await caches.match(key));
	let cached = (await tryMatch(req)) || (await tryMatch(url.pathname));
	if (!cached) {
		const p = url.pathname;
		const variants = new Set();
		variants.add(p.endsWith("/") ? p.slice(0, -1) : p + "/");
		if (p.endsWith("/index.html"))
			variants.add(p.replace(/\/?index\.html$/, "/"));
		else variants.add((p.endsWith("/") ? p : p + "/") + "index.html");
		for (const v of variants) {
			cached = await tryMatch(v);
			if (cached) break;
		}
	}
	return cached;
}

/** Honest fallback when a navigation can't be fetched or served from cache. */
function unavailableNavigationResponse(url: URL) {
	const requested = `${url.pathname}${url.search || ""}`;
	const safePath = requested
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/"/g, "&quot;");
	const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Page unavailable — Words of the Buddha</title>
<style>
body{font-family:system-ui,sans-serif;max-width:36rem;margin:2.5rem auto;padding:0 1.25rem;line-height:1.5;color:#1a1a1a;background:#faf8f5}
h1{font-size:1.35rem;margin:0 0 .75rem}
p{margin:.5rem 0;color:#444}
a{color:#1d4ed8}
.box{border:1px solid #ddd;border-radius:8px;padding:1rem;margin-top:1.25rem;background:#fff}
</style>
</head>
<body>
<h1>This page isn’t available right now</h1>
<p>The site couldn’t load <code>${safePath}</code> from the network, and it isn’t cached on this device.</p>
<p>This can happen when the connection to wordsofthebuddha.org is slow or interrupted — even if other sites still work.</p>
<div class="box">
<p><a href="${safePath}">Retry this page</a></p>
<p><a href="/">Go to homepage</a></p>
<p><a href="/offline">Open Offline control center</a> to download collections for offline reading.</p>
</div>
<script>
document.querySelectorAll('a[href="${safePath}"]').forEach(function(a){
  a.addEventListener('click', function(e){ e.preventDefault(); location.reload(); });
});
</script>
</body>
</html>`;
	return new Response(html, {
		status: 503,
		statusText: "Service Unavailable",
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			"Cache-Control": "no-store",
		},
	});
}

async function networkFirst(req, event) {
	const url = new URL(req.url);
	const ctrl = new AbortController();
	// Request before any cache lookup: matchNavigationCache can search every
	// offline cache, and the document must not wait on that.
	const network = Promise.resolve(event && event.preloadResponse)
		.catch(() => undefined)
		.then((preloaded) => preloaded || fetch(req, { signal: ctrl.signal }));
	network.catch(() => {});

	const cache = await caches.open(NAV_CACHE);
	const existing = await matchNavigationCache(req, url, cache);
	const timeoutMs = existing
		? NAV_TIMEOUT_CACHED_MS
		: NAV_TIMEOUT_UNCACHED_MS;
	// A preloaded response cannot be aborted, so race it against the timeout.
	let timer;
	const timeout = new Promise((_, reject) => {
		timer = setTimeout(() => {
			ctrl.abort();
			reject(new Error("navigation timeout"));
		}, timeoutMs);
	});

	// Special-case /search: don't cache per-query HTML; only cache base shell when online
	const isSearch = url.pathname === "/search";

	try {
		const res = await Promise.race([network, timeout]);
		clearTimeout(timer);
		if (res && res.ok && !(isSearch && url.search)) {
			const warm = warmFromResponse(
				res,
				isSearch ? "/search" : req,
				cache,
				url,
			);
			if (event) event.waitUntil(warm);
		}
		return res;
	} catch (_) {
		clearTimeout(timer);
		if (isSearch) {
			const base = await caches.match("/search");
			if (base) return decodeCachedResponse(base);
			return unavailableNavigationResponse(url);
		}
		if (existing) return decodeCachedResponse(existing);
		// Do not substitute the Offline control center for arbitrary URLs —
		// that made flaky networks look like a broken / blank offline page.
		return unavailableNavigationResponse(url);
	}
}

// Core assets are stored separately so clearing downloads keeps the shell usable.
async function matchAsset(cache: Cache, req: Request) {
	const path = new URL(req.url).pathname;
	if (!path.startsWith("/_astro/")) {
		const core = await caches.match(req, { cacheName: CORE_CACHE });
		if (core) return core;
	}
	return cache.match(req);
}

async function cacheFirst(req, cacheName) {
	const cache = await caches.open(cacheName);
	const cached = cacheName === ASSETS_CACHE
		? await matchAsset(cache, req)
		: await cache.match(req);
	if (cached) return cached;
	try {
		const res = await fetch(req);
		if (res && (res.ok || res.type === "opaque"))
			await cache.put(req, res.clone());
		return res;
	} catch (_) {
		return cached || Response.error();
	}
}

// Network-first for assets: try network, cache result, fall back to cache if offline
async function networkFirstAsset(req, cacheName) {
	const cache = await caches.open(cacheName);
	try {
		const res = await fetch(req);
		if (res && (res.ok || res.type === "opaque")) {
			cache.put(req, res.clone());
		}
		return res;
	} catch (_) {
		const cached = await cache.match(req);
		return cached || Response.error();
	}
}

self.addEventListener("fetch", (event) => {
	const req = event.request;
	const url = new URL(req.url);

	// Detect localhost/dev environment
	const isLocalhost = /^localhost$|^127\.0\.0\.1$|^\[::1\]$/.test(
		self.location.hostname,
	);

	// In dev mode, use network-first for everything to avoid stale cache issues
	// Only intercept to provide offline fallback
	if (isLocalhost) {
		// For navigations in dev, use networkFirst (already handles offline fallback)
		if (req.mode === "navigate") {
			event.respondWith(networkFirst(req, event));
			return;
		}
		// For other requests in dev, prefer network but cache for offline
		if (url.origin === self.location.origin) {
			event.respondWith(networkFirstAsset(req, ASSETS_CACHE));
			return;
		}
		// Let external requests pass through
		return;
	}

	// === PRODUCTION MODE BELOW ===

	// Serve offline-manifest.json from cache when possible, with {} fallback offline
	if (
		url.origin === self.location.origin &&
		url.pathname === "/offline-manifest.json"
	) {
		event.respondWith(
			(async () => {
				const cached = await caches.match("/offline-manifest.json");
				if (cached) return decodeCachedResponse(cached);
				try {
					const res = await fetch(req);
					const core = await caches.open(CORE_CACHE);
					core.put("/offline-manifest.json", res.clone());
					return res;
				} catch (_) {
					return new Response("{}", {
						headers: { "content-type": "application/json" },
					});
				}
			})(),
		);
		return;
	}

	// Navigations
	if (req.mode === "navigate") {
		event.respondWith(networkFirst(req, event));
		return;
	}

	// Built asset bundles emitted by Astro/Vite
	// Skip caching large image assets (content-images) for offline to save storage
	if (
		url.origin === self.location.origin &&
		url.pathname.startsWith("/_astro/")
	) {
		// Raster images + SVG emitted as static URLs: don't CacheFirst so updated
		// icons/illustrations (e.g. design-system) aren't stuck after deploy.
		const isImage = /\.(webp|jpg|jpeg|png|avif|svg)$/i.test(url.pathname);
		if (isImage) {
			// Use network-first without persistent caching for discourse images
			event.respondWith(fetch(req).catch(() => Response.error()));
			return;
		}
		event.respondWith(cacheFirst(req, ASSETS_CACHE));
		return;
	}

	// Local assets
	if (
		url.origin === self.location.origin &&
		url.pathname.startsWith("/assets/")
	) {
		event.respondWith(cacheFirst(req, ASSETS_CACHE));
		return;
	}
	// Favicons/public
	if (
		url.origin === self.location.origin &&
		/(favicon|android-chrome|apple-touch-icon|robots\.txt)/.test(
			url.pathname,
		)
	) {
		event.respondWith(cacheFirst(req, ASSETS_CACHE));
		return;
	}
	// Fonts local
	if (
		url.origin === self.location.origin &&
		url.pathname.startsWith("/assets/fonts/")
	) {
		event.respondWith(cacheFirst(req, FONTS_LOCAL_CACHE));
		return;
	}
	// Google fonts
	if (/https?:\/\/fonts\.(gstatic|googleapis)\.com\//.test(url.href)) {
		event.respondWith(cacheFirst(req, FONTS_WEB_CACHE));
		return;
	}

	// Mermaid ESM under /vendor/ keeps stable filenames; network-first so
	// upgrades are not stuck behind cacheFirst after a deploy.
	if (
		url.origin === self.location.origin &&
		url.pathname.startsWith("/vendor/")
	) {
		event.respondWith(networkFirstAsset(req, ASSETS_CACHE));
		return;
	}

	// /on reference + export lists are fetched on demand; keep the last copy
	// so See Refs still works offline on a page the reader has used before.
	if (
		url.origin === self.location.origin &&
		url.pathname.startsWith("/on-data/")
	) {
		event.respondWith(networkFirstAsset(req, ASSETS_CACHE));
		return;
	}

	// Catch-all: cache any same-origin JS/CSS that wasn't handled above
	// This ensures dynamically imported chunks get cached for offline use
	if (url.origin === self.location.origin) {
		const ext = url.pathname.split(".").pop()?.toLowerCase();
		if (ext === "js" || ext === "mjs" || ext === "css") {
			event.respondWith(cacheFirst(req, ASSETS_CACHE));
			return;
		}
	}
});

// Messaging for bulk caching
const CONTROLLER: any = {
	abortController: null,
	paused: false,
	resumeResolvers: [],
};

function notifyAll(message: any) {
	return self.clients
		.matchAll({ includeUncontrolled: true })
		.then((clients) => {
			clients.forEach((c) => c.postMessage(message));
		});
}

function waitWhilePaused(signal: AbortSignal, progressKey: string) {
	if (!CONTROLLER.paused) return Promise.resolve();
	return new Promise<void>((resolve) => {
		const done = () => resolve();
		CONTROLLER.resumeResolvers.push(done);
		// If aborted while waiting, resolve immediately
		const onAbort = () => {
			signal.removeEventListener("abort", onAbort);
			resolve();
		};
		signal.addEventListener("abort", onAbort);
	});
}

async function fetchAndCacheBatch(urls, cacheName, signal, progressKey) {
	// Route non-HTML assets to the global assets cache (assets-v1); we ignore cacheName
	const assetsCache = await caches.open(ASSETS_CACHE);
	let done = 0;
	for (const url of urls) {
		if (signal.aborted) throw new Error("cancelled");
		// Pause support
		if (CONTROLLER.paused) {
			await notifyAll({
				type: "PAUSED",
				progressKey,
				done,
				total: urls.length,
			});
			await waitWhilePaused(signal, progressKey);
			if (signal.aborted) throw new Error("cancelled");
			await notifyAll({
				type: "RESUMED",
				progressKey,
				done,
				total: urls.length,
			});
		}
		try {
			const res = await fetch(url, { credentials: "same-origin" });
			if (res && (res.ok || res.type === "opaque")) {
				// Determine HTML-like by pathname and known asset extensions
				let treatAsNavigation = false;
				try {
					const u = new URL(url, self.location.origin);
					treatAsNavigation =
						u.origin === self.location.origin &&
						isHtmlLikePath(u.pathname);
				} catch {
					// If URL parsing fails, fall back to previous heuristic
					treatAsNavigation =
						/^\//.test(url) && !/\.[a-zA-Z0-9]+$/.test(url);
				}
				if (treatAsNavigation) {
					// Store navigation-like HTML only in NAV cache (deduplicate)
					const navCache = await caches.open(NAV_CACHE);
					try {
						const u = new URL(url, self.location.origin);
						// Skip storing /offline and /search HTML,
						// but still prefetch their linked assets.
						// Skip storing /offline HTML, but allow /search and others
						if (u.pathname !== "/offline") {
							await putMaybeCompressed(
								navCache,
								url,
								res.clone(),
							);
						}
						// Prefetch linked assets for this HTML (always)
						try {
							const ct = res.headers.get("content-type") || "";
							if (ct.includes("text/html")) {
								const html = await res.clone().text();
								await prefetchLinkedAssets(html, u);
							}
						} catch {}
					} catch {}
				} else {
					// Non-HTML assets go to ASSETS_CACHE
					await assetsCache.put(url, res.clone());
				}
			}
		} catch (e) {
			await notifyAll({
				type: "ERROR",
				progressKey,
				url,
				error: String(e),
			});
		}
		done += 1;
		await notifyAll({
			type: "PROGRESS",
			progressKey,
			done,
			total: urls.length,
		});
	}
}

// Extract and prefetch linked assets from HTML so offline pages include CSS/JS
async function prefetchLinkedAssets(html: string, baseUrl: URL) {
	try {
		const assetHrefs = new Set<string>();
		const re = /\b(?:href|src)=("|')(.*?)\1/gi;
		let m: RegExpExecArray | null;
		while ((m = re.exec(html))) {
			const raw = m[2];
			if (!raw) continue;
			// Resolve relative URLs against the page URL
			let abs: string;
			try {
				abs = new URL(raw, baseUrl).href;
			} catch {
				continue;
			}
			const u = new URL(abs);
			const sameOrigin = u.origin === self.location.origin;
			const path = u.pathname;
			// Same-origin app assets
			if (
				sameOrigin &&
				(path.startsWith("/_astro/") ||
					path.startsWith("/assets/") ||
					/favicon|manifest\.webmanifest/.test(path))
			) {
				assetHrefs.add(u.href);
			}
		}
		if (assetHrefs.size === 0) return;
		const cache = await caches.open(ASSETS_CACHE);
		await Promise.all(
			Array.from(assetHrefs).map(async (href) => {
				try {
					const req = new Request(href, {
						credentials: "same-origin",
					});
					const hit = await matchAsset(cache, req);
					if (hit) return;
					const res = await fetch(req);
					if (res && (res.ok || res.type === "opaque")) {
						await cache.put(req, res.clone());
					}
				} catch {}
			}),
		);
	} catch {}
}

self.addEventListener("message", (event) => {
	const data = event.data || {};
	// Lightweight handshake for clients to confirm SW control (useful on iOS PWA)
	if (data.type === "PING") {
		event.waitUntil(
			(async () => {
				try {
					await self.clients.claim();
				} catch {}
				try {
					(event.source as any)?.postMessage?.({ type: "PONG" });
				} catch {
					await notifyAll({ type: "PONG" });
				}
			})(),
		);
		return;
	}
	if (data.type === "CACHE_URLS") {
		const { urls = [], cacheName = "bulk-v1", progressKey = "job" } = data;
		CONTROLLER.abortController?.abort();
		CONTROLLER.abortController = new AbortController();
		CONTROLLER.paused = false;
		// drain previous resolvers
		(CONTROLLER.resumeResolvers || []).splice(0).forEach((fn: Function) => {
			try {
				fn();
			} catch {}
		});
		const signal = CONTROLLER.abortController.signal;
		event.waitUntil(
			(async () => {
				try {
					await notifyAll({
						type: "STARTED",
						progressKey,
						total: urls.length,
					});
					await fetchAndCacheBatch(
						urls,
						cacheName,
						signal,
						progressKey,
					);
					await notifyAll({ type: "DONE", progressKey });
				} catch (e) {
					const msgType =
						String(e) === "cancelled" ? "CANCELLED" : "ERROR";
					await notifyAll({
						type: msgType,
						progressKey,
						error: String(e),
					});
				}
			})(),
		);
	} else if (data.type === "CANCEL_JOB") {
		CONTROLLER.abortController?.abort();
		CONTROLLER.paused = false;
		(CONTROLLER.resumeResolvers || []).splice(0).forEach((fn: Function) => {
			try {
				fn();
			} catch {}
		});
	} else if (data.type === "PAUSE_JOB") {
		CONTROLLER.paused = true;
		notifyAll({ type: "PAUSED", progressKey: data.progressKey || "job" });
	} else if (data.type === "RESUME_JOB") {
		CONTROLLER.paused = false;
		(CONTROLLER.resumeResolvers || []).splice(0).forEach((fn: Function) => {
			try {
				fn();
			} catch {}
		});
		notifyAll({ type: "RESUMED", progressKey: data.progressKey || "job" });
	} else if (data.type === "CLEAR_ALL") {
		event.waitUntil(
			(async () => {
				// Delete all non-core caches for a clean reset, keep CORE_CACHE
				const keys = await caches.keys();
				await Promise.all(
					keys.map((k) => {
						if (k.startsWith("core-"))
							return Promise.resolve(false);
						return caches.delete(k);
					}),
				);
				// Try to refresh core entries from network when possible
				try {
					const core = await caches.open(CORE_CACHE);
					const [offlineRes, manifestRes, searchRes] =
						await Promise.all([
							fetch("/offline", { cache: "reload" }).catch(
								() => null,
							),
							fetch("/offline-manifest.json", {
								cache: "reload",
							}).catch(() => null),
							fetch("/search", { cache: "reload" }).catch(
								() => null,
							),
						]);
					if (offlineRes && offlineRes.ok) {
						await core.put("/offline", offlineRes.clone());
						try {
							await prefetchLinkedAssets(
								await offlineRes.clone().text(),
								new URL("/offline", self.location.origin),
							);
						} catch {}
					}
					if (manifestRes && manifestRes.ok)
						await core.put(
							"/offline-manifest.json",
							manifestRes.clone(),
						);
					if (searchRes && searchRes.ok) {
						await core.put("/search", searchRes.clone());
						try {
							await prefetchLinkedAssets(
								await searchRes.clone().text(),
								new URL("/search", self.location.origin),
							);
						} catch {}
					}
				} catch {}
				await notifyAll({ type: "CLEARED" });
			})(),
		);
	}
});

self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	const target =
		event.notification.data && typeof event.notification.data.url === "string"
			? event.notification.data.url
			: "/search?mode=ask";
	event.waitUntil(
		(async () => {
			const windows = await self.clients.matchAll({
				type: "window",
				includeUncontrolled: true,
			});
			for (const client of windows) {
				if ("focus" in client) {
					await client.focus();
					if ("navigate" in client && target) {
						try {
							await client.navigate(target);
						} catch {}
					}
					return;
				}
			}
			await self.clients.openWindow(target);
		})(),
	);
});

#!/usr/bin/env node
/**
 * Keeps the by-heart course's heavy media in Cloudflare R2 rather than in git:
 * films, sound, and pictures over 200 KB. See scripts/README-course-media.md.
 *
 *   yarn course:media:push            upload new files from course-media/, check them, and list them
 *   yarn course:media:push --dry-run  say what would be uploaded
 *   yarn course:media:check           check every listed file at its public address
 *   yarn course:media:pull            download the listed files into course-media/
 *
 * Each version has a name of its own, with a part of its checksum in it. So a page that is
 * still open, or an earlier version of the site, goes on finding the file it asks for.
 * Nothing is ever replaced or deleted.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FOLDER = join(ROOT, "course-media");
const LIST = join(ROOT, "src/data/learnPali/courseMedia.json");
const PREFIX = "course/";
const CACHE = "public, max-age=31536000, immutable";
const TYPES = {
	".mp4": "video/mp4",
	".webm": "video/webm",
	".mp3": "audio/mpeg",
	".m4a": "audio/mp4",
	".ogg": "audio/ogg",
	".opus": "audio/ogg",
	".wav": "audio/wav",
	".webp": "image/webp",
	".avif": "image/avif",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".png": "image/png",
	".svg": "image/svg+xml",
};

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const readList = () => JSON.parse(readFileSync(LIST, "utf8"));
const publicUrl = (list, file) => `${(process.env.PUBLIC_COURSE_MEDIA_BASE_URL || list.base).replace(/\/+$/, "")}/${file}`;

function filesIn(folder) {
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) return filesIn(path);
		return entry.name.startsWith(".") ? [] : [path];
	});
}

async function openStore() {
	const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
	if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
		throw new Error("Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY in .env, as for the audio.");
	}
	const { S3Client, HeadObjectCommand, PutObjectCommand } = await import("@aws-sdk/client-s3");
	const client = new S3Client({
		region: "auto",
		endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
		credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
		requestChecksumCalculation: "WHEN_REQUIRED",
		responseChecksumValidation: "WHEN_REQUIRED",
	});
	const Bucket = R2_BUCKET || "dhamma-audio";
	return {
		/** The checksum of what is stored under a name, or null when the name is free. */
		async stored(Key) {
			try {
				const { ETag, ContentLength } = await client.send(new HeadObjectCommand({ Bucket, Key }));
				return { md5: (ETag ?? "").replaceAll('"', ""), bytes: ContentLength };
			} catch (error) {
				if (error?.$metadata?.httpStatusCode === 404) return null;
				throw error;
			}
		},
		// “If-None-Match: *” makes the store itself refuse to write over a file.
		put: (Key, Body, ContentType) =>
			client.send(new PutObjectCommand({ Bucket, Key, Body, ContentType, CacheControl: CACHE, IfNoneMatch: "*" })),
	};
}

/** What is wrong with a file at its public address. Safari plays a film only when it can ask for a part of it. */
async function problemsAt(url, { bytes, sha256: sum, type }) {
	const problems = [];
	const whole = await fetch(url, { cache: "no-store" });
	if (!whole.ok) return [`it answers ${whole.status}`];
	const data = Buffer.from(await whole.arrayBuffer());
	if (data.length !== bytes) problems.push(`it has ${data.length} bytes, not ${bytes}`);
	if (sha256(data) !== sum) problems.push("its checksum is different");
	if (whole.headers.get("content-type") !== type) problems.push(`its type is ${whole.headers.get("content-type")}`);
	if (whole.headers.get("cache-control") !== CACHE) problems.push(`its cache header is ${whole.headers.get("cache-control")}`);
	const part = await fetch(url, { headers: { Range: "bytes=100-199" }, cache: "no-store" });
	const piece = Buffer.from(await part.arrayBuffer());
	if (part.status !== 206 || part.headers.get("content-range") !== `bytes 100-199/${bytes}` || !piece.equals(data.subarray(100, 200)))
		problems.push(`a request for a part of it answers ${part.status}`);
	return problems;
}

async function check(list, names = Object.keys(list.files)) {
	let bad = 0;
	for (const name of names) {
		const url = publicUrl(list, list.files[name].file);
		const problems = await problemsAt(url, list.files[name]);
		console.log(`${problems.length ? "✗" : "✓"} ${name}: ${url}${problems.length ? ` (${problems.join("; ")})` : ""}`);
		if (problems.length) bad += 1;
	}
	return bad;
}

async function push(dryRun) {
	if (!existsSync(FOLDER)) throw new Error("There is no course-media folder. Put new files in it, such as course-media/home/film-wide.mp4.");
	const list = readList();
	const store = dryRun ? null : await openStore();
	const changed = [];
	for (const path of filesIn(FOLDER)) {
		const name = relative(FOLDER, path).split(sep).join("/");
		const type = TYPES[extname(name).toLowerCase()];
		if (!type) throw new Error(`${name}: this kind of file is not known. Add it to TYPES.`);
		const data = readFileSync(path);
		const sum = sha256(data);
		if (list.files[name]?.sha256 === sum) continue;
		const end = extname(name);
		const file = `${name.slice(0, -end.length)}.${sum.slice(0, 12)}${end}`;
		console.log(`${dryRun ? "Would upload" : "Uploading"} ${name} as ${PREFIX}${file} (${(data.length / 1e6).toFixed(2)} MB)`);
		if (dryRun) continue;
		const stored = await store.stored(PREFIX + file);
		if (stored && (stored.bytes !== data.length || stored.md5 !== createHash("md5").update(data).digest("hex")))
			throw new Error(`${PREFIX}${file} is already there with other content, so nothing was written.`);
		if (!stored) await store.put(PREFIX + file, data, type);
		changed.push([name, { file, bytes: data.length, sha256: sum, type }]);
	}
	if (!changed.length) return console.log(dryRun ? "Nothing was uploaded." : "Everything is up to date.");
	const next = { ...list, files: Object.fromEntries(Object.entries({ ...list.files, ...Object.fromEntries(changed) }).sort()) };
	const bad = await check(next, changed.map(([name]) => name));
	if (bad) throw new Error("The list was not changed, because an uploaded file did not pass its check.");
	writeFileSync(LIST, `${JSON.stringify(next, null, "\t")}\n`);
	console.log("Now commit src/data/learnPali/courseMedia.json.");
}

async function pull() {
	const list = readList();
	for (const [name, { file, sha256: sum }] of Object.entries(list.files)) {
		const path = join(FOLDER, name);
		if (existsSync(path)) {
			console.log(sha256(readFileSync(path)) === sum ? `✓ ${name}` : `${name}: your own version stays as it is`);
			continue;
		}
		const answer = await fetch(publicUrl(list, file));
		if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
		const data = Buffer.from(await answer.arrayBuffer());
		if (sha256(data) !== sum) throw new Error(`${name}: the download is damaged`);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, data);
		console.log(`Downloaded ${name}`);
	}
}

const [action, ...rest] = process.argv.slice(2);
try {
	if (action === "push") await push(rest.includes("--dry-run"));
	else if (action === "check") process.exitCode = (await check(readList())) ? 1 : 0;
	else if (action === "pull") await pull();
	else throw new Error("Say push, check or pull.");
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import list from "../../data/learnPali/courseMedia.json";
import { courseMediaUrl, type CourseMedia } from "./courseMedia";

const COURSE = /(^|\/)(learn-?pali|by-?heart|learn|grove|recite|course(-media)?)([/.-]|$)/i;
const FILM_OR_SOUND = /\.(mp4|m4v|mov|webm|mkv|mp3|m4a|aac|ogg|opus|wav|flac)$/i;
const PICTURE = /\.(webp|avif|jpe?g|png|gif|svg|tiff?)$/i;
const MOST = 200_000;

/** Heavy files belong in R2, as scripts/README-course-media.md says. */
const isTooHeavy = (path: string, bytes: number) =>
	COURSE.test(path) && (FILM_OR_SOUND.test(path) || (PICTURE.test(path) && bytes > MOST));

test("no film, sound or large picture of the course is kept in git", () => {
	assert.ok(isTooHeavy("public/images/learn-pali/home/film-wide.mp4", 1));
	assert.ok(isTooHeavy("src/assets/grove/map.png", MOST + 1));
	assert.ok(!isTooHeavy("public/images/learn-pali/home/night.webp", MOST));
	assert.ok(!isTooHeavy("src/assets/content-images/an3.65.png", 1_464_820));
	const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 1 << 26 }).split("\0");
	const heavy = tracked.filter((path) => COURSE.test(path) && existsSync(path) && isTooHeavy(path, statSync(path).size));
	assert.deepEqual(heavy, [], "Move these to R2: see scripts/README-course-media.md");
});

test("every listed file has a name of its own version", () => {
	for (const [name, { file, sha256 }] of Object.entries(list.files)) {
		const end = name.slice(name.lastIndexOf("."));
		assert.equal(file, `${name.slice(0, -end.length)}.${sha256.slice(0, 12)}${end}`);
		assert.equal(courseMediaUrl(name as CourseMedia), `${list.base}/${file}`);
	}
	assert.match(readFileSync("src/utils/learnPali/homePage.ts", "utf8"), /courseMediaUrl\(/);
});

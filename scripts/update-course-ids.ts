/** Adds the course's new ids to publishedIds.json. It never takes one out. */
import { writeFileSync } from "node:fs";
import file from "../src/data/learnPali/publishedIds.json";
import renamed from "../src/data/learnPali/renamedIds.json";
import { idProblems, idsToday, type PublishedIds } from "../src/utils/learnPali/publishedIds";
import type { IdKind } from "../src/utils/learnPali/renamedIds";

const { published, retired } = file as PublishedIds;
let added = 0;
for (const [kind, ids] of Object.entries(idsToday()) as [IdKind, string[]][]) {
	const all = [...new Set([...(published[kind] ?? []), ...ids])].sort();
	added += all.length - (published[kind]?.length ?? 0);
	published[kind] = all;
}
writeFileSync(
	new URL("../src/data/learnPali/publishedIds.json", import.meta.url),
	`${JSON.stringify({ published, retired }, null, "\t")}\n`,
);
console.log(`${added} new ids added.`);
const problems = idProblems({ published, retired }, renamed);
for (const problem of problems) console.error(problem);
if (problems.length) process.exitCode = 1;

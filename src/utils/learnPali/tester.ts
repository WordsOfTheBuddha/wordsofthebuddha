/**
 * Whether this page is a tester's own copy of the course. The test has its own address,
 * and what it saves stays apart from the course's own, in the browser and on the server.
 */
export const testerCode: string | null =
	typeof document !== "undefined" && typeof document.getElementById === "function"
		? (document.getElementById("learn-beta")?.dataset.code ?? null)
		: null;

/** What everything saved in the browser for this copy starts with. */
export const savedPrefix = testerCode ? `learn-pali-tester-${testerCode}-` : "learn-pali-";

/** Sent with requests about progress, so that it is kept with the invitation and not with an account. */
export const TESTER_HEADER = "x-course-tester";
export const testerHeaders = (): Record<string, string> => (testerCode ? { [TESTER_HEADER]: testerCode } : {});

export const COURSE_NAME = "Learn by Heart";
/** Goes on from the name, as one sentence. */
export const COURSE_TAGLINE = "the Dhamma that leads to awakening";

/** A greeting for the learner's own clock, with a first name when one is known. */
export function greeting(now: number, displayName?: string): string {
	const hour = new Date(now).getHours();
	const words =
		hour >= 5 && hour < 12
			? "Good morning"
			: hour >= 12 && hour < 17
				? "Good afternoon"
				: "Good evening";
	// Accounts without a name show their email address, which is not a name.
	const first = displayName?.includes("@") ? "" : displayName?.trim().split(/\s+/)[0];
	return first ? `${words}, ${first}` : words;
}

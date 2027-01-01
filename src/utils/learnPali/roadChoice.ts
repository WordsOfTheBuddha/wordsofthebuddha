/** Who comes along the road this time. */
import { ROAD_MEETINGS, type RoadMeeting } from "../../data/learnPali/roadMeetings";
import type { GroveState } from "./groveState";
import { isLearned, type LearnPaliProgress } from "./progress";

/** Of the walks on which someone could come, how many stay quiet. */
export const QUIET_SHARE = 0.4;

const isOn = ({ road, near }: RoadMeeting, from: string, to: string): boolean =>
	(!road || (road.includes(from) && road.includes(to))) && (!near || near === from || near === to);

/** The first walk on a road that has a main meeting, until that has happened. */
export const mainMeeting = (from: string, to: string, met: Record<string, number>): RoadMeeting | undefined =>
	ROAD_MEETINGS.find((meeting) => meeting.main && isOn(meeting, from, to) && !met[meeting.id]);

/**
 * The main meeting comes on the first walk. After that it is someone whom the learner hasn't met and
 * whose words touch on what the learner knows, or nobody. Nobody is met twice, except for a question
 * that was answered wrongly: it comes back on the next walk, until it is answered right.
 */
export function meetingOn(
	from: string,
	to: string,
	{ met, missed }: Pick<GroveState, "met" | "missed">,
	/** Only the passages that were begun are in here. */
	seeds: LearnPaliProgress["seeds"],
	random: () => number = Math.random,
): RoadMeeting | null {
	const main = mainMeeting(from, to, met);
	if (main) return main;
	const knows = (id: string) => Boolean(seeds[id] && isLearned(seeds[id]));
	const open = ROAD_MEETINGS.filter(
		(meeting) => !meeting.main && isOn(meeting, from, to) && !met[meeting.id] && (meeting.knows ?? []).every(knows),
	);
	const [again] = open.filter(({ id }) => missed[id]).sort((a, b) => missed[a.id] - missed[b.id]);
	if (again) return again;
	if (!open.length || random() < QUIET_SHARE) return null;
	return open[Math.floor(random() * open.length)];
}

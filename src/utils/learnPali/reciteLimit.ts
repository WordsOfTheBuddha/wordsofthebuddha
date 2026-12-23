/** Checks by one person in a day. A busy day of recall is about ten passages, some said twice. */
export const DAILY_CHECKS = 20;
/** Checks by everyone in a day, so that the cost can never run away: about $2 at half a cent each. */
export const ALL_DAILY_CHECKS = 400;

export type Used = { own: number; all: number };

export const mayCheck = ({ own, all }: Used): boolean => own < DAILY_CHECKS && all < ALL_DAILY_CHECKS;

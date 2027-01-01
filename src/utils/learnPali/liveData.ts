/**
 * Whether this server may write to what learners have saved. A deployment of a branch
 * uses the same database, so it keeps the course's records under names of its own.
 */
export const isTrialServer = (): boolean => process.env.VERCEL_ENV === "preview";

export const recordName = (name: string): string => (isTrialServer() ? `${name}-trial` : name);

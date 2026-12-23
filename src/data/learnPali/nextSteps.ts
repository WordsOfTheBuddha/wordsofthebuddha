import type { NextSteps } from "./types";

/**
 * What follows each passage once it can be recalled, by passage id: a new line
 * to read, the passage in the learner's own words, and a daily-life question.
 * Empty until the drafted ones have been checked against the teaching.
 */
export const NEXT_STEPS: Record<string, NextSteps> = {};

/** Asks the bottom drawer to open a Pāli word, or its DPD and PED view. */
export const PALI_WORD_EVENT = "wotb:pali-word";
export type PaliWordEvent = CustomEvent<{ word: string; dictionaries?: boolean }>;

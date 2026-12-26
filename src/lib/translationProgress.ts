/** The model that translates pages. Pinned, not a floating alias, for steady output. */
export const TRANSLATION_MODEL = {
  id: "gemini-3.8-flash",
  name: "Gemini 3.8 Flash",
} as const;

/** What a translation does, in order. The language island lists these to the reader. */
export const TRANSLATION_STEPS = ["read", "translate", "style", "check", "save"] as const;
export type TranslationStep = (typeof TRANSLATION_STEPS)[number];

/** `done` of `total` texts have come back from the model in this step. */
export type TranslationProgress = {
  step: TranslationStep;
  done: number;
  total: number;
};

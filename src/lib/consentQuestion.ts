"use client";


import { useSyncExternalStore } from "react";
import { getConsent, mustAsk, type Consent } from "./consent";
import { hasTranslationNotice } from "./translationNotice";

// Cross-component signal, like navHover: the footer opens the analytics question, and
// the site menu (UniversalNav) shows it.

type Question = {
  open: boolean;
  /** The second row, "Limited". Open from the start, so a no is as near as a yes. */
  rows: boolean;
  /** The tile that says what is recorded. */
  details: boolean;
  /** Just given. Its button turns into a check, then `said` shows the message. */
  answer: Consent | null;
  said: boolean;
  /** The footer link that opened it, which gets keyboard focus back. */
  opener: HTMLElement | null;
};

const CLOSED: Question = { open: false, rows: true, details: false, answer: null, said: false, opener: null };
// A beat after the page arrives, so the menu is seen growing.
const DELAY = 1200;
// Reading on this far puts the question away.
const SCROLL = 60;
// This near the end of the page counts as the end.
const END = 24;
// Between these widths the translation message, top right, would lie on the question.
const CROWDED = "(min-width: 768px) and (max-width: 1279px)";

let question = CLOSED;
let openedAt = 0;
const listeners = new Set<() => void>();

export function changeQuestion(change: Partial<Question>) {
  question = { ...question, ...change };
  listeners.forEach((l) => l());
}

export function openQuestion(change: Partial<Question> = {}) {
  openedAt = scrollY;
  changeQuestion({ ...CLOSED, open: true, ...change });
}

/** What it shows stays as it was while it folds away. */
export const closeQuestion = () => changeQuestion({ open: false, details: false });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useQuestion = () => useSyncExternalStore(subscribe, () => question, () => CLOSED);

/**
 * Asks a visitor who has to be asked, once the page has settled and again at the end
 * of a page. Where the translation message is in the way, it is asked only at the end,
 * when the menu is at the bottom of the screen. Reading on puts the question away, but
 * not an answer being shown.
 */
export function watchQuestion() {
  const ask = () => {
    if (!question.open && mustAsk() && getConsent() === null) openQuestion();
  };
  const isEnd = () => document.documentElement.scrollHeight - scrollY - innerHeight <= END;
  let wasEnd = isEnd();
  const onScroll = () => {
    const end = isEnd();
    const moved = Math.abs(scrollY - openedAt) > SCROLL;
    if (question.open && !question.answer && !end && moved) closeQuestion();
    if (end && !wasEnd) ask();
    wasEnd = end;
  };
  const timer = setTimeout(() => {
    if (!(hasTranslationNotice() && matchMedia(CROWDED).matches)) ask();
  }, DELAY);
  addEventListener("scroll", onScroll, { passive: true });
  return () => {
    clearTimeout(timer);
    removeEventListener("scroll", onScroll);
  };
}

"use client";

import { Component } from "react";
import { captureEnglish, revealTranslation } from "@/lib/translationReveal";

/**
 * Streams the translation in when `translated` turns true (see
 * lib/translationReveal). A class, because only `getSnapshotBeforeUpdate` runs in
 * the update that swaps the text, while the page still holds the English.
 */
export class TranslationReveal extends Component<{ translated: boolean }> {
  private end: (() => void) | null = null;

  getSnapshotBeforeUpdate(prev: { translated: boolean }) {
    return this.props.translated && !prev.translated ? captureEnglish() : null;
  }

  componentDidUpdate(
    prev: { translated: boolean },
    _state: unknown,
    english: ReturnType<typeof captureEnglish> | null,
  ) {
    if (prev.translated === this.props.translated) return;
    this.end?.();
    this.end = english && revealTranslation(english);
  }

  componentWillUnmount() {
    this.end?.();
    this.end = null;
  }

  render() {
    return null;
  }
}

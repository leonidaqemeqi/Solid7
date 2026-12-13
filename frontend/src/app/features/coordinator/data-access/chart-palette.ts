import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import type { Palette } from './trends.logic';

/** Chart colours from the design tokens; call in an injection context. */
export function chartPalette(): Palette {
  const doc = inject(DOCUMENT);
  const css = doc.defaultView?.getComputedStyle(doc.documentElement);
  const token = (name: string, fallback: string) => css?.getPropertyValue(name).trim() || fallback;
  return {
    need: token('--warning', '#d99a00'),
    supply: token('--success', '#1f7a55'),
    text: token('--text-muted', '#5d6b63'),
    grid: token('--divider', '#ebe7d8'),
    font: css?.fontFamily || 'Arial, sans-serif',
  };
}

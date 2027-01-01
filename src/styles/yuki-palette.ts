// yuki-design 1.1.0 · generated from tokens.json by scripts/build.mjs · do not edit
export const version: string = "1.1.0";
export const primitive = {
  "snow": "#fcfcff",
  "paper": "#ffffff",
  "frost": "#f6f7fd",
  "frost2": "#eef0fa",
  "frost3": "#e9ebf7",
  "mist": "#e2e5f4",
  "mist2": "#cdd2ec",
  "lilac": "#8f96d6",
  "lilacPale": "#b9bef0",
  "periwinkleBright": "#6870bd",
  "periwinkle": "#565ea8",
  "periwinkleDeep": "#444b93",
  "slateSoft": "#7c80a3",
  "slate": "#5c6085",
  "slate2": "#4c5070",
  "ink3": "#3a3c58",
  "ink2": "#2b2c40",
  "ink": "#232438",
  "faint": "#aeb1cc",
  "blush": "#fbeff3",
  "blushDecor": "#efc6d1",
  "roseSoft": "#a0607c",
  "rose": "#a24f6c",
  "onInk": "#f4f5fd",
  "onInkMuted": "#d7daf0",
  "night": "#1a1b2c",
  "night2": "#222338",
  "night3": "#2a2b42",
  "nightLine": "#35374f",
  "nightLine2": "#474a68",
  "nightText": "#eceefb",
  "nightText2": "#cfd2ee",
  "nightMuted": "#a3a7cc",
  "nightAccent": "#b9bef0",
  "nightAccentStrong": "#d4d7fa",
  "nightStrand1": "#9ea5ea",
  "nightRose": "#e6a3b8",
  "nightBlush": "#3a2633"
} as const;
/** Resolved role colors for the light (default) theme. Prefer CSS var(--y-<role>) in markup. */
export const light = {
  "bg": "#fcfcff",
  "surface": "#ffffff",
  "panel": "#f6f7fd",
  "panel-strong": "#eef0fa",
  "panel-deep": "#e9ebf7",
  "line": "#e2e5f4",
  "line-strong": "#cdd2ec",
  "decor": "#8f96d6",
  "text-strong": "#232438",
  "text": "#232438",
  "text-2": "#232438",
  "text-muted": "#4c5070",
  "text-faint": "#aeb1cc",
  "accent": "#565ea8",
  "accent-strong": "#444b93",
  "accent-bright": "#6870bd",
  "highlight": "#a24f6c",
  "highlight-bg": "#fbeff3",
  "highlight-decor": "#efc6d1",
  "selected-bg": "#2b2c40",
  "selected-fg": "#ffffff",
  "selected-muted": "#b9bef0",
  "focus": "#565ea8",
  "selection": "#e2e5f4",
  "ink-panel": "#232438",
  "on-ink": "#f4f5fd",
  "on-ink-muted": "#f4f5fd",
  "on-ink-accent": "#b9bef0",
  "strand-1": "#565ea8",
  "strand-2": "#2b2c40",
  "strand-3": "#a0607c",
  "cycle": "#a24f6c",
  "edge": "#3a3c58",
  "edge-muted": "#7c80a3",
  "grid": "#cdd2ec",
  "node": "#ffffff",
  "node-frozen": "#eef0fa",
  "node-created": "#fbeff3"
} as const;
/** Resolved role colors for the opt-in night theme. */
export const night = {
  "bg": "#1a1b2c",
  "surface": "#222338",
  "panel": "#2a2b42",
  "panel-strong": "#2a2b42",
  "panel-deep": "#35374f",
  "line": "#35374f",
  "line-strong": "#474a68",
  "decor": "#a3a7cc",
  "text-strong": "#eceefb",
  "text": "#eceefb",
  "text-2": "#eceefb",
  "text-muted": "#cfd2ee",
  "text-faint": "#7c80a3",
  "accent": "#b9bef0",
  "accent-strong": "#d4d7fa",
  "accent-bright": "#9ea5ea",
  "highlight": "#e6a3b8",
  "highlight-bg": "#3a2633",
  "highlight-decor": "#a0607c",
  "selected-bg": "#eceefb",
  "selected-fg": "#1a1b2c",
  "selected-muted": "#5c6085",
  "focus": "#b9bef0",
  "selection": "#474a68",
  "ink-panel": "#222338",
  "on-ink": "#eceefb",
  "on-ink-muted": "#eceefb",
  "on-ink-accent": "#b9bef0",
  "strand-1": "#9ea5ea",
  "strand-2": "#eceefb",
  "strand-3": "#e6a3b8",
  "cycle": "#e6a3b8",
  "edge": "#cfd2ee",
  "edge-muted": "#a3a7cc",
  "grid": "#474a68",
  "node": "#222338",
  "node-frozen": "#2a2b42",
  "node-created": "#3a2633"
} as const;
/** Material roles for 3D models (sRGB hex; convert with toLinearRGBA for glTF). */
export const model = {
  "strand-1": "#6870bd",
  "strand-2": "#3a3c58",
  "strand-3": "#a0607c",
  "faces": "#8f96d6",
  "grid": "#6870bd",
  "diagonal": "#444b93",
  "final-faces": "#efc6d1",
  "final-grid": "#a0607c",
  "final-diagonal": "#a24f6c",
  "wires": "#7c80a3",
  "cells": "#cdd2ec",
  "edges": "#2b2c40",
  "vertex": "#7c80a3"
} as const;
/** SVG stroke-dasharray per strand; "none" means solid. */
export const dash = {
  "strand-1": "none",
  "strand-2": "6 5",
  "strand-3": "2 4"
} as const;
export type Role = keyof typeof light;
export type ModelRole = keyof typeof model;

/** CSS reference for a role, e.g. cssVar('strand-1') -> 'var(--y-strand-1)'. */
export function cssVar(role: Role): string {
  return 'var(--y-' + role + ')';
}

/** Stroke color and dash pattern for strand 1, 2 or 3. */
export function strand(i: 1 | 2 | 3, theme: 'light' | 'night' = 'light') {
  const key = ('strand-' + i) as `strand-${1 | 2 | 3}`;
  return {color: (theme === 'night' ? night : light)[key], dash: dash[key]};
}

/** sRGB hex -> linear RGBA, as glTF baseColorFactor expects. */
export function toLinearRGBA(hexColor: string, alpha = 1): [number, number, number, number] {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hexColor.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return [r, g, b, alpha];
}

/**
 * Recolor named glTF materials of a loaded <model-viewer> element.
 * mapping: material name -> model role. Source alpha is kept.
 */
export function recolorModel(element: {model?: {materials: ReadonlyArray<{name: string; pbrMetallicRoughness: {baseColorFactor: readonly number[]; setBaseColorFactor(c: [number, number, number, number]): void}}>}}, mapping: Record<string, ModelRole>): void {
  for (const material of element.model?.materials ?? []) {
    const role = mapping[material.name];
    if (!role) continue;
    const pbr = material.pbrMetallicRoughness;
    pbr.setBaseColorFactor(toLinearRGBA(model[role], pbr.baseColorFactor[3]));
  }
}

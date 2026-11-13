---
name: 六抽屉移动柜 · 组装说明
description: A flat-pack assembly booklet on a phone, one moving isometric drawing per step, black ink on white.
colors:
  ink: "#111111"
  ground: "#ffffff"
  soft: "#f0f0f0"
  line: "#d6d6d6"
  sub: "#484848"
  on-ink: "#ffffff"
  ink-dark: "#f2f2f2"
  ground-dark: "#111111"
  soft-dark: "#1f1f1f"
  line-dark: "#3a3a3a"
  sub-dark: "#b3b3b3"
  on-ink-dark: "#111111"
typography:
  display:
    fontFamily: "\"Cab Digits\", -apple-system, \"PingFang SC\", \"Noto Sans SC\", \"Microsoft YaHei\", sans-serif"
    fontSize: "64px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "-apple-system, \"PingFang SC\", \"Hiragino Sans GB\", \"Noto Sans SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "-apple-system, \"PingFang SC\", \"Hiragino Sans GB\", \"Noto Sans SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: "-apple-system, \"PingFang SC\", \"Hiragino Sans GB\", \"Noto Sans SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.7
    fontFeature: "\"tnum\""
  body-small:
    fontFamily: "-apple-system, \"PingFang SC\", \"Hiragino Sans GB\", \"Noto Sans SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.65
  note:
    fontFamily: "-apple-system, \"PingFang SC\", \"Hiragino Sans GB\", \"Noto Sans SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "-apple-system, \"PingFang SC\", \"Hiragino Sans GB\", \"Noto Sans SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1
  code:
    fontFamily: "\"Cab Digits\", -apple-system, \"PingFang SC\", \"Noto Sans SC\", \"Microsoft YaHei\", sans-serif"
    fontSize: "15px"
    fontWeight: 800
    lineHeight: 1
rounded:
  code: "6px"
  row: "10px"
  box: "14px"
  pill-step: "22px"
  pill-bar: "26px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "14px"
  xl: "24px"
  section: "48px"
components:
  button-next:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill-bar}"
    padding: "0 18px"
    height: "52px"
  button-back:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill-bar}"
    padding: "0 18px"
    height: "52px"
  button-replay:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill-bar}"
    padding: "0 18px"
    height: "52px"
  button-disabled:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.line}"
    rounded: "{rounded.pill-bar}"
    height: "52px"
  step-button:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill-step}"
    height: "44px"
  step-button-current:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.pill-step}"
    height: "44px"
  parts-box:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.box}"
    padding: "12px 14px"
  part-code:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.code}"
    padding: "0 4px"
    height: "28px"
  parts-row-current:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.row}"
    padding: "9px 10px"
---

# Design System: 六抽屉移动柜 · 组装说明

## Overview

**Creative North Star: "The Flat-Pack Booklet"**

The page is an assembly booklet opened on a phone held on the floor among the parts. Each step is one large drawing with a huge heavy step number in its corner, the parts you need gathered in a rounded black-outlined box, and two short lines of plain words. Everything around the drawing is black ink on white paper; the only greys live inside the drawing, which keeps the anatomy kit's line work, four-tone shading and one lit accent for the parts being installed.

Density is low and the hierarchy is blunt: number, drawing, title, parts, words, then controls pinned to the thumb. The chrome never moves; the drawing is the only animated thing. The dark build is the same booklet in white ink on near-black.

The style follows the owner's chosen reference, an IKEA-like assembly booklet, and deliberately carries none of IKEA's name, logo or blue-and-yellow. There is no brand colour at all. The direction rejected the engineering card (Fig labels, mono corner captions, hairline frames around the page chrome) and the self-advancing tour.

**Key Characteristics:**
- Pure white ground, black ink, no brand colour; greys only inside the drawing.
- One giant heavy step number (64px, 56px on phones) set into the drawing's top-left corner.
- Rounded, thick black outlines (2px) on the parts box and the pill buttons; part codes in small outlined squares.
- Pills and circles for everything you tap; filled black means "this one" or "go".
- Authored SVG icons in 2px round strokes.
- Motion only in the drawing; chrome swaps instantly.

## Colors

A monochrome ink-and-paper palette with two themes that are exact inversions; no hue anywhere in the page chrome.

### Primary
- **Booklet Ink** (ink / ink-dark): every word, every outline, the filled 下一步 pill, the current step circle, the scrubber's played track and thumb, the focus ring and text selection.

### Neutral
- **Paper White** (ground / ground-dark): the page, the drawing's paper (the kit's page, paper and card tokens are overridden to this ground so the drawing sits directly on the page), and the fill of every outlined control.
- **Pencil Grey** (sub / sub-dark): secondary words only: the header subtitle, the live part count, tips, the parts-list footnotes. Never for instructions.
- **Rule Grey** (line / line-dark): the unplayed scrubber track, resting step-circle outlines, the sticky bar's top rule, and disabled controls.
- **Highlight Tint** (soft / soft-dark): the background of the parts-list rows the current step uses.
- **Reverse Ink** (on-ink / on-ink-dark): text and icons on filled black (or filled white in dark) pills.

### Named Rules
**The No Brand Colour Rule.** The page chrome is ink, ground and greys only. The drawing's kit carries red, green and blue tones; this build uses none of them, and the one accent inside the drawing is the kit's lit edge (black in light, white in dark) on the parts being installed.

**The Greys Stay In The Drawing Rule.** Shading, faces and halos belong to the isometric drawing (the anatomy kit's tokens). Page surfaces never take a grey fill except the current-row tint.

## Typography

**Display Font:** Cab Digits (Noto Sans Bold, digits, × and / only, inlined) with the system CJK sans as fallback
**Body Font:** System CJK sans (-apple-system, PingFang SC, Hiragino Sans GB, Noto Sans SC, Microsoft YaHei)

**Character:** Heavy, wide digits do the shouting; every Chinese word reads in the phone's own sans, bold for titles and plain for instructions, readable at arm's length. Numerals are tabular everywhere.

### Hierarchy
- **Display** (800, 64px / 56px under 520px, line-height 1, -0.03em): the step number in the drawing's corner. Nothing else.
- **Headline** (800, 24px, 1.3, balanced wrap): the step title.
- **Title** (800, 22px, 1.3): section headings such as 零件清单.
- **Body** (400, 17px, 1.7, max 36em): the step instruction.
- **Body Small** (400, 15px, 1.65, max 38em): tips (in Pencil Grey, led by the "!" icon in ink), the header subtitle, the part count (600).
- **Note** (400, 14px, 1.7, max 38em): footnotes about gaps in the paper manual.
- **Label** (700, 17px, line-height 1): bar buttons; step circles use 700 at 16px; parts-box rows 600 at 16px.
- **Code** (800, 15px): part codes 1–8 and A–E inside outlined squares; quantities (2×, 若干) in 800.

### Named Rules
**The Digits Face Rule.** Cab Digits sets numbers and part codes only (step number, step circles, quantities, codes). Its subset covers 0–9, × and /; letters A–E fall back to the system sans at the same weight. Do not set Chinese text in it.

## Layout

Phone first, one column. A small title line (17px bold, subtitle right-aligned) sits above the drawing; the drawing runs full width with the step number top-left and the live part count bottom-right, capped in height at max(200px, 100svh − 470px) so title, parts box and instruction reach the first viewport. A 44px-tall scrubber follows, then the text block (14px top padding), then the 12 step circles (6 per row under 520px and from 900px; 12 per row between), then the control bar.

The control bar is a three-column grid (上一步 / 重播 / 下一步, outer columns equal) pinned to the screen bottom with safe-area padding, a 1px Rule Grey top border and a soft upward shadow. From 900px the page becomes a two-column grid (1.3fr drawing, 1fr text, 48px gap) inside min(1120px, 100% − 64px); the bar unpins and loses its border and shadow, and the parts list flows in two columns.

Spacing rhythm: 6–8px inside groups, 12–14px between text blocks, 24px before the step circles, 48px before the parts list, 64px at the page end.

## Elevation & Depth

The page is flat. Depth belongs to the drawing: the kit's four-tone shading and a soft blurred halo under the workbench mat. Page chrome uses outlines, not shadows, with two exceptions that serve state and position.

### Shadow Vocabulary
- **Pinned bar lift** (`box-shadow: 0 -6px 14px -6px rgb(0 0 0 / .14)`): only on the sticky control bar while it floats over content on phones.
- **Hover lift** (`box-shadow: 0 2px 6px rgb(0 0 0 / .18)`): bar buttons on hover-capable pointers only.

### Named Rules
**The Outline Before Shadow Rule.** Containers are defined by a 2px ink outline, never by a raised card. Shadows are soft and only mark the pinned bar or a hover.

## Shapes

Rounded and friendly. Pills for bar buttons (26px radius at 52px tall) and step circles (22px at 44px), a 14px corner on the parts box, 10px on highlighted list rows, 6px on the 28px part-code squares, and a full circle for the 28px scrubber thumb (with a 3px ground ring). Outlines are thick: 2px on the parts box and bar buttons, 1.5px on part codes and step circles. Icons are drawn on a 24px grid in 2px round-capped, round-joined strokes, shown at 22px (20px for the tip mark).

## Components

### Buttons
Big, round and thumb-sized; filled means go.
- **Shape:** full pill (26px radius), 52px tall, 18px side padding (12px under 520px), icon and label with a 6px gap.
- **Next (下一步):** filled ink with reverse text, chevron after the label.
- **Back (上一步):** ground fill, 2px ink outline, chevron before the label.
- **Replay (重播):** the same pill with a transparent outline, so it reads as plain text with a replay arrow.
- **Disabled:** outline and text drop to Rule Grey.
- **Hover / Focus / Active:** soft hover lift on hover-capable pointers; 2px ink focus ring offset 3px; pressed moves down 1px.

### Step circles
- **Style:** 44px-tall pills in a grid, 1.5px Rule Grey outline, ink digits (700, 16px).
- **Current:** filled ink with reverse digits (aria-current="step"). Hover darkens the outline to ink.

### Parts box
- **Corner Style:** 14px.
- **Border:** 2px ink.
- **Internal Padding:** 12px 14px, rows 8px apart: quantity (800), outlined part code, part name (600, 16px).

### Part code
Small outlined square (min 28×28px, 6px radius, 1.5px ink border, 800 weight) holding 1–8 or A–E, used in the parts box and the parts list so the codes match the paper manual at a glance.

### Parts list
Rows in a three-column grid (quantity, code, name), 10px radius, 9px 10px padding. Rows the current step uses take the Highlight Tint and bold text.

### Scrubber
A native range input, 44px touch height, 4px track (played part ink, rest Rule Grey), 28px ink thumb with a 3px ground ring.

### Drawing stage
The anatomy kit's isometric drawing on the page ground. The step number overlays the top-left, the live part count (600, 15px, Pencil Grey) the bottom-right. Tapping it replays the step. The drawing plays once on arrival and holds; between steps it fades out and back in over 180ms on the kit's ease (cubic-bezier(.32,.72,0,1)). Reduced motion shows the end state.

## Do's and Don'ts

### Do:
- **Do** keep the page chrome in ink, ground and the three greys; let the drawing carry all shading.
- **Do** set step numbers huge and heavy (64px, 800) in the drawing's corner, and part codes in outlined squares matching the paper manual.
- **Do** make every tap target at least 44px tall; bar buttons are 52px pills pinned to the thumb on phones.
- **Do** fill only the thing that means "go" or "you are here" (下一步, the current step circle).
- **Do** draw icons as SVG on a 24px grid in 2px round strokes.
- **Do** keep chrome changes instant; only the drawing animates.

### Don't:
- **Don't** add a brand colour, or IKEA's name, logo or blue-and-yellow.
- **Don't** frame the page chrome like an engineering card: no Fig labels, mono corner captions or hairline frames around text and controls. (Mono text engraved inside the drawing, such as the mat's step label, is the kit's material and stays.)
- **Don't** advance steps on their own; each step plays once and holds.
- **Don't** raise containers with shadows; outline them in ink.
- **Don't** set instructions in Pencil Grey; it is for tips, counts and notes.

# Bīja — Grove Progression & Meditation Space Plan

This plan captures the long-term vision for the **Bīja** Learn Pali grove: a quiet, living space that grows bit by bit from real learning progress and eventually becomes a calm grove where the user can sit, read, and meditate.

> **Core principle:** Nothing wilts, dies, or is taken away. Every tree, plant, stone, stream, and bench reflects genuine recall and steady care. No punitive streaks, no ads, no clutter.

---

## Current State (Implemented)

- User-facing copy renamed from field/farm/sow to **grove / clearing / plant** terminology while keeping internal IDs, types, and storage keys (`field-tender`, `FIELD_DUKKHA`, `learn-pali-progress-v1`) unchanged.
- Layered isometric SVG clearing (`src/utils/learnPali/groveArt.ts`) with:
  - Main clearing (6 core Field 1 seeds) and theme glades (6 optional theme seeds).
  - Clickable, keyboard-accessible plant buttons using `plantStageSvg(stage, planted)`.
  - Due shimmer indicator, light/dark palettes, and `prefers-reduced-motion` support.
  - Subtle progress-driven additions (extra trees, understory bushes, flowers, pond scale/ripples).

---

## Target Architecture

Keep the grove strictly a **pure projection of existing progress** (`LearnPaliProgress`), with no separate game economy that competes with spaced recall:

1. **Data / Manifest (`src/data/learnPali/grove.ts`)**
   - Define **zones** (main clearing, theme glades, future Four Noble Truths groves).
   - Define **plant species** per seed/theme (e.g., *Bodhi*, *Sāla*, *Lotus*, *Bamboo*, *Mango*, *Jasmine*), each mapped to the 7 growth stages (`seed → sprout → leaf → bud → blossom → fruit → evergreen`).
   - Define **environmental props** unlocked purely by milestones (already-tracked metrics: `seeds` planted, `stage` reached, `drops`, `hiddenBonusFound`, `days`, `badges`, `grammarGuides`).

2. **Renderer (`src/utils/learnPali/groveArt.ts`)**
   - Split SVG layers cleanly so they can evolve independently:
     1. Sky & time-of-day / theme tint (gentle, subtle)
     2. Distant hills & horizon
     3. Ground, clearings, and stepping-stone paths
     4. Water features (pond, stream, lotus pads, ripples)
     5. Flora (species-specific stage artwork per seed)
     6. Environmental props (benches, lanterns, stone stupa/seat, bridges)
     7. Ambient particles (soft rain ripples, drifting leaves — disabled under `prefers-reduced-motion`)

3. **Persistence**
   - No new storage required for Phase 1–2: everything derives deterministically from `LearnPaliProgress`.
   - Future user-placed customization (Phase 3+) can store optional layout choices (`groveLayout?: Record<string, string>`) in local-first progress and merge cleanly.

4. **Accessibility & Performance**
   - Keep every interactive seed as a real HTML `<button>` over the SVG stage.
   - Maintain crisp labels and contrast in both light and dark modes.
   - Respect `prefers-reduced-motion: reduce`.
   - SVG stays lightweight and vector-crisp at 100%–120% font scaling on mobile and desktop.

---

## Phases

### Phase 1 — Progress-Honest Clearing (Next)
- Start a brand-new grove noticeably **sparser** (fewer background trees/flowers initially) so planting the first seeds feels clearly transformative.
- Tie each background element to a concrete milestone (e.g., first seed plants the sapling border; first sprout brings wildflowers; 3+ planted seeds add understory shade; raindrops fill and widen the pond).
- Show a quiet, optional tooltip/legend listing what the next milestone adds without turning it into a checklist grind.

### Phase 2 — Species & Richer Stage Art (Forest-like Detail)
- Replace generic stage icons inside the grove with **distinct, illustrated botanical silhouettes** per seed or theme:
  - Core Dukkha clearing: Bodhi & Sāla saplings maturing into broad-canopy trees.
  - Sati glade: Bamboo & ferns (calm, upright growth).
  - Mettā glade: Flowering trees & lotus pond blooms.
  - Appamāda glade: Sturdy evergreen / pine silhouettes.
- Differentiate all 7 stages visually inside the grove (height, canopy layers, blossoms, fruit, warm glow at evergreen).

### Phase 3 — Expanding Grove & Unlockable Elements
- As more Noble Truth groves (`Samudaya`, `Nirodha`, `Magga`) are added, the clearing **expands horizontally/along a walking path** connecting groves.
- Unlock peaceful environmental details tied to existing badges/milestones:
  - Stepping-stone **water pathway** & small wooden **footbridge** (raindrops / rain catcher)
  - A wooden **meditation bench** or stone **sitting seat** (steady growth / days visited)
  - Soft garden **lanterns** for dark mode (grammar guides viewed / early morning or evening visits)
  - Additional wildflowers, lotus pads, and gentle pond ripples (evergreen seeds)

### Phase 4 — “Sit in the Grove” Meditation & Reading Mode
- A dedicated, timer-free (or optional gentle bell) view that hides controls and opens the user’s own grown grove in full viewport.
- Optional companion display: a single verbatim Pali verse from one of the user’s planted seeds, with toggleable English translation.
- No scoring, no prompts, no streaks—just the grove the user built through steady study.

### Phase 5 — Optional Richer Rendering
- Only after Phases 1–4 feel genuinely serene and cohesive: evaluate subtle parallax or optional WebGL/2.5D depth if it improves feel without hurting mobile performance or battery life.

---

## Guiding Constraints
- Always keep **authentic Pali passages** and site translations at the center; the grove is the quiet vessel, never a distraction from the teaching.
- Keep **mobile + 120% font scaling** overflow-free.
- Keep all grove growth **additive and non-punitive**—never decay, wilt, or reset.

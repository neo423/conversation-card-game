# Editorial Tabletop Background Visual Revision QA

Date: 2026-07-28  
Status: PASS  
Scope: tabletop tokens, static background presentation, automated contract, and visual evidence only

## TDD

- [x] RED: `node --test tests/tabletopStyles.test.mjs` returned 3 passing and 2 failing tests before the Editorial Tabletop implementation.
- [x] The two expected failures identified the missing Editorial palette and layer budgets, plus the missing directional `::after` shadow.
- [x] GREEN: the same focused command returned 5 passing and 0 failing tests after the CSS implementation.
- [x] Full regression: `npm.cmd test` returned 84 passing and 0 failing tests.
- [x] Node syntax: all 27 `.js` and `.mjs` files passed `node --check`.

## Locked Palette and Budgets

| Role | Token | Value |
|---|---|---|
| Matte base | `--color-table-base` | `#D8D0C5` |
| Softbox light | `--color-table-light` | `#E6DFD5` |
| Warm midtone | `--color-table-warm-mid` | `#D4CBC0` |
| Surface shadow | `--color-table-shadow` | `#C8BEB1` |
| Cool ambient separation | `--color-table-cool-accent` | `#BFC0BA` |
| Paper/mineral texture | `--tabletop-texture-opacity` | `0.012` |
| Editorial shadow | `--tabletop-editorial-shadow-opacity` | `0.035` |

## Static Five-Layer Composition

1. Matte Tabletop Base uses the warm low-saturation base token.
2. Softbox Lighting uses a broad 142-degree gradient from upper-left light to lower-right shadow.
3. Ambient Card Pool uses a broad cool-gray radial layer around the central card area; it does not create a white hotspot.
4. Mineral / Paper Fiber Texture uses three low-contrast CSS gradients at 1.2% opacity.
5. Abstract Editorial Shadow uses one broad directional gradient and one broad radial layer at 3.5% opacity.

Both pseudo-elements use `pointer-events: none`, remain at `z-index: 0`, and all direct content remains at `z-index: 1`.

## Performance and Safety

- [x] Static CSS gradients only.
- [x] No image texture, remote asset, data URI, Canvas, WebGL, or background animation.
- [x] No `background-attachment: fixed`.
- [x] No `filter`, `backdrop-filter`, or animated compositing layer.
- [x] Portrait and desktop use the same visual system; the desktop media query changes only gradient position and size.

## Responsive Browser QA

| Viewport | Horizontal overflow | Content / CTA | Background result |
|---|---:|---|---|
| `320 x 568` | `0px` | CTA bottom `544px`; fully visible | Warm matte surface remains clean; no seams or heavy vignette |
| `390 x 844` | `0px` | CTA bottom `820px`; fully visible | Card is the focal point; texture is not visibly noisy |
| `768 x 1024` | `0px` | CTA bottom `1000px`; fully visible | Desktop gradient positions switch without changing visual language |
| `1440 x 900` | `0px` | `.screen` remains `960px`; CTA bottom `876px` | No banding, repeating tile, white circle, or empty flat field |

All four viewports retained the existing three-card Hero and homepage layout.

## Card Separation

- [x] Card Back: the deep Navy surface remains clearly separated from the warm Editorial Tabletop.
- [x] Question Face Level 3: the warm Ivory face remains distinct through the cool-gray ambient pool, Navy border, physical edge, and existing card shadow.
- [x] The background change did not modify `styles/card.css`, shared card DOM, stars, typography, or card shadows.

## Browser, Network, and Scope

- [x] Homepage console: 0 errors and 0 warnings.
- [x] Card fixture console: 0 errors and 0 warnings.
- [x] Homepage, fixture, CSS, UI modules, SVG, and pinned GSAP resources returned HTTP 200.
- [x] No Card Back, Question Face, homepage layout, Domain, Session, Controller, or gameplay file changed.
- [x] Premium Task 5 and the original implementation Task 9 were not executed.

## Screenshot Evidence

- `tests/manual/screenshots/2026-07-28-editorial-tabletop-home-390x844.png`
- `tests/manual/screenshots/2026-07-28-editorial-tabletop-home-1440x900.png`
- `tests/manual/screenshots/2026-07-28-editorial-tabletop-card-back-390x844.png`
- `tests/manual/screenshots/2026-07-28-editorial-tabletop-question-face-level-3-390x844.png`

# DevShift — Brand Design System & Guidelines

> **Single Source of Truth:** [config/brand.json](file:///Users/rajatchugh/Documents/video-editor/config/brand.json)

## 1. Logo System
- **Primary Lockup (`880 × 200` SVG):** [assets/brand/logo.svg](file:///Users/rajatchugh/Documents/video-editor/assets/brand/logo.svg) (mirrored to `public/brand/logo.svg`)
- **Profile Icon (`512 × 512` SVG):** [assets/brand/profile-icon.svg](file:///Users/rajatchugh/Documents/video-editor/assets/brand/profile-icon.svg) (mirrored to `public/brand/profile-icon.svg`)
- **Concept:** Geometric **`D`** built from a crisp white vertical stem, electric mint → violet rounded bowl, and inner terminal shift chevron (`>`).
- **Usage:** Render on `#0B0D12` or `#131722`. Keep at least `0.5×` stem-height clear space. Do not stretch, rotate, or recolor the mint→violet gradient. Legible down to `32 × 32 px`.

## 2. Color Palette
| Token | Role | Hex |
|---|---|---|
| `bg` | Deep charcoal / near black | `#0B0D12` |
| `surface` | Elevated dark card | `#131722` |
| `border` | Subtle hairline border | `#262D3F` |
| `text` | Primary white text | `#F8FAFC` |
| `muted` | Light grey secondary text | `#A1A8B8` |
| `accent` | Electric mint / teal | `#2DD4BF` |
| `secondary` | Violet | `#8B5CF6` |

## 3. Typography
- **Display / Wordmark / Headings:** `Geist` (fallback `Inter`), weight `700–800`
- **Body / Technical Captions:** `Inter` (fallback `Geist`), weight `600–800`, `52px` on `1080 × 1920`
- **Code / Terminal / Kickers / Tagline:** `JetBrains Mono`, weight `600–700`

## 4. `9:16` Safe Zones & Spacing (`1080 × 1920`)
- Outer horizontal margins: `60px` (`960px` active width)
- Top HUD pill: `top: 76px`
- Motion / screen-recording stage: `top: 230px`, `bottom: 440px`
- Captions safe zone: `bottom: 205px`, max **2 short lines**
- Progress hairline: `bottom: 112px`, `8px` height

## 5. Brand Integrity Check
```bash
.venv/bin/python scripts/validate_brand.py
```
Fails if `brand.json` mirrors drift, if an episode manifest overrides `brand`, or if stale `Headline Se Aage` / `Rajat Builds` references appear in active files.

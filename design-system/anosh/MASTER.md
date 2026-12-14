# Design System Master File — Anosh

> **LOGIC:** Global Source of Truth for the **Anosh** React Native mobile application (Drinking Water & Soft Drinks Delivery), redesigned from Stitch project **Anosh Water E-commerce App** (`1380501367503932880`).
> Clean Minimalist Hydration & Beverage Commerce palette anchored in **Ocean Blue (`#0077B6` / `#005D90`), Refreshing Cyan (`#50D9FE` / `#B3EBFF`), Pure White (`#FFFFFF`), and Ice Surfaces (`#FAF8FF` / `#F2F3FF`)**.

---

**Project:** Anosh  
**Domain:** Packaged Drinking Water & Soft Drinks Mobile Commerce  
**Stack:** React Native (Expo + TypeScript + React Navigation)  

---

## Color System

### Light Theme (Default)

| Role | Hex | Usage |
|------|-----|--------------|
| Primary Ocean Blue | `#0077B6` | Primary CTAs, interactive badges, active filter pills, quantity `+` buttons |
| Primary Dark | `#005D90` | Brand wordmark, high-emphasis headers, active segment labels, totals |
| Primary Soft Fixed | `#CDE5FF` | Active bottom tab pill indicator, verified/secure badges, soft containers |
| Ocean Cyan Accent | `#00B4D8` | Focus rings, unread notification indicators, accents |
| Bright Cyan | `#50D9FE` | Cart tab badge, chilled delivery highlights |
| Soft Cyan Container | `#B3EBFF` | Chilled Van / Express badges, In Stock / Delivered success pills |
| Deep Cyan On-Container | `#005C70` / `#00677D` | High-contrast labels inside cyan containers |
| Ice Canvas | `#FAF8FF` | Root screen canvas |
| Pure White Surface | `#FFFFFF` | Cards, elevated sheets, sticky footers, tab bar |
| Surface Ice Tint | `#F2F3FF` | Soft input containers, segmented pill tracks, secondary cards |
| Surface Muted | `#EAEDFF` | Muted containers, neutral dividers & pending stepper nodes |
| Hairline Border | `#E2E7F0` / `#BFC7D1` | Card borders & resting input outlines |
| Destructive Crimson | `#BA1A1A` | Validation errors, Out of Stock, cancel order confirmation |
| Soft Danger Container | `#FFDAD6` | Soft danger banner & Secure Logout button container (`#93000A` text) |
| Deep Navy Ink | `#131B2E` | Primary headings & body text |
| Slate Secondary | `#404850` / `#707881` | Subtitles, metadata, placeholders |

### Dark Theme (Optional Toggle in Profile)

| Role | Hex | Usage |
|------|-----|--------------|
| App Canvas | `#0F172A` | Deep ocean slate canvas |
| Surface Card | `#1A243B` | Cards, bottom sheets |
| Tab Bar Surface | `#162036` | Bottom tab navigation surface |
| Elevated Surface | `#23304D` | Nested elevated blocks |
| Surface Tint / Muted | `#21304E` / `#283554` | Inputs, chip tracks, secondary panels |
| Border Slate-Blue | `#2D3C5C` / `#3F537D` | Hairline borders & outlines |
| Primary Ocean Blue | `#0077B6` | Primary buttons & active highlights |
| Light Ocean Accent | `#94CCFF` | High-contrast interactive labels & totals |
| Cyan Accent / Success | `#4CD6FB` | Delivered, In Stock, live status indicators |
| Danger Coral | `#FFB4AB` | Validation errors & alerts (`#690005` soft container) |
| Text Primary | `#EEF0FF` | Primary headings & body |
| Text Secondary | `#C2C9D6` | Metadata & captions |

---

## Typography & Scale

- **Display / Headings:** `Plus Jakarta Sans` (`PlusJakartaSans_600SemiBold`, `PlusJakartaSans_700Bold`, `PlusJakartaSans_800ExtraBold`)
- **Body / Controls / Numerals:** `Inter` (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, `Inter_700Bold`) with `tabular-nums` for prices, totals, stock counts, and tracking IDs.

---

## Layout, Spacing & Elevation Rhythm

- **8dp / 4dp Grid:** `4, 8, 12, 16, 20, 24, 32`
- **Screen Horizontal Gutter:** `16px`
- **Radii:** Small `8px`, Medium `12px`, Cards `16px`, Large Cards `20px`, Hero Cards `24px`, Chips/Pills `999px`
- **Touch Targets:** Minimum `44x44pt` (`hitSlop` on compact icon buttons), consistent spacing between adjacent touchables
- **Safe Areas:** `SafeAreaView` / `useSafeAreaInsets()` on all headers, bottom tab bars, and sticky checkout bars

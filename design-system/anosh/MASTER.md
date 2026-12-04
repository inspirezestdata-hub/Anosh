# Design System Master File — Anosh

> **LOGIC:** Global Source of Truth for the **Anosh** React Native mobile application (Drinking Water & Soft Drinks Delivery).
> Strictly adheres to shades of **Blue**, **Red**, and **White** across all surfaces, components, badges, and imagery.

---

**Project:** Anosh  
**Domain:** Packaged Drinking Water & Soft Drinks Mobile Commerce  
**Stack:** React Native (Expo + TypeScript + React Navigation)  

---

## Color System (Strictly Blue, Red & White Shades)

### Light Theme (Default)

| Role | Hex | Usage |
|------|-----|-------|
| Primary Blue | `#0057D9` | Primary brand actions, active tab, water category accent, focus ring |
| Primary Blue Pressed | `#0042A8` | Pressed state for primary blue controls |
| Sky Hydration Blue | `#0284C7` | Water purity badges, delivery tracking progress, links |
| Ice Surface Blue | `#EFF6FF` | Subtle section highlights, active chips, water category cards |
| Soft Tint Blue | `#E2EEFC` | Input backgrounds, skeleton placeholders, subtle pills |
| Frost Border Blue | `#C3DAF7` | Card hairlines, input borders, dividers |
| Deep Navy Text | `#0A1F44` | Primary headings & body text (`> 15:1` contrast on white) |
| Muted Navy Text | `#4B6488` | Subtitles, metadata, secondary labels (`> 5.8:1` on white) |
| Accent Red | `#D91E2A` | Promotional offers, soft drinks accents, checkout/order CTAs, wishlist hearts |
| Deep Ruby Red | `#A6111B` | Pressed state for red CTAs & destructive actions |
| Blush Red Tint | `#FFF1F2` | Discount badges, low-stock alerts, soft drink category highlight |
| Blush Red Border | `#FECDD3` | Offer card & alert hairlines |
| Pure White | `#FFFFFF` | Cards, elevated sheets, modal surfaces, text on blue/red |
| App Canvas | `#F6FAFF` | Root screen canvas (crisp white-blue wash) |

### Dark Theme (Optional Toggle in Profile)

| Role | Hex | Usage |
|------|-----|-------|
| App Canvas | `#061328` | Deep midnight navy canvas |
| Surface Card | `#0C2142` | Cards, tab bar, bottom sheets |
| Muted Surface | `#132D56` | Inputs, nested cards, chips |
| Border Blue | `#1F4278` | Hairline borders & dividers |
| Primary Blue | `#3B9EFF` | Primary brand buttons & active highlights |
| Accent Red | `#F43F5E` | Offers, wishlist, soft drinks accent, alerts |
| Text Primary | `#FFFFFF` | Primary headings & body |
| Text Secondary | `#B6CBE8` | Metadata & captions (`> 8:1` on `#0C2142`) |

---

## Typography & Scale

- **System-Native Clean Sans + Platform-Crisp Numerals (`tabular-nums` for prices, totals, stock counts, and tracking IDs)**
- **Display / Hero Title:** `28px`, Bold (`800`), line-height `34px`, letter-spacing `-0.5px`
- **Screen Header:** `22px`, Bold (`700`), line-height `28px`
- **Section Heading:** `18px`, Bold (`700`), line-height `24px`
- **Card Title:** `15px`, SemiBold (`600`), line-height `20px`
- **Body Regular:** `14px–15px`, Regular (`400`), line-height `21px`
- **Caption / Meta:** `12px–13px`, Medium (`500`), line-height `17px`
- **Badge / Overline:** `11px`, Bold (`700`), uppercase, letter-spacing `0.6px`

---

## Layout, Spacing & Elevation Rhythm

- **8dp / 4dp Grid:** `4, 8, 12, 16, 20, 24, 32, 40`
- **Screen Horizontal Gutter:** `16px` (`24px` max-width centered on tablet)
- **Radii:** Cards `16px`–`20px`, Hero Banners `24px`, Buttons `14px`, Inputs `14px`, Chips/Badges `999px`
- **Touch Targets:** Minimum `44x44pt` (`hitSlop` on compact icon buttons), `8px+` gap between adjacent touchables
- **Safe Areas:** `SafeAreaView` / `useSafeAreaInsets()` on all headers, bottom tab bars, and sticky checkout bars

---

## UX & Accessibility Rules

1. **Vector Icons Only:** Use `@expo/vector-icons` (`Ionicons` / `MaterialCommunityIcons`) and `react-native-svg`; never use raw emojis as UI icons.
2. **Pressable Feedback:** Use `<Pressable>` with subtle opacity/background state shift (150ms feel, no layout-shifting scale jumps).
3. **Keyboard & Form UX:** Proper `keyboardType` (`email-address`, `phone-pad`, `number-pad`), `KeyboardAvoidingView`, visible labels, inline validation errors, and `accessibilityLabel` on every control.
4. **Reduced Motion:** Check `AccessibilityInfo.isReduceMotionEnabled()` for animated transitions.
5. **No Off-Brand Hues:** No orange, purple, green, or yellow UI chrome — express status (In Stock / Confirmed / Delivered / Offer / Out of Stock) strictly through crisp **Blue**, **Red**, and **White** contrast hierarchy and clear iconography.

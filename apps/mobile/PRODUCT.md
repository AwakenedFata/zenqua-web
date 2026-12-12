# PRODUCT.md — ZenQua Mobile (Flutter Adaptive: iOS & Android)

> Child Impeccable product context for `apps/mobile` (`SKILLS.md` Section 4.2). Reconciled with root [`PRODUCT.md`](../../PRODUCT.md), [`docs/PRD.md`](../../docs/PRD.md), [`DESIGN.md`](../../DESIGN.md), and [`docs/platform-parity.md`](../../docs/platform-parity.md).

## Platform
adaptive

## Primary Audience
Indonesian household water managers (owners and family members) recording manual water meter readings on Android and iOS smartphones—often one-handed near an outdoor PDAM or well water meter—checking daily usage vs. targets, reviewing unusual-usage alerts, sharing printable reports, and managing household conservation habits.

## Platform Strategy (iOS HIG + Android Material 3)
- **iOS (`DEC-008` Official Apple HIG Reference Fallback):** 5-section translucent `CupertinoTabBar` (sections only, never actions), `CupertinoNavigationBar` with trailing `+` action, preserved left-edge swipe-back gesture, `CupertinoAlertDialog` / `CupertinoDatePicker` / grouped inset lists, `>= 44pt` touch floor, Dynamic Type text scaling, safe-area insets.
- **Android (Material Design 3):** Compact `NavigationBar` (`< 600dp`) switching to `NavigationRail` (`>= 600dp`), single contextual `FloatingActionButton` (`Catat Meteran`) on primary tracking tabs only, system predictive Back preserved, Material dialogs/bottom sheets/pickers, `>= 48dp` touch floor, edge-to-edge + IME window insets.
- **Underwater Atmosphere (`DEC-024` Amended):** Native Flutter `FragmentProgram` GLSL shader (`shaders/underwater.frag`) strictly on Welcome (Screen 1) & Auth (Screens 2–4), capped `<= 30 FPS`, pausing automatically when backgrounded or under `MediaQuery.disableAnimations` / **`Hemat Baterai`**. Operate/Read screens remain 100% solid daylight (`#F5F8F6` / `#FFFFFF`).
- **Light Theme MVP (`DEC-022` Option A):** Light appearance only in MVP with semantic tokens ready for post-MVP dark mode.

## Impeccable Tooling Scope Note
- `impeccable detect` targets HTML/CSS only and is NOT run on Dart source (`SKILLS.md` Section 4.2).
- Native verification uses Impeccable `ios.md` / `android.md` / `audit.native.md` / `adapt.native.md` code-level review, `flutter analyze`, `flutter test` (testing both `TargetPlatform.iOS` and `TargetPlatform.android` widget trees), `flutter build apk --debug`, and macOS CI (`flutter build ios --no-codesign` per `DEC-010` Option A).

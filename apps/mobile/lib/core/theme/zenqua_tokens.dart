import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

/// Canonical ZenQua WCAG 2.2 AA design tokens synced with packages/design-tokens/tokens.json (v1.2.0-phase1-rev2).
abstract final class ZenQuaTokens {
  static const String version = '1.2.0-phase1-rev2';

  static const Color brandPrimary = Color(0xFF0F766E);
  static const Color brandPrimaryHover = Color(0xFF0B5D57);
  static const Color brandDeep = Color(0xFF123B3A);
  static const Color brandPrimarySoft = Color(0xFFE1F2F0);

  static const Color surfaceCanvas = Color(0xFFF5F8F6);
  static const Color surfaceElevated = Color(0xFFFFFFFF);
  static const Color surfaceSubtle = Color(0xFFEBF2EE);
  static const Color surfaceSidebar = Color(0xFFEDF3F0);

  static const Color textPrimary = Color(0xFF142321);
  static const Color textSecondary = Color(0xFF4B5C58);
  static const Color textMuted = Color(0xFF556662);

  static const Color borderSubtle = Color(0xFFD4DFDA);
  static const Color borderStrong = Color(0xFF7A8C87);

  static const Color statusSuccessFg = Color(0xFF116B49);
  static const Color statusSuccessBg = Color(0xFFE6F4EE);
  static const Color statusSuccessBorder = Color(0xFF1A7F58);

  static const Color statusWarningFg = Color(0xFF8A560B);
  static const Color statusWarningBg = Color(0xFFFDF3E1);
  static const Color statusWarningBorder = Color(0xFFA66A12);

  static const Color statusDangerFg = Color(0xFFB33630);
  static const Color statusDangerBg = Color(0xFFFCEBEA);
  static const Color statusDangerBorder = Color(0xFFC2413B);

  static const Color statusInfoFg = Color(0xFF1F5693);
  static const Color statusInfoBg = Color(0xFFE8F1FA);
  static const Color statusInfoBorder = Color(0xFF2563A6);

  static const Color statusNeutralFg = Color(0xFF475753);
  static const Color statusNeutralBg = Color(0xFFE9EFEC);
  static const Color statusNeutralBorder = Color(0xFF72847F);

  static const Color chartMeasured = Color(0xFF0F766E);
  static const Color chartEstimated = Color(0xFF3B6E8C);
  static const Color chartTarget = Color(0xFF123B3A);
  static const Color chartAnomaly = Color(0xFFB33630);
  static const Color chartGrid = Color(0xFFDDE6E1);

  static const Color uwShallow = Color(0xFF22A3D4);
  static const Color uwMidwater = Color(0xFF1A85BC);
  static const Color uwSeabed = Color(0xFF13699E);
  static const Color uwInkPrimary = Color(0xFF062433);
  static const Color uwInkSecondary = Color(0xFF0F384A);
  static const Color uwCtaPrimary = Color(0xFF0C4B5C);

  static const Color glassUwHero = Color(0x94F2FBFF); // rgba(242,251,255,0.58)
  static const Color glassUwNav = Color(0x9EF2FBFF); // rgba(242,251,255,0.62)
  static const Color glassUwFallback = Color(0xFFF2FBFF);
  static const Color glassUwBorder = Color(0xC7FFFFFF);

  static const double radiusSm = 6;
  static const double radiusMd = 10;
  static const double radiusLg = 14;
  static const double radiusXl = 20;
}

bool isCupertinoPlatform(BuildContext context) {
  final TargetPlatform platform = Theme.of(context).platform;
  return platform == TargetPlatform.iOS || platform == TargetPlatform.macOS;
}

ThemeData buildZenQuaLightTheme({
  TargetPlatform? platform,
  bool unifiedUnderwater = false,
  bool powerSaver = false,
}) {
  final bool translucentChrome = unifiedUnderwater && !powerSaver;
  final ColorScheme scheme = ColorScheme.fromSeed(
    seedColor: ZenQuaTokens.brandPrimary,
    primary: ZenQuaTokens.brandPrimary,
    onPrimary: Colors.white,
    secondary: ZenQuaTokens.brandDeep,
    onSecondary: Colors.white,
    surface: ZenQuaTokens.surfaceElevated,
    onSurface: ZenQuaTokens.textPrimary,
    surfaceContainerLowest: ZenQuaTokens.surfaceElevated,
    surfaceContainerLow: ZenQuaTokens.surfaceCanvas,
    surfaceContainer: ZenQuaTokens.surfaceSubtle,
    outline: ZenQuaTokens.borderStrong,
    outlineVariant: ZenQuaTokens.borderSubtle,
    error: ZenQuaTokens.statusDangerFg,
    onError: Colors.white,
    brightness: Brightness.light,
  );

  return ThemeData(
    useMaterial3: true,
    platform: platform,
    colorScheme: scheme,
    scaffoldBackgroundColor: unifiedUnderwater ? Colors.transparent : ZenQuaTokens.surfaceCanvas,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    cupertinoOverrideTheme: CupertinoThemeData(
      brightness: Brightness.light,
      primaryColor: ZenQuaTokens.brandPrimary,
      scaffoldBackgroundColor: unifiedUnderwater ? Colors.transparent : ZenQuaTokens.surfaceCanvas,
      barBackgroundColor: translucentChrome ? const Color(0xE0FFFFFF) : ZenQuaTokens.surfaceElevated,
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: translucentChrome ? const Color(0xECFFFFFF) : ZenQuaTokens.surfaceElevated,
      foregroundColor: ZenQuaTokens.brandDeep,
      elevation: 0,
      scrolledUnderElevation: translucentChrome ? 0 : 1,
      surfaceTintColor: Colors.transparent,
      shape: const Border(bottom: BorderSide(color: ZenQuaTokens.borderSubtle, width: 0.7)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: translucentChrome ? const Color(0xECFFFFFF) : ZenQuaTokens.surfaceElevated,
      indicatorColor: ZenQuaTokens.brandPrimarySoft,
      labelTextStyle: WidgetStateProperty.resolveWith<TextStyle>(
        (Set<WidgetState> states) => TextStyle(
          fontSize: 12,
          fontWeight: states.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
          color: states.contains(WidgetState.selected)
              ? ZenQuaTokens.brandDeep
              : ZenQuaTokens.textSecondary,
        ),
      ),
      iconTheme: WidgetStateProperty.resolveWith<IconThemeData>(
        (Set<WidgetState> states) => IconThemeData(
          color: states.contains(WidgetState.selected)
              ? ZenQuaTokens.brandPrimary
              : ZenQuaTokens.textSecondary,
        ),
      ),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: ZenQuaTokens.surfaceElevated,
      selectedColor: ZenQuaTokens.brandPrimarySoft,
      secondarySelectedColor: ZenQuaTokens.brandPrimarySoft,
      side: const BorderSide(color: ZenQuaTokens.borderStrong),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
      ),
      labelStyle: const TextStyle(
        color: ZenQuaTokens.textPrimary,
        fontWeight: FontWeight.w600,
        fontSize: 13.5,
      ),
      secondaryLabelStyle: const TextStyle(
        color: ZenQuaTokens.brandDeep,
        fontWeight: FontWeight.w700,
        fontSize: 13.5,
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        backgroundColor: WidgetStateProperty.resolveWith<Color>(
          (Set<WidgetState> states) => states.contains(WidgetState.selected)
              ? ZenQuaTokens.brandPrimarySoft
              : ZenQuaTokens.surfaceElevated,
        ),
        foregroundColor: WidgetStateProperty.resolveWith<Color>(
          (Set<WidgetState> states) => states.contains(WidgetState.selected)
              ? ZenQuaTokens.brandDeep
              : ZenQuaTokens.textPrimary,
        ),
        side: WidgetStateProperty.all(const BorderSide(color: ZenQuaTokens.borderStrong)),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 48),
        backgroundColor: ZenQuaTokens.brandPrimary,
        foregroundColor: Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
        ),
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 48),
        backgroundColor: ZenQuaTokens.surfaceElevated,
        foregroundColor: ZenQuaTokens.brandDeep,
        side: const BorderSide(color: ZenQuaTokens.borderStrong),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
        ),
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: ZenQuaTokens.surfaceElevated,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
        borderSide: const BorderSide(color: ZenQuaTokens.borderStrong),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
        borderSide: const BorderSide(color: ZenQuaTokens.borderStrong),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
        borderSide: const BorderSide(color: ZenQuaTokens.brandPrimary, width: 2),
      ),
    ),
    cardTheme: CardThemeData(
      color: ZenQuaTokens.surfaceElevated,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusLg),
        side: const BorderSide(color: ZenQuaTokens.borderSubtle),
      ),
    ),
    dividerTheme: const DividerThemeData(
      color: ZenQuaTokens.borderSubtle,
      thickness: 1,
      space: 1,
    ),
  );
}

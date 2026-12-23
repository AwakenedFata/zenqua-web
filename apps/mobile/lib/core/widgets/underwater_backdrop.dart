import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';

/// Native Flutter FragmentProgram underwater backdrop (DEC-024 Mobile 1A + 2A):
/// Mounted once at app root across all screens so route changes never reload shaders:
/// - Lazily loads FragmentProgram ONLY when Hemat Baterai and Reduce Motion are off
/// - Reuses ONE FragmentShader instance across frames (zero per-frame native shader allocations)
/// - Drives CustomPainter via ValueNotifier repaint (zero 60/120Hz widget-tree setState rebuilds)
/// - Runs smooth native VSync frame-rate-independent delta time & pauses on background lifecycle
class UnderwaterBackdrop extends ConsumerStatefulWidget {
  const UnderwaterBackdrop({
    super.key,
    required this.child,
  });

  final Widget child;

  @override
  ConsumerState<UnderwaterBackdrop> createState() => _UnderwaterBackdropState();
}

class _UnderwaterBackdropState extends ConsumerState<UnderwaterBackdrop>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  ui.FragmentProgram? _program;
  ui.FragmentShader? _shader;
  bool _shaderLoadRequested = false;

  late final Ticker _ticker;
  final ValueNotifier<int> _frameNotifier = ValueNotifier<int>(0);
  double _timeSec = 0;
  int _lastTickUs = 0;
  Offset _rippleNorm = const Offset(0.5, 0.5);
  double _rippleStartSec = -10;
  double _rippleEnergy = 0;
  bool _appActive = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _ticker = createTicker(_onTick);
  }

  void _ensureShaderLoaded() {
    if (_shaderLoadRequested || _program != null) return;
    _shaderLoadRequested = true;
    unawaited(_loadShader());
  }

  Future<void> _loadShader() async {
    try {
      final ui.FragmentProgram prog =
          await ui.FragmentProgram.fromAsset('shaders/underwater.frag');
      if (!mounted) return;
      _program = prog;
      _shader = prog.fragmentShader();
      setState(() {});
      _syncTicker();
    } catch (_) {
      // Headless tests or devices without shader support fall back cleanly to static gradient.
    }
  }

  void _onTick(Duration elapsed) {
    final int us = elapsed.inMicroseconds;
    final int dtUs = _lastTickUs == 0 ? 16667 : (us - _lastTickUs);
    if (dtUs <= 0) return;
    _lastTickUs = us;
    final double dtSec = (dtUs / 1000000.0).clamp(0.001, 0.05);
    _timeSec = (_timeSec + dtSec) % 3600.0;
    _frameNotifier.value += 1;
  }

  bool get _shouldAnimate {
    if (!_appActive || _shader == null) return false;
    final bool powerSaver = ref.read(authControllerProvider).powerSaver;
    if (powerSaver) return false;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    return !reduceMotion;
  }

  void _syncTicker() {
    if (!mounted) return;
    final bool powerSaver = ref.read(authControllerProvider).powerSaver;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (_appActive && !powerSaver && !reduceMotion && _shader == null) {
      _ensureShaderLoaded();
    }
    if (_shouldAnimate) {
      if (!_ticker.isActive) {
        _lastTickUs = 0;
        _ticker.start();
      }
    } else if (_ticker.isActive) {
      _ticker.stop();
      _lastTickUs = 0;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _syncTicker();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _appActive = state == AppLifecycleState.resumed;
    _syncTicker();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _ticker.dispose();
    _frameNotifier.dispose();
    _shader?.dispose();
    _shader = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bool powerSaver = ref.watch(authControllerProvider.select((AuthState s) => s.powerSaver));
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final bool liveShader = !powerSaver && !reduceMotion && _shader != null;

    WidgetsBinding.instance.addPostFrameCallback((_) => _syncTicker());

    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: liveShader
          ? (PointerDownEvent event) {
              final RenderBox? box = context.findRenderObject() as RenderBox?;
              if (box == null || box.size.width <= 0 || box.size.height <= 0) return;
              final Offset local = box.globalToLocal(event.position);
              _rippleNorm = Offset(
                (local.dx / box.size.width).clamp(0.0, 1.0),
                (local.dy / box.size.height).clamp(0.0, 1.0),
              );
              _rippleStartSec = _timeSec;
              _rippleEnergy = 1.0;
              _frameNotifier.value += 1;
            }
          : null,
      child: Stack(
        fit: StackFit.expand,
        children: <Widget>[
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: <Color>[
                  ZenQuaTokens.uwShallow,
                  ZenQuaTokens.uwMidwater,
                  ZenQuaTokens.uwSeabed,
                ],
                stops: <double>[0.0, 0.56, 1.0],
              ),
            ),
          ),
          if (liveShader)
            RepaintBoundary(
              child: CustomPaint(
                painter: _UnderwaterShaderPainter(
                  repaint: _frameNotifier,
                  shader: _shader!,
                  readState: () => (
                    timeSec: _timeSec,
                    ripplePos: _rippleNorm,
                    rippleAge: (_timeSec - _rippleStartSec).clamp(0.0, 10.0),
                    rippleEnergy: (_timeSec - _rippleStartSec) < 4.0 ? _rippleEnergy : 0.0,
                  ),
                ),
              ),
            ),
          widget.child,
        ],
      ),
    );
  }
}

class _UnderwaterShaderPainter extends CustomPainter {
  _UnderwaterShaderPainter({
    required Listenable repaint,
    required this.shader,
    required this.readState,
  }) : super(repaint: repaint);

  final ui.FragmentShader shader;
  final ({double timeSec, Offset ripplePos, double rippleAge, double rippleEnergy}) Function()
      readState;
  final Paint _paint = Paint();

  @override
  void paint(Canvas canvas, Size size) {
    final ({double timeSec, Offset ripplePos, double rippleAge, double rippleEnergy}) st =
        readState();
    shader.setFloat(0, size.width);
    shader.setFloat(1, size.height);
    shader.setFloat(2, st.timeSec);
    shader.setFloat(3, st.ripplePos.dx);
    shader.setFloat(4, st.ripplePos.dy);
    shader.setFloat(5, st.rippleAge);
    shader.setFloat(6, st.rippleEnergy);
    _paint.shader = shader;
    canvas.drawRect(Offset.zero & size, _paint);
  }

  @override
  bool shouldRepaint(covariant _UnderwaterShaderPainter oldDelegate) {
    return oldDelegate.shader != shader;
  }
}

/// Frosted readable section-heading bar over animated underwater backdrop.
class OceanSectionHeader extends ConsumerWidget {
  const OceanSectionHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bool powerSaver = ref.watch(authControllerProvider.select((AuthState s) => s.powerSaver));
    final bool highContrast = MediaQuery.maybeHighContrastOf(context) ?? false;
    final bool solidFallback = powerSaver || highContrast;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: solidFallback
            ? ZenQuaTokens.surfaceElevated
            : const Color(0xECFFFFFF),
        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusLg),
        border: Border.all(
          color: solidFallback ? ZenQuaTokens.borderSubtle : ZenQuaTokens.glassUwBorder,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 15.5,
                    fontWeight: FontWeight.w800,
                    color: ZenQuaTokens.brandDeep,
                  ),
                ),
                if (subtitle != null) ...<Widget>[
                  const SizedBox(height: 2),
                  Text(
                    subtitle!,
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: ZenQuaTokens.textSecondary,
                    ),
                  ),
                ],
              ],
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}

/// Luminous Light Apple Liquid Glass container (DEC-024): strictly for floating navigation/hero chrome,
/// with instant solid `#F2FBFF` fallback under Hemat Baterai or high contrast.
class LuminousGlassPanel extends ConsumerWidget {
  const LuminousGlassPanel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(20),
    this.borderRadius = ZenQuaTokens.radiusXl,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double borderRadius;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bool powerSaver = ref.watch(authControllerProvider.select((AuthState s) => s.powerSaver));
    final bool highContrast = MediaQuery.maybeHighContrastOf(context) ?? false;
    final bool solidFallback = powerSaver || highContrast;

    final Widget panel = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: solidFallback ? ZenQuaTokens.glassUwFallback : ZenQuaTokens.glassUwHero,
        borderRadius: BorderRadius.circular(borderRadius),
        border: Border.all(color: ZenQuaTokens.glassUwBorder, width: 1.2),
      ),
      child: child,
    );

    if (solidFallback) return panel;

    return ClipRRect(
      borderRadius: BorderRadius.circular(borderRadius),
      child: BackdropFilter(
        filter: ui.ImageFilter.blur(sigmaX: 16, sigmaY: 16),
        child: panel,
      ),
    );
  }
}

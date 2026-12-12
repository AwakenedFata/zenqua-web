import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/auth/supabase_auth_client.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';
import 'package:zenqua_mobile/features/auth/presentation/auth_chrome.dart';

/// Screen 2: Sign In (`/auth/sign-in`).
class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final TextEditingController _emailCtrl = TextEditingController();
  final TextEditingController _passwordCtrl = TextEditingController();
  bool _obscure = true;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final String email = _emailCtrl.text.trim();
    final String password = _passwordCtrl.text;
    if (email.isEmpty || password.isEmpty) {
      setState(() => _error = 'Masukkan email dan kata sandi Anda.');
      return;
    }

    setState(() {
      _error = null;
      _submitting = true;
    });

    try {
      final AuthSession session =
          await ref.read(supabaseAuthClientProvider).signInWithPassword(email, password);
      final MeResponse? me = await ref.read(authControllerProvider.notifier).applySession(session);
      if (!mounted) return;
      if (me == null) {
        setState(
          () => _error =
              'Berhasil autentikasi, tetapi server ZenQua belum dapat dihubungi. Periksa koneksi Anda lalu coba lagi.',
        );
        return;
      }
      context.go(me.households.isNotEmpty ? '/dashboard' : '/onboarding');
    } on AuthClientException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Email atau kata sandi belum cocok. Cek kembali lalu coba lagi.');
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthChrome(
      title: 'Masuk ke ZenQua',
      subtitle: 'Lanjutkan pemantauan pemakaian air rumah tangga Anda.',
      child: AutofillGroup(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            if (_error != null) ...<Widget>[
              InfoBanner(tone: BadgeTone.danger, message: _error!),
              const SizedBox(height: 14),
            ],
            TextField(
              controller: _emailCtrl,
              keyboardType: TextInputType.emailAddress,
              autofillHints: const <String>[AutofillHints.email],
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(
                labelText: 'Alamat Email',
                hintText: 'nama@contoh.com',
              ),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: _passwordCtrl,
              obscureText: _obscure,
              autofillHints: const <String>[AutofillHints.password],
              textInputAction: TextInputAction.done,
              onSubmitted: (_) => _submit(),
              decoration: InputDecoration(
                labelText: 'Kata Sandi',
                suffixIcon: IconButton(
                  tooltip: _obscure ? 'Lihat kata sandi' : 'Sembunyikan kata sandi',
                  onPressed: () => setState(() => _obscure = !_obscure),
                  icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                ),
              ),
            ),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: () => context.push('/auth/reset-password'),
                child: const Text('Lupa kata sandi?'),
              ),
            ),
            const SizedBox(height: 6),
            FilledButton(
              onPressed: _submitting ? null : _submit,
              child: Text(_submitting ? 'Memeriksa akun...' : 'Masuk'),
            ),
            const SizedBox(height: 12),
            TextButton(
              onPressed: () => context.push('/auth/sign-up'),
              child: const Text('Belum punya akun? Daftar gratis'),
            ),
          ],
        ),
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/auth/supabase_auth_client.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';
import 'package:zenqua_mobile/features/auth/presentation/auth_chrome.dart';

/// Screen 3: Sign Up (`/auth/sign-up`).
class SignUpScreen extends ConsumerStatefulWidget {
  const SignUpScreen({super.key});

  @override
  ConsumerState<SignUpScreen> createState() => _SignUpScreenState();
}

class _SignUpScreenState extends ConsumerState<SignUpScreen> {
  final TextEditingController _nameCtrl = TextEditingController();
  final TextEditingController _emailCtrl = TextEditingController();
  final TextEditingController _passwordCtrl = TextEditingController();
  final TextEditingController _confirmCtrl = TextEditingController();
  bool _submitting = false;
  bool _confirmationRequired = false;
  String? _error;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final String name = _nameCtrl.text.trim();
    final String email = _emailCtrl.text.trim();
    final String password = _passwordCtrl.text;

    if (name.length < 2) {
      setState(() => _error = 'Masukkan nama tampilan minimal 2 huruf.');
      return;
    }
    if (!email.contains('@')) {
      setState(() => _error = 'Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 8) {
      setState(() => _error = 'Kata sandi minimal 8 karakter.');
      return;
    }
    if (password != _confirmCtrl.text) {
      setState(() => _error = 'Konfirmasi kata sandi tidak sama.');
      return;
    }

    setState(() {
      _error = null;
      _submitting = true;
    });

    try {
      final ({AuthSession? session, bool confirmationRequired}) result = await ref
          .read(supabaseAuthClientProvider)
          .signUpWithEmail(email: email, password: password, displayName: name);
      if (!mounted) return;
      if (result.session != null) {
        final MeResponse? me =
            await ref.read(authControllerProvider.notifier).applySession(result.session!);
        if (!mounted) return;
        context.go(me != null && me.households.isNotEmpty ? '/dashboard' : '/onboarding');
      } else {
        setState(() => _confirmationRequired = true);
      }
    } on AuthClientException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Pendaftaran belum bisa diproses saat ini.');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthChrome(
      title: 'Buat Akun ZenQua',
      subtitle: 'Mulai catat meteran air rumah Anda secara teratur dan transparan.',
      child: _confirmationRequired
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                const InfoBanner(
                  tone: BadgeTone.success,
                  title: 'Pendaftaran diterima',
                  message:
                      'Periksa kotak masuk email Anda untuk mengonfirmasi akun, lalu masuk kembali ke ZenQua.',
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => context.go('/auth/sign-in'),
                  child: const Text('Ke Halaman Masuk'),
                ),
              ],
            )
          : AutofillGroup(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  if (_error != null) ...<Widget>[
                    InfoBanner(tone: BadgeTone.danger, message: _error!),
                    const SizedBox(height: 14),
                  ],
                  TextField(
                    controller: _nameCtrl,
                    autofillHints: const <String>[AutofillHints.name],
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(
                      labelText: 'Nama Tampilan',
                      hintText: 'Contoh: Sari Wulandari',
                    ),
                  ),
                  const SizedBox(height: 14),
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
                    obscureText: true,
                    autofillHints: const <String>[AutofillHints.newPassword],
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(
                      labelText: 'Kata Sandi',
                      helperText: 'Minimal 8 karakter agar akun aman.',
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: _confirmCtrl,
                    obscureText: true,
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) => _submit(),
                    decoration: const InputDecoration(labelText: 'Ulangi Kata Sandi'),
                  ),
                  const SizedBox(height: 18),
                  FilledButton(
                    onPressed: _submitting ? null : _submit,
                    child: Text(_submitting ? 'Membuat akun...' : 'Daftar Akun'),
                  ),
                  const SizedBox(height: 10),
                  TextButton(
                    onPressed: () => context.go('/auth/sign-in'),
                    child: const Text('Sudah punya akun? Masuk di sini'),
                  ),
                ],
              ),
            ),
    );
  }
}

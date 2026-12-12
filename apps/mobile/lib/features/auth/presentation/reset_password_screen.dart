import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/auth/supabase_auth_client.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';
import 'package:zenqua_mobile/features/auth/presentation/auth_chrome.dart';

/// Screen 4: Password Reset (`/auth/reset-password`).
class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({super.key});

  @override
  ConsumerState<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  final TextEditingController _emailCtrl = TextEditingController();
  bool _submitting = false;
  bool _sent = false;
  String? _error;

  @override
  void dispose() {
    _emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final String email = _emailCtrl.text.trim();
    if (!email.contains('@')) {
      setState(() => _error = 'Masukkan alamat email yang valid.');
      return;
    }
    setState(() {
      _error = null;
      _submitting = true;
    });
    try {
      await ref.read(supabaseAuthClientProvider).requestPasswordRecovery(email);
      if (mounted) setState(() => _sent = true);
    } on AuthClientException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Permintaan pemulihan belum bisa diproses saat ini.');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthChrome(
      title: 'Atur Ulang Kata Sandi',
      subtitle: 'Masukkan alamat email akun Anda untuk menerima tautan pemulihan.',
      child: _sent
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                const InfoBanner(
                  tone: BadgeTone.success,
                  message:
                      'Jika email tersebut terdaftar di ZenQua, tautan atur ulang kata sandi telah dikirim. Periksa kotak masuk atau folder spam Anda.',
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => context.go('/auth/sign-in'),
                  child: const Text('Kembali ke Halaman Masuk'),
                ),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                if (_error != null) ...<Widget>[
                  InfoBanner(tone: BadgeTone.danger, message: _error!),
                  const SizedBox(height: 14),
                ],
                TextField(
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(
                    labelText: 'Alamat Email',
                    hintText: 'nama@contoh.com',
                  ),
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: _submitting ? null : _submit,
                  child: Text(_submitting ? 'Mengirim tautan...' : 'Kirim Tautan Pemulihan'),
                ),
                const SizedBox(height: 10),
                TextButton(
                  onPressed: () => context.go('/auth/sign-in'),
                  child: const Text('Kembali ke halaman masuk'),
                ),
              ],
            ),
    );
  }
}

/// Screen 4b: Password Recovery Deep-Link Target (`/auth/update-password?token=...`).
class UpdatePasswordScreen extends ConsumerStatefulWidget {
  const UpdatePasswordScreen({super.key, this.recoveryToken = ''});

  final String recoveryToken;

  @override
  ConsumerState<UpdatePasswordScreen> createState() => _UpdatePasswordScreenState();
}

class _UpdatePasswordScreenState extends ConsumerState<UpdatePasswordScreen> {
  final TextEditingController _passwordCtrl = TextEditingController();
  final TextEditingController _confirmCtrl = TextEditingController();
  bool _submitting = false;
  bool _done = false;
  String? _error;

  @override
  void dispose() {
    _passwordCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (widget.recoveryToken.isEmpty) {
      setState(
        () => _error = 'Tautan pemulihan tidak ditemukan atau sudah kedaluwarsa. Minta tautan baru.',
      );
      return;
    }
    if (_passwordCtrl.text.length < 8) {
      setState(() => _error = 'Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (_passwordCtrl.text != _confirmCtrl.text) {
      setState(() => _error = 'Konfirmasi kata sandi tidak sama.');
      return;
    }
    setState(() {
      _error = null;
      _submitting = true;
    });
    try {
      await ref
          .read(supabaseAuthClientProvider)
          .updatePasswordWithToken(widget.recoveryToken, _passwordCtrl.text);
      if (mounted) setState(() => _done = true);
    } on AuthClientException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthChrome(
      title: 'Buat Kata Sandi Baru',
      subtitle: 'Masukkan kata sandi baru untuk mengamankan akun ZenQua Anda.',
      child: _done
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                const InfoBanner(
                  tone: BadgeTone.success,
                  message: 'Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru.',
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => context.go('/auth/sign-in'),
                  child: const Text('Masuk Sekarang'),
                ),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                if (_error != null) ...<Widget>[
                  InfoBanner(tone: BadgeTone.danger, message: _error!),
                  const SizedBox(height: 14),
                ],
                TextField(
                  controller: _passwordCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Kata Sandi Baru (min. 8 karakter)'),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _confirmCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Ulangi Kata Sandi Baru'),
                ),
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: _submitting ? null : _submit,
                  child: Text(_submitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'),
                ),
              ],
            ),
    );
  }
}

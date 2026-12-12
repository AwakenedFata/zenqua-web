import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/adaptive_controls.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

const List<String> _kStarterTopics = <String>[
  'Kenapa pemakaian air minggu ini lebih tinggi dari biasanya?',
  'Bagaimana cara menurunkan pemakaian air rumah tangga secara bertahap?',
  'Apa perbedaan Catatan Langsung dan Perkiraan Harian di grafik?',
  'Langkah cek awal jika ada peringatan pemakaian tidak biasa.',
];

/// Screen 15: Interactive Tirta AI Chat (`/assistant` — Tab 4 `Tirta AI`, Phase 6B).
/// Server-side Groq gateway with strict PII stripping, daily household quota, and deterministic fallback.
class AssistantScreen extends ConsumerStatefulWidget {
  const AssistantScreen({super.key});

  @override
  ConsumerState<AssistantScreen> createState() => _AssistantScreenState();
}

class _AssistantScreenState extends ConsumerState<AssistantScreen> {
  final TextEditingController _inputCtrl = TextEditingController();
  final ScrollController _scrollCtrl = ScrollController();

  List<ChatSessionItem> _sessions = const <ChatSessionItem>[];
  String? _activeSessionId;
  List<ChatMessageItem> _messages = const <ChatMessageItem>[];
  AiQuotaStatus? _quota;

  bool _loading = true;
  bool _sending = false;
  String? _error;
  String? _fallbackBanner;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_loadInitial()));
  }

  @override
  void dispose() {
    _inputCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadInitial() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      final (List<ChatSessionItem> sessions, AiQuotaStatus quota) = await (
        api.listChatSessions(hh.householdId),
        api.getAiQuotaStatus(householdId: hh.householdId),
      ).wait;
      final String? firstId = sessions.isNotEmpty ? sessions.first.id : null;
      List<ChatMessageItem> msgs = const <ChatMessageItem>[];
      if (firstId != null) {
        final ({ChatSessionItem session, List<ChatMessageItem> messages}) res =
            await api.getChatMessages(hh.householdId, firstId);
        msgs = res.messages;
      }
      if (!mounted) return;
      setState(() {
        _sessions = sessions;
        _activeSessionId = firstId;
        _messages = msgs;
        _quota = quota;
        _loading = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = mapApiErrorToIndonesian(e);
          _loading = false;
        });
      }
    }
  }

  Future<void> _selectSession(String sessionId) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _activeSessionId = sessionId;
      _loading = true;
      _error = null;
    });
    try {
      final ({ChatSessionItem session, List<ChatMessageItem> messages}) res =
          await ref.read(apiServiceProvider).getChatMessages(hh.householdId, sessionId);
      if (!mounted) return;
      setState(() {
        _messages = res.messages;
        _loading = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = mapApiErrorToIndonesian(e);
          _loading = false;
        });
      }
    }
  }

  Future<void> _newSession() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    try {
      final ChatSessionItem created =
          await ref.read(apiServiceProvider).createChatSession(hh.householdId);
      if (!mounted) return;
      setState(() {
        _sessions = <ChatSessionItem>[created, ..._sessions];
        _activeSessionId = created.id;
        _messages = const <ChatMessageItem>[];
        _fallbackBanner = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    }
  }

  Future<void> _deleteSession(ChatSessionItem session) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    final bool ok = await showAdaptiveConfirmDialog(
      context,
      title: 'Hapus Percakapan?',
      message: 'Riwayat obrolan "${session.title}" akan dihapus secara permanen.',
      confirmLabel: 'Hapus',
      isDestructive: true,
    );
    if (!ok) return;
    try {
      await ref.read(apiServiceProvider).deleteChatSession(hh.householdId, session.id);
      if (!mounted) return;
      final List<ChatSessionItem> remaining =
          _sessions.where((ChatSessionItem s) => s.id != session.id).toList();
      setState(() => _sessions = remaining);
      if (_activeSessionId == session.id) {
        if (remaining.isNotEmpty) {
          await _selectSession(remaining.first.id);
        } else {
          setState(() {
            _activeSessionId = null;
            _messages = const <ChatMessageItem>[];
          });
        }
      }
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    }
  }

  Future<void> _sendPrompt(String raw) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    final String trimmed = raw.trim();
    final int maxChars = _quota?.maxUserMessageChars ?? 600;
    if (trimmed.isEmpty || trimmed.length > maxChars) return;

    setState(() {
      _sending = true;
      _error = null;
      _fallbackBanner = null;
    });

    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      String? sid = _activeSessionId;
      if (sid == null) {
        final ChatSessionItem created = await api.createChatSession(hh.householdId);
        sid = created.id;
        _sessions = <ChatSessionItem>[created, ..._sessions];
        _activeSessionId = sid;
      }

      final SendChatMessageResponse res = await api.sendChatMessage(hh.householdId, sid, trimmed);
      if (!mounted) return;
      _inputCtrl.clear();
      setState(() {
        _messages = <ChatMessageItem>[..._messages, res.userMessage, res.assistantMessage];
        if (res.quota != null) _quota = res.quota;
        _sessions = <ChatSessionItem>[
          res.session,
          ..._sessions.where((ChatSessionItem s) => s.id != res.session.id),
        ];
        if (res.fallbackUsed) {
          _fallbackBanner = res.retryAfterSeconds != null
              ? '${CopyCatalog.t('ai.busyBanner')} Coba lagi dalam sekitar ${res.retryAfterSeconds} detik.'
              : CopyCatalog.t('ai.busyBanner');
        }
      });
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _openSessionsSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (BuildContext ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: <Widget>[
                  const Text(
                    'Riwayat Obrolan',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                  TextButton.icon(
                    onPressed: () {
                      Navigator.of(ctx).pop();
                      unawaited(_newSession());
                    },
                    icon: const Icon(Icons.add),
                    label: const Text('Obrolan Baru'),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              if (_sessions.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('Belum ada riwayat percakapan.'),
                )
              else
                Flexible(
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: _sessions.length,
                    separatorBuilder: (BuildContext _, int _) => const Divider(height: 1),
                    itemBuilder: (BuildContext _, int idx) {
                      final ChatSessionItem s = _sessions[idx];
                      final bool active = s.id == _activeSessionId;
                      return ListTile(
                        title: Text(
                          s.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontWeight: active ? FontWeight.w800 : FontWeight.w600,
                          ),
                        ),
                        subtitle: Text(formatShortDateTime(s.updatedAt)),
                        trailing: IconButton(
                          tooltip: 'Hapus obrolan',
                          icon: const Icon(
                            Icons.delete_outline,
                            color: ZenQuaTokens.statusDangerFg,
                          ),
                          onPressed: () {
                            Navigator.of(ctx).pop();
                            unawaited(_deleteSession(s));
                          },
                        ),
                        onTap: () {
                          Navigator.of(ctx).pop();
                          unawaited(_selectSession(s.id));
                        },
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<String?>(
      authControllerProvider.select((AuthState s) => s.activeHousehold?.householdId),
      (String? prev, String? next) {
        if (next != null && next != prev) {
          unawaited(_loadInitial());
        }
      },
    );

    final int maxChars = _quota?.maxUserMessageChars ?? 600;
    final bool aiActive = _quota?.activeMode == 'GROQ_ACTIVE';

    return Scaffold(
      appBar: AppBar(
        title: Text(
          CopyCatalog.t('ai.chatTitle'),
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        actions: <Widget>[
          IconButton(
            tooltip: 'Riwayat Obrolan',
            icon: const Icon(Icons.history),
            onPressed: _openSessionsSheet,
          ),
          IconButton(
            tooltip: 'Percakapan Baru',
            icon: const Icon(Icons.add_comment_outlined),
            onPressed: _newSession,
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: <Widget>[
            Expanded(
              child: _loading
                  ? const LoadingStateView(label: 'Menyiapkan Tirta AI...')
                  : ListView(
                      controller: _scrollCtrl,
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
                      children: <Widget>[
                        Wrap(
                          spacing: 8,
                          runSpacing: 6,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: <Widget>[
                            StatusBadge(
                              tone: aiActive ? BadgeTone.success : BadgeTone.info,
                              label: aiActive
                                  ? '${CopyCatalog.t('brand.assistantName')} Aktif'
                                  : CopyCatalog.t('ai.fallbackTag'),
                              showIcon: false,
                            ),
                            if (_quota != null && _quota!.hasHouseholdQuota)
                              StatusBadge(
                                tone: BadgeTone.neutral,
                                label:
                                    'Kuota AI hari ini: ${_quota!.householdDailyRemaining}/${_quota!.householdDailyLimit}',
                                showIcon: false,
                              ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        InfoBanner(
                          tone: BadgeTone.success,
                          message: CopyCatalog.t('ai.privacyNotice'),
                        ),
                        if (_fallbackBanner != null) ...<Widget>[
                          const SizedBox(height: 10),
                          InfoBanner(tone: BadgeTone.warning, message: _fallbackBanner!),
                        ],
                        if (_error != null) ...<Widget>[
                          const SizedBox(height: 10),
                          ErrorStateBanner(message: _error!, onRetry: _loadInitial),
                        ],
                        const SizedBox(height: 14),
                        if (_messages.isEmpty) ...<Widget>[
                          const Text(
                            'Contoh Pertanyaan Cepat',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              color: ZenQuaTokens.brandDeep,
                            ),
                          ),
                          const SizedBox(height: 8),
                          for (final String topic in _kStarterTopics)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: OutlinedButton(
                                style: OutlinedButton.styleFrom(
                                  alignment: Alignment.centerLeft,
                                  padding: const EdgeInsets.all(14),
                                ),
                                onPressed: _sending ? null : () => _sendPrompt(topic),
                                child: Text(topic, textAlign: TextAlign.left),
                              ),
                            ),
                        ] else ...<Widget>[
                          for (int idx = 0; idx < _messages.length; idx++)
                            Builder(
                              builder: (BuildContext _) {
                                final ChatMessageItem m = _messages[idx];
                                final bool isUser = m.role == 'USER';
                                final bool isLatestAssistant =
                                    !isUser && idx == _messages.length - 1;
                                return Semantics(
                                  container: true,
                                  liveRegion: isLatestAssistant,
                                  label: isUser ? 'Anda: ${m.content}' : null,
                                  excludeSemantics: isUser,
                                  child: Align(
                                    alignment:
                                        isUser ? Alignment.centerRight : Alignment.centerLeft,
                                    child: Container(
                                      constraints: const BoxConstraints(maxWidth: 460),
                                      margin: const EdgeInsets.only(bottom: 10),
                                      padding: const EdgeInsets.all(13),
                                      decoration: BoxDecoration(
                                        color: isUser
                                            ? ZenQuaTokens.brandPrimary
                                            : ZenQuaTokens.surfaceElevated,
                                        borderRadius: BorderRadius.circular(14),
                                        border: isUser
                                            ? null
                                            : Border.all(color: ZenQuaTokens.borderSubtle),
                                      ),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: <Widget>[
                                          if (!isUser) ...<Widget>[
                                            Wrap(
                                              spacing: 6,
                                              runSpacing: 4,
                                              crossAxisAlignment: WrapCrossAlignment.center,
                                              children: <Widget>[
                                                Text(
                                                  CopyCatalog.t('brand.assistantName'),
                                                  style: const TextStyle(
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w800,
                                                    color: ZenQuaTokens.brandDeep,
                                                  ),
                                                ),
                                                if (m.fallbackUsed)
                                                  StatusBadge(
                                                    tone: BadgeTone.neutral,
                                                    label: CopyCatalog.t('ai.fallbackTag'),
                                                    showIcon: false,
                                                  ),
                                              ],
                                            ),
                                            const SizedBox(height: 6),
                                          ],
                                          Text(
                                            m.content,
                                            style: TextStyle(
                                              fontSize: 14,
                                              height: 1.5,
                                              color: isUser
                                                  ? Colors.white
                                                  : ZenQuaTokens.textPrimary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
                        ],
                      ],
                    ),
            ),

            // IME-Safe Message Composer
            Container(
              padding: EdgeInsets.fromLTRB(
                12,
                10,
                12,
                10 + MediaQuery.viewInsetsOf(context).bottom,
              ),
              decoration: const BoxDecoration(
                color: ZenQuaTokens.surfaceElevated,
                border: Border(top: BorderSide(color: ZenQuaTokens.borderSubtle)),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: <Widget>[
                  Expanded(
                    child: TextField(
                      controller: _inputCtrl,
                      maxLength: maxChars,
                      minLines: 1,
                      maxLines: 3,
                      enabled: !_sending,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (String value) => _sendPrompt(value),
                      decoration: InputDecoration(
                        labelText: 'Pertanyaan untuk ${CopyCatalog.t('brand.assistantName')}',
                        hintText: 'Tanya ${CopyCatalog.t('brand.assistantName')} soal pemakaian air...',
                        counterText: '',
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: _sending ? null : () => _sendPrompt(_inputCtrl.text),
                    child: _sending
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                              semanticsLabel: 'Menyusun jawaban',
                            ),
                          )
                        : const Text('Kirim'),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';

class ReasonsScreen extends StatefulWidget {
  const ReasonsScreen({super.key});
  @override
  State<ReasonsScreen> createState() => _ReasonsScreenState();
}

class _ReasonsScreenState extends State<ReasonsScreen> {
  int filter = 0; // 0 not given, 1 given, 2 all
  final asked = <String>{};

  @override
  Widget build(BuildContext context) {
    final api = context.api;
    return Scaffold(
      appBar: const RHeader(title: 'Lateness and absence', subtitle: 'Reasons from your students'),
      body: Loader<Json>(
        load: () async => await api.get('/pastor/reasons') as Json,
        builder: (context, d, reload) {
          final items = ((d['items'] as List?) ?? []).cast<Json>();
          final missing = items.where((i) => i['reason'] == null).toList();
          final given = items.where((i) => i['reason'] != null).toList();
          final shown = [missing, given, items][filter];
          return Body(children: [
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(children: [
                for (final (i, label) in [(0, 'Not given yet · ${missing.length}'), (1, 'Given · ${given.length}'), (2, 'All')])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(label: Text(label), selected: filter == i, onSelected: (_) => setState(() => filter = i)),
                  ),
              ]),
            ),
            if (missing.isNotEmpty && filter != 1)
              FilledButton.icon(
                onPressed: () async {
                  final ok = await attempt(context, () async {
                    final r = await api.post('/pastor/reasons/request', {'all': true});
                    if (context.mounted) toast(context, 'Asked ${r['sent'] ?? missing.length} for their reasons.');
                  });
                  if (ok) await reload();
                },
                icon: const Icon(Icons.notifications_active_outlined, size: 18),
                label: Text('Ask everyone for missing reasons (${missing.length})'),
              ),
            if (shown.isEmpty) RCard(child: Text(filter == 0 ? 'Every reason is in. Well done!' : 'Nothing here yet.', style: inter(15, color: R.muted))),
            for (final it in shown) _Case(it: it, asked: asked.contains('${it['type']}${it['id']}'), onAsk: () async {
              final ok = await attempt(context, () => api.post('/pastor/reasons/request', {'type': it['type'], 'id': it['id']}), done: 'Asked ${it['student']?['name']}.');
              if (ok) setState(() => asked.add('${it['type']}${it['id']}'));
            }),
          ]);
        },
      ),
    );
  }
}

class _Case extends StatelessWidget {
  const _Case({required this.it, required this.asked, required this.onAsk});
  final Json it;
  final bool asked;
  final VoidCallback onAsk;

  @override
  Widget build(BuildContext context) {
    final st = it['student'] as Json? ?? {};
    final has = it['reason'] != null;
    final wasAsked = asked || it['requested_at'] != null;
    final label = '${it['status'] == 'late' ? 'Late' : it['status'] == 'absent' ? 'Absent' : '${it['status']}'} · ${it['label']}';
    return RCard(
      color: has ? const Color(0xFFF6FDF8) : Colors.white,
      border: has ? const Color(0xFFC9ECD5) : R.line,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('${st['name'] ?? ''}', style: inter(16, weight: 700)),
        Text(label, style: inter(13, color: R.amber, weight: 600)),
        const SizedBox(height: 8),
        if (has)
          Text('“${it['reason']}”', style: inter(14, style: FontStyle.italic))
        else ...[
          Text(wasAsked ? 'Asked · no reason yet' : 'No reason yet', style: inter(13, color: R.muted)),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(
              child: FilledButton(
                onPressed: wasAsked ? null : onAsk,
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(44),
                  backgroundColor: R.ground,
                  foregroundColor: R.purple,
                  disabledBackgroundColor: R.greenBg,
                  disabledForegroundColor: R.green,
                ),
                child: Text(wasAsked ? 'Asked ✓' : 'Ask for reason'),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: FilledButton(
                onPressed: st['phone'] == null
                    ? null
                    : () => whatsapp(st['phone'], 'Hello ${'${st['name']}'.split(' ').first}, please give your reason for: ${it['label']}. You can send it in the Ruach School app.'),
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(44), backgroundColor: R.greenFill),
                child: const Text('WhatsApp'),
              ),
            ),
          ]),
        ],
      ]),
    );
  }
}

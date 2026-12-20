import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';
import '../student/attendance.dart' show statusColors, statusLabels;
import '../student/engagement.dart';

class StudentDetail extends StatelessWidget {
  const StudentDetail({super.key, required this.id});
  final int id;

  @override
  Widget build(BuildContext context) {
    final api = context.api;
    return Scaffold(
      appBar: const RHeader(title: 'Student', back: true),
      body: Loader<List<dynamic>>(
        load: () => Future.wait([
          api.get('/pastor/students/$id'),
          api.get('/pastor/students/$id/engagement'),
          api.get('/pastor/students/$id/insights').catchError((_) => null),
        ]),
        builder: (context, d, reload) {
          final Json s = d[0], e = d[1];
          final insights = d[2] is Map ? ((d[2]['items'] as List?) ?? (d[2]['data'] as List?) ?? []) : (d[2] is List ? d[2] as List : []);
          final marks = ((s['marks'] as List?) ?? []).cast<Json>();
          final noReason = marks.where((m) => (m['status'] == 'late' || m['status'] == 'absent') && m['reason'] == null).toList();
          return Body(children: [
            Row(children: [
              Initials('${s['name']}', size: 56, dark: true),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${s['name']}', style: oswald(24, weight: 700)),
                  Text(
                    [s['matric_no'], s['group']?['name'], s['attendance_mode']].whereType<String>().join(' · '),
                    style: inter(13, color: R.muted),
                  ),
                  if (s['occupation'] != null) Text('${s['occupation']}', style: inter(13, color: R.muted)),
                ]),
              ),
            ]),
            ContactButtons(phone: s['whatsapp'] ?? s['phone'], message: 'Hello ${'${s['name']}'.split(' ').first}, '),
            EngagementCard(e: e),
            if (marks.isNotEmpty)
              RCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Label('Saturdays'),
                  for (final m in marks)
                    Padding(
                      padding: const EdgeInsets.only(top: 10),
                      child: Row(children: [
                        Container(width: 10, height: 10, decoration: BoxDecoration(color: statusColors[m['status']] ?? R.muted, shape: BoxShape.circle)),
                        const SizedBox(width: 10),
                        Expanded(child: Text(shortDate(m['date']), style: inter(14, weight: 600))),
                        Flexible(
                          child: Text(
                            [statusLabels[m['status']] ?? '${m['status']}', if (m['arrived_at'] != null) '${m['arrived_at']}'].join(' · '),
                            style: inter(13, color: R.muted),
                            textAlign: TextAlign.right,
                          ),
                        ),
                      ]),
                    ),
                  if (noReason.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    OutlinedButton(
                      onPressed: () async {
                        await attempt(context, () async {
                          for (final m in noReason) {
                            await api.post('/pastor/reasons/request', {'type': 'class', 'id': m['id']});
                          }
                        }, done: 'Asked for ${noReason.length} ${noReason.length == 1 ? 'reason' : 'reasons'}.');
                        await reload();
                      },
                      child: Text('Ask for ${noReason.length} missing ${noReason.length == 1 ? 'reason' : 'reasons'}'),
                    ),
                  ],
                ]),
              ),
            if (insights.isNotEmpty)
              RCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Label('Latest daily insight'),
                  const SizedBox(height: 8),
                  Text('“${insights.first['body']}”', style: inter(14, height: 1.55)),
                  const SizedBox(height: 6),
                  Text('${shortDate(insights.first['date'])} · ${insights.length} shown', style: inter(12, color: R.muted)),
                ]),
              ),
            if (s['withdrawn_at'] == null)
              OutlinedButton(
                onPressed: () => _withdraw(context, s, reload),
                style: OutlinedButton.styleFrom(foregroundColor: R.red, side: const BorderSide(color: Color(0xFFF3C3C3), width: 1.5)),
                child: const Text('Withdraw student'),
              )
            else
              RCard(child: Text('Withdrawn: ${s['withdrawn_reason'] ?? ''}', style: inter(14, color: R.red, weight: 600))),
          ]);
        },
      ),
    );
  }

  Future<void> _withdraw(BuildContext context, Json s, Future<void> Function() reload) async {
    final reason = TextEditingController();
    final yes = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text('Withdraw ${s['name']}?'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('They leave your group and stop counting in your numbers. The office can restore them.'),
          const SizedBox(height: 12),
          TextField(controller: reason, decoration: const InputDecoration(labelText: 'Reason')),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(c, true), style: TextButton.styleFrom(foregroundColor: R.red), child: const Text('Withdraw')),
        ],
      ),
    );
    if (yes != true || !context.mounted) return;
    final ok = await attempt(context, () => context.api.post('/pastor/students/${s['id']}/withdraw', {'reason': reason.text.trim()}), done: '${s['name']} was withdrawn.');
    if (ok) await reload();
  }
}

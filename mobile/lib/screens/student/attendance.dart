import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';

const statusLabels = {'present': 'On time', 'late': 'Late', 'absent': 'Absent', 'excused': 'Excused'};
const statusColors = {'present': R.greenFill, 'late': R.amberFill, 'absent': R.redFill, 'excused': Color(0xFF9CA3AF)};

class AttendanceScreen extends StatelessWidget {
  const AttendanceScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final api = context.api;
    return Scaffold(
      appBar: const RHeader(title: 'My attendance', subtitle: 'Every Saturday · arrive by 06:30'),
      body: Loader<List<dynamic>>(
        load: () => Future.wait([api.get('/me/attendance'), api.get('/me/reasons')]),
        builder: (context, d, reload) {
          final Json att = d[0], rs = d[1];
          final st = (att['stats'] as Json?) ?? {};
          final marks = (att['marks'] as List?) ?? [];
          final missing = (rs['missing'] as List?) ?? [];
          final given = (rs['given'] as List?) ?? [];
          return Body(children: [
            Text('Arriving after ${att['late_after'] ?? '07:10'} is recorded as late. Late still counts as attended.', style: inter(13, color: R.muted)),
            Row(children: [
              _Stat('Attended', '${st['attendance_rate'] ?? 0}%', R.purple),
              _Stat('On time', '${st['present'] ?? 0}', R.green),
              _Stat('Late', '${st['late'] ?? 0}', R.amber),
              _Stat('Absent', '${st['absent'] ?? 0}', R.ink),
            ]),
            if (missing.isNotEmpty) ...[
              Text('REASONS NEEDED', style: oswald(18, color: R.purple)),
              for (final m in missing) _ReasonForm(item: m, minLength: (rs['min_length'] as num?)?.toInt() ?? 10, onSent: reload),
            ],
            if (marks.isNotEmpty)
              RCard(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                child: Column(children: [
                  for (var i = 0; i < marks.length; i++)
                    Container(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      decoration: BoxDecoration(border: i == 0 ? null : const Border(top: BorderSide(color: R.line))),
                      child: Row(children: [
                        Container(width: 12, height: 12, decoration: BoxDecoration(color: statusColors[marks[i]['status']] ?? R.muted, shape: BoxShape.circle)),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(longDate(marks[i]['date']), style: inter(15, weight: 600)),
                            Text(
                              [
                                statusLabels[marks[i]['status']] ?? '${marks[i]['status']}',
                                if (marks[i]['arrived_at'] != null) 'arrived ${marks[i]['arrived_at']}',
                                if (marks[i]['reason'] != null) '“${marks[i]['reason']}”',
                                if (marks[i]['note'] != null) '${marks[i]['note']}',
                              ].join(' · '),
                              style: inter(13, color: R.muted),
                            ),
                          ]),
                        ),
                      ]),
                    ),
                ]),
              )
            else
              RCard(child: Text('No Saturday has been marked yet.', style: inter(15, color: R.muted))),
            if (given.isNotEmpty) ...[
              Text('REASONS YOU GAVE', style: oswald(18, color: R.purple)),
              for (final g in given)
                RCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('${statusLabels[g['status']] ?? g['status']} · ${g['label']}', style: inter(13, color: R.amber, weight: 600)),
                    const SizedBox(height: 4),
                    Text('“${g['reason']}”', style: inter(14, style: FontStyle.italic)),
                  ]),
                ),
            ],
          ]);
        },
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat(this.label, this.value, this.color);
  final String label, value;
  final Color color;
  @override
  Widget build(BuildContext context) => Expanded(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 3),
          child: RCard(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(label, style: inter(11, color: R.muted, weight: 600), maxLines: 1, overflow: TextOverflow.ellipsis),
              FittedBox(child: Text(value, style: oswald(26, color: color, weight: 700))),
            ]),
          ),
        ),
      );
}

class _ReasonForm extends StatefulWidget {
  const _ReasonForm({required this.item, required this.minLength, required this.onSent});
  final Json item;
  final int minLength;
  final Future<void> Function() onSent;
  @override
  State<_ReasonForm> createState() => _ReasonFormState();
}

class _ReasonFormState extends State<_ReasonForm> {
  final text = TextEditingController();
  bool busy = false;

  @override
  void initState() {
    super.initState();
    text.addListener(() => setState(() {}));
  }

  @override
  Widget build(BuildContext context) {
    final m = widget.item;
    final late = m['status'] == 'late';
    return RCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('${late ? 'Late' : 'Absent'}: ${m['label']}', style: inter(14, weight: 700)),
        if (m['requested_at'] != null) Text('Your pastor asked for this reason.', style: inter(12, color: R.amber, weight: 600)),
        const SizedBox(height: 8),
        TextField(
          controller: text,
          minLines: 2,
          maxLines: 5,
          textCapitalization: TextCapitalization.sentences,
          decoration: InputDecoration(hintText: late ? 'Why were you late?' : 'Why were you absent?'),
        ),
        const SizedBox(height: 10),
        FilledButton(
          onPressed: busy || text.text.trim().length < widget.minLength
              ? null
              : () async {
                  setState(() => busy = true);
                  final ok = await attempt(context, () => context.api.post('/me/reasons', {'type': m['type'], 'id': m['id'], 'reason': text.text.trim()}),
                      done: 'Sent. Your pastor can see it.');
                  if (ok) await widget.onSent();
                  if (mounted) setState(() => busy = false);
                },
          child: Text(busy ? 'Sending…' : 'Send reason'),
        ),
      ]),
    );
  }
}

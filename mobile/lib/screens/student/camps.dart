import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';

class CampsScreen extends StatelessWidget {
  const CampsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final api = context.api;
    return Scaffold(
      appBar: const RHeader(title: 'Camps', subtitle: 'Every session counts toward your engagement', back: true),
      body: Loader<Json>(
        load: () async => await api.get('/me/camps') as Json,
        builder: (context, d, reload) {
          final camps = ((d['camps'] as List?) ?? []).cast<Json>();
          final next = camps.where((c) => c['id'] == d['next_id']).firstOrNull;
          return Body(children: [
            if (next != null) _NextCamp(camp: next, onSaved: reload),
            for (final c in camps.where((c) => c != next && (c['sessions'] ?? 0) > 0)) _PastCamp(camp: c),
            Text('If you miss a camp session, your Attendance tab will ask you for a reason.', style: inter(13, color: R.muted)),
          ]);
        },
      ),
    );
  }
}

class _NextCamp extends StatefulWidget {
  const _NextCamp({required this.camp, required this.onSaved});
  final Json camp;
  final Future<void> Function() onSaved;
  @override
  State<_NextCamp> createState() => _NextCampState();
}

class _NextCampState extends State<_NextCamp> {
  bool? choice;
  final reason = TextEditingController();
  bool busy = false;

  @override
  void initState() {
    super.initState();
    choice = widget.camp['response']?['coming'];
    reason.text = widget.camp['response']?['reason'] ?? '';
  }

  Future<void> _save(bool coming) async {
    setState(() => busy = true);
    final ok = await attempt(
      context,
      () => context.api.post('/me/camps/${widget.camp['id']}/response', {'coming': coming, if (!coming) 'reason': reason.text.trim()}),
      done: coming ? 'Wonderful. Your pastor has been told.' : 'Saved. Your pastor will see your reason.',
    );
    if (ok) await widget.onSaved();
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.camp;
    final dates = c['starts_on'] == null ? 'Dates to be announced' : '${shortDate(c['starts_on'])} – ${shortDate(c['ends_on'])}';
    Widget pick(bool v, String label) {
      final on = choice == v;
      return Expanded(
        child: FilledButton(
          onPressed: busy
              ? null
              : () {
                  setState(() => choice = v);
                  if (v) _save(true);
                },
          style: FilledButton.styleFrom(
            backgroundColor: on ? (v ? R.gold : Colors.white) : Colors.white.withValues(alpha: .14),
            foregroundColor: on ? R.deep : Colors.white,
            padding: const EdgeInsets.symmetric(horizontal: 8),
          ),
          child: FittedBox(child: Text(label, maxLines: 1)),
        ),
      );
    }

    return RCard(
      gradient: R.headerGradient,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const Label('Coming up', color: R.gold),
        const SizedBox(height: 4),
        Text('${c['name']}'.toUpperCase(), style: oswald(28, color: Colors.white, weight: 700)),
        Text(dates, style: inter(14, color: const Color(0xFFE7DEFA))),
        const SizedBox(height: 14),
        Text('Are you coming?', style: inter(15, color: Colors.white, weight: 600)),
        const SizedBox(height: 10),
        Row(children: [pick(true, "Yes, I'm coming"), const SizedBox(width: 10), pick(false, "I can't come")]),
        if (choice == false) ...[
          const SizedBox(height: 10),
          TextField(
            controller: reason,
            minLines: 2,
            maxLines: 4,
            decoration: const InputDecoration(hintText: 'Tell your pastor why (at least 15 characters)'),
          ),
          const SizedBox(height: 10),
          FilledButton(
            onPressed: busy ? null : () => _save(false),
            style: FilledButton.styleFrom(backgroundColor: R.gold, foregroundColor: R.deep),
            child: const Text('Send my reason'),
          ),
        ],
        if (widget.camp['response']?['coming'] == true) ...[
          const SizedBox(height: 10),
          Text('Your pastor knows you are coming.', style: inter(14, color: R.gold, weight: 600)),
        ],
      ]),
    );
  }
}

class _PastCamp extends StatelessWidget {
  const _PastCamp({required this.camp});
  final Json camp;
  @override
  Widget build(BuildContext context) {
    final marks = ((camp['marks'] as List?) ?? []).cast<Json>();
    final days = {for (final s in (camp['schedule'] as List? ?? [])) s['day']: '${s['name']}'.substring(0, 3)};
    return RCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${camp['name']}'.toUpperCase(), style: oswald(20)),
              Text('${shortDate(camp['starts_on'])} – ${shortDate(camp['ends_on'])}', style: inter(13, color: R.muted)),
            ]),
          ),
          Pill('${camp['attended']} of ${camp['sessions']} sessions'),
        ]),
        const SizedBox(height: 10),
        Wrap(spacing: 14, runSpacing: 6, children: [
          for (final m in marks)
            Row(mainAxisSize: MainAxisSize.min, children: [
              Icon(m['status'] == 'absent' ? Icons.close : Icons.check, size: 16, color: m['status'] == 'absent' ? R.red : R.green),
              const SizedBox(width: 4),
              Text('${days[m['day']] ?? 'Day ${m['day']}'} · ${m['session'] == 'morning' ? 'Morning' : 'Evening'}${m['status'] == 'late' ? ' (late)' : ''}',
                  style: inter(13)),
            ]),
        ]),
      ]),
    );
  }
}

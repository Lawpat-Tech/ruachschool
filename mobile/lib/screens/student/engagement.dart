import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';

class EngagementScreen extends StatelessWidget {
  const EngagementScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final api = context.api;
    return Scaffold(
      appBar: const RHeader(title: 'My engagement', subtitle: 'The basis for your certificate', back: true),
      body: Loader<Json>(
        load: () async => await api.get('/me/engagement') as Json,
        builder: (context, e, _) => Body(children: [EngagementCard(e: e, ranks: true)]),
      ),
    );
  }
}

/// Score, certificate mark and the breakdown. Shared with the pastor's student profile.
class EngagementCard extends StatelessWidget {
  const EngagementCard({super.key, required this.e, this.ranks = false});
  final Json e;
  final bool ranks;

  @override
  Widget build(BuildContext context) {
    final score = (e['score'] as num?) ?? 0;
    final thr = (e['threshold'] as num?) ?? 70;
    final comps = ((e['components'] as Map?) ?? {}).values.cast<Json>();
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      RCard(
        padding: const EdgeInsets.all(22),
        child: Column(children: [
          Text('$score%', style: oswald(64, color: R.purple, weight: 700)),
          if (ranks && e['rank_in_group'] != null)
            Wrap(alignment: WrapAlignment.center, spacing: 18, runSpacing: 4, children: [
              Text.rich(TextSpan(style: inter(14), children: [TextSpan(text: '#${e['rank_in_group']}', style: inter(14, weight: 700)), TextSpan(text: ' of ${e['group_size']} in your group')])),
              Text.rich(TextSpan(style: inter(14), children: [TextSpan(text: '#${e['rank_in_intake']}', style: inter(14, weight: 700)), TextSpan(text: ' of ${e['intake_size']} in the intake')])),
            ]),
          const SizedBox(height: 20),
          LayoutBuilder(builder: (context, c) {
            final w = c.maxWidth;
            return SizedBox(
              height: 26,
              child: Stack(clipBehavior: Clip.none, children: [
                Positioned(
                  left: 0,
                  right: 0,
                  top: 7,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(6),
                    child: LinearProgressIndicator(value: (score / 100).clamp(0, 1).toDouble(), minHeight: 12, color: R.purple, backgroundColor: const Color(0xFFECE7F7)),
                  ),
                ),
                Positioned(left: w * thr / 100 - 1, top: 0, child: Container(width: 2, height: 26, color: R.ink)),
              ]),
            );
          }),
          const SizedBox(height: 4),
          Align(alignment: Alignment.centerLeft, child: Text('Certificate mark: $thr%', style: inter(12, color: R.muted))),
          const SizedBox(height: 12),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            Icon(e['qualifies'] == true ? Icons.check_circle : Icons.info_outline, color: e['qualifies'] == true ? R.green : R.amber, size: 20),
            const SizedBox(width: 6),
            Text(e['qualifies'] == true ? 'On track for the certificate' : 'Below the certificate mark', style: inter(15, weight: 700, color: e['qualifies'] == true ? R.green : R.amber)),
          ]),
        ]),
      ),
      const SizedBox(height: 14),
      RCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Label('What makes up the score'),
          for (final c in comps) ...[
            const SizedBox(height: 14),
            ProgressRow(
              label: '${c['label']}',
              detail: c['average'] != null ? '${c['done']} quiz${c['done'] == 1 ? '' : 'zes'}' : '${c['done']} of ${c['of']}',
              pct: (c['rate'] as num?) ?? 0,
            ),
          ],
        ]),
      ),
      if (e['since'] != null) ...[
        const SizedBox(height: 10),
        Text('Counted from ${longDate(e['since'])}. Attendance, Covenant time, daily insight, camps and quizzes make up the score.',
            style: inter(13, color: R.muted)),
      ],
    ]);
  }
}

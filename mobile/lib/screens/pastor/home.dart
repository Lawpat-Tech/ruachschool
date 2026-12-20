import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';
import '../notifications.dart';
import 'shell.dart';
import 'student_detail.dart';

class PastorHome extends StatelessWidget {
  const PastorHome({super.key});

  @override
  Widget build(BuildContext context) {
    final s = SessionScope.of(context);
    final api = context.api;
    return Scaffold(
      appBar: RHeader(title: '${s.user?['name'] ?? 'Pastor'}', subtitle: 'Group pastor', actions: const [BellButton()]),
      body: Loader<List<dynamic>>(
        load: () => Future.wait([
          api.get('/pastor/groups'),
          api.get('/pastor/register'),
          api.get('/pastor/reasons'),
          api.get('/pastor/alerts'),
          api.get('/pastor/engagement'),
        ]),
        builder: (context, d, reload) {
          final groups = ((d[0] as List?) ?? []).cast<Json>();
          final Json reg = d[1], reasons = d[2], alerts = d[3], eng = d[4];
          final g = groups.isEmpty ? null : groups.first;
          final counts = (reg['counts'] as Map?) ?? {};
          final came = ((counts['present'] ?? 0) as num) + ((counts['late'] ?? 0) as num);
          final ranked = ((eng['students'] as List?) ?? []).cast<Json>();
          final avg = ranked.isEmpty ? 0 : (ranked.map((e) => (e['score'] as num?) ?? 0).reduce((a, b) => a + b) / ranked.length).round();
          final atRisk = ranked.where((e) => e['qualifies'] != true).toList();
          final missing = (reasons['missing'] as num?) ?? 0;
          final alertList = ((alerts['students'] as List?) ?? []).cast<Json>();
          void open(int id) => Navigator.push(context, MaterialPageRoute(builder: (_) => StudentDetail(id: id))).then((_) => reload());
          return Body(children: [
            RCard(
              gradient: R.headerGradient,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Label([g?['name'], g?['cohort']?['name']].whereType<String>().join(' · '), color: R.gold),
                const SizedBox(height: 10),
                Row(children: [
                  _Big('${g?['students_count'] ?? ranked.length}', 'students'),
                  _Big('$came', 'came ${shortDate(reg['date'])}'),
                  _Big('$avg%', 'avg engagement'),
                ]),
              ]),
            ),
            Row(children: [
              _Action(Icons.fact_check_outlined, 'Register', shortDate(reg['date']), () => PastorShell.goTo(context, 1)),
              const SizedBox(width: 10),
              _Action(Icons.chat_bubble_outline, 'Reasons', '$missing missing', () => PastorShell.goTo(context, 2), badge: missing > 0 ? '$missing' : null),
              const SizedBox(width: 10),
              _Action(Icons.cabin_outlined, 'Camps', 'On the website', () => openSite('/pastor/camps')),
            ]),
            if (alertList.isNotEmpty)
              RCard(
                color: const Color(0xFFFFF7F7),
                border: const Color(0xFFF3C3C3),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Label('Needs a call', color: R.red),
                  const SizedBox(height: 4),
                  Text('${alertList.length} ${alertList.length == 1 ? 'student' : 'students'} missed ${alerts['weeks'] ?? 4} or more in a row', style: inter(15, weight: 700)),
                  for (final a in alertList)
                    Container(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      decoration: const BoxDecoration(border: Border(top: BorderSide(color: Color(0xFFF7D4D4)))),
                      child: Row(children: [
                        Expanded(
                          child: InkWell(
                            onTap: () => open(a['id']),
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text('${a['name']}', style: inter(15, weight: 600)),
                              Text('missed ${a['missed_in_a_row']} in a row · last came ${a['last_attended'] == null ? 'never' : shortDate(a['last_attended'])}',
                                  style: inter(12, color: R.muted)),
                            ]),
                          ),
                        ),
                        if (a['phone'] != null) ...[
                          IconButton.filledTonal(tooltip: 'Call ${a['name']}', onPressed: () => call(a['phone']), icon: const Icon(Icons.call_outlined, size: 20)),
                          IconButton.filled(
                            tooltip: 'WhatsApp ${a['name']}',
                            style: IconButton.styleFrom(backgroundColor: R.greenFill),
                            onPressed: () => whatsapp(a['phone']),
                            icon: const Icon(Icons.chat_outlined, size: 20),
                          ),
                        ] else
                          Text('No phone', style: inter(12, color: R.muted)),
                      ]),
                    ),
                ]),
              ),
            if (atRisk.isNotEmpty)
              RCard(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 6),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Label('Below the certificate mark'),
                  for (final e in atRisk.take(5))
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: Initials('${e['name']}', size: 40),
                      title: Text('${e['name']}', style: inter(15, weight: 600)),
                      subtitle: Text('${e['score']}% engagement', style: inter(12, color: R.amber, weight: 600)),
                      trailing: const Icon(Icons.chevron_right, color: R.muted),
                      onTap: () => open(e['user_id']),
                    ),
                ]),
              ),
            OutlinedButton.icon(
              onPressed: () => openSite('/pastor'),
              icon: const Icon(Icons.open_in_new, size: 18),
              label: const Text('Messages, quizzes and audio on the website'),
            ),
            TextButton(onPressed: () => s.logout(), style: TextButton.styleFrom(foregroundColor: R.red), child: const Text('Sign out')),
          ]);
        },
      ),
    );
  }
}

class _Big extends StatelessWidget {
  const _Big(this.value, this.label);
  final String value, label;
  @override
  Widget build(BuildContext context) => Expanded(
        child: Column(children: [
          Text(value, style: oswald(28, color: Colors.white, weight: 700)),
          Text(label, style: inter(12, color: const Color(0xFFE7DEFA)), textAlign: TextAlign.center, maxLines: 1, overflow: TextOverflow.ellipsis),
        ]),
      );
}

class _Action extends StatelessWidget {
  const _Action(this.icon, this.title, this.sub, this.onTap, {this.badge});
  final IconData icon;
  final String title, sub;
  final VoidCallback onTap;
  final String? badge;
  @override
  Widget build(BuildContext context) => Expanded(
        child: RCard(
          padding: const EdgeInsets.all(14),
          onTap: onTap,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Icon(icon, color: R.purple, size: 24),
              const Spacer(),
              if (badge != null) Pill(badge!, fg: Colors.white, bg: R.amber),
            ]),
            const SizedBox(height: 8),
            Text(title, style: inter(14, weight: 700)),
            Text(sub, style: inter(12, color: R.muted), maxLines: 1, overflow: TextOverflow.ellipsis),
          ]),
        ),
      );
}

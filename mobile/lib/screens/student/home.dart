import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';
import '../notifications.dart';
import 'camps.dart';
import 'engagement.dart';
import 'shell.dart';

class StudentHome extends StatelessWidget {
  const StudentHome({super.key});

  @override
  Widget build(BuildContext context) {
    final s = SessionScope.of(context);
    final u = s.user ?? {};
    final hour = DateTime.now().hour;
    final greet = hour < 12 ? 'Good morning' : (hour < 17 ? 'Good afternoon' : 'Good evening');
    final api = context.api;
    return Scaffold(
      appBar: RHeader(
        title: '$greet, ${s.firstName}',
        subtitle: [u['group']?['name'], u['matric_no']].whereType<String>().join(' · '),
        actions: const [BellButton()],
      ),
      body: Loader<List<dynamic>>(
        load: () => Future.wait([
          api.get('/student/overview'),
          api.get('/me/reasons'),
          api.get('/me/engagement'),
          api.get('/me/insights'),
          api.get('/me/camps'),
        ]),
        builder: (context, d, reload) {
          final Json ov = d[0], reasons = d[1], eng = d[2], ins = d[3], camps = d[4];
          final dev = ov['today_devotional'];
          final missing = (reasons['missing'] as List?) ?? [];
          final asked = missing.where((m) => m['requested_at'] != null).length;
          final next = ov['next_class'];
          final campList = (camps['camps'] as List?) ?? [];
          final nextCamp = campList.cast<Json>().where((c) => c['id'] == camps['next_id']).firstOrNull;
          return Body(children: [
            RCard(
              gradient: R.headerGradient,
              onTap: dev == null ? null : () => StudentShell.goTo(context, 1),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                const Label("Today's Covenant time", color: R.gold),
                const SizedBox(height: 6),
                if (dev != null) ...[
                  Text('${dev['title']}'.toUpperCase(), style: oswald(28, color: Colors.white, weight: 700)),
                  Text('${dev['scripture'] ?? ''}', style: inter(14, color: const Color(0xFFE7DEFA), style: FontStyle.italic)),
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: () => StudentShell.goTo(context, 1),
                    style: FilledButton.styleFrom(backgroundColor: R.gold, foregroundColor: R.deep),
                    child: Text(ov['devotional_done_today'] == true ? 'Read again' : "Open today's devotional"),
                  ),
                ] else
                  Text("Today's devotional hasn't been posted yet.", style: inter(15, color: Colors.white)),
              ]),
            ),
            Row(children: [
              Expanded(
                child: _Tile(
                  label: 'Daily insight',
                  value: ins['done_today'] == true ? 'Done ✓' : '${ins['total'] ?? 0}',
                  sub: ins['done_today'] == true ? 'Submitted today' : "Write today's insight",
                  subColor: ins['done_today'] == true ? R.green : R.goldText,
                  onTap: () => StudentShell.goTo(context, 1),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _Tile(
                  label: 'Engagement',
                  value: '${eng['score'] ?? 0}%',
                  sub: eng['qualifies'] == true ? 'On track ✓' : 'Below ${eng['threshold']}%',
                  subColor: eng['qualifies'] == true ? R.green : R.amber,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const EngagementScreen())),
                ),
              ),
            ]),
            if (missing.isNotEmpty)
              RCard(
                color: const Color(0xFFFFFAF0),
                border: const Color(0xFFF2C46B),
                onTap: () => StudentShell.goTo(context, 2),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    const Expanded(child: Label('Reasons needed')),
                    Pill('${missing.length}', fg: Colors.white, bg: R.amber),
                  ]),
                  const SizedBox(height: 6),
                  Text('Please explain ${missing.length == 1 ? 'this one' : 'these ${missing.length}'}', style: inter(16, weight: 700)),
                  const SizedBox(height: 4),
                  Text(
                    asked > 0 ? 'Your pastor asked for ${asked == 1 ? 'one of these' : '$asked of these'}.' : 'Every lateness and missed camp session needs your reason.',
                    style: inter(13, color: R.muted),
                  ),
                ]),
              ),
            if (next != null)
              RCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Label('Next class'),
                  const SizedBox(height: 10),
                  Row(children: [
                    _DateBox(ymd(next['held_on'])),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('${next['title']}', style: inter(15, weight: 700)),
                        Text('${weekday(ymd(next['held_on'])!)} · ${next['starts_at']} AM', style: inter(13, color: R.muted)),
                        if (next['minister'] != null) Text('${next['minister']}', style: inter(13, color: R.muted)),
                      ]),
                    ),
                  ]),
                ]),
              ),
            if (nextCamp != null)
              RCard(
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CampsScreen())),
                child: Row(children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(color: R.ground, borderRadius: BorderRadius.circular(12)),
                    child: const Icon(Icons.cabin_outlined, color: R.purple),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('${nextCamp['name']}', style: inter(15, weight: 700)),
                      Text(
                        nextCamp['response'] == null
                            ? 'Tell your pastor if you are coming'
                            : (nextCamp['response']['coming'] == true ? "You're coming · ${shortDate(nextCamp['starts_on'])}" : "You can't come"),
                        style: inter(13, color: R.muted),
                      ),
                    ]),
                  ),
                  const Icon(Icons.chevron_right, color: R.muted),
                ]),
              ),
          ]);
        },
      ),
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile({required this.label, required this.value, required this.sub, required this.subColor, this.onTap});
  final String label, value, sub;
  final Color subColor;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => RCard(
        onTap: onTap,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Label(label),
          const SizedBox(height: 4),
          Text(value, style: oswald(30, color: R.purple, weight: 700)),
          Text(sub, style: inter(13, color: subColor, weight: 600), maxLines: 1, overflow: TextOverflow.ellipsis),
        ]),
      );
}

class _DateBox extends StatelessWidget {
  const _DateBox(this.d);
  final DateTime? d;
  @override
  Widget build(BuildContext context) => Container(
        width: 52,
        height: 56,
        decoration: BoxDecoration(color: R.ground, borderRadius: BorderRadius.circular(12)),
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Text(d == null ? '' : monthShort(d!), style: inter(11, color: R.purple, weight: 700, height: 1.1)),
          Text(d == null ? '' : '${d!.day}', style: oswald(22, weight: 700)),
        ]),
      );
}

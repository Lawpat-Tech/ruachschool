import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';
import 'camps.dart';
import 'engagement.dart';

class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = SessionScope.of(context);
    final u = s.user ?? {};
    final api = context.api;
    void push(Widget w) => Navigator.push(context, MaterialPageRoute(builder: (_) => w));
    final tiles = <(IconData, String, String, VoidCallback)>[
      (Icons.cabin_outlined, 'Camps', 'Are you coming?', () => push(const CampsScreen())),
      (Icons.insights_outlined, 'My engagement', 'Score and certificate', () => push(const EngagementScreen())),
      (Icons.play_circle_outline, 'Classes', 'Recordings of every Saturday', () => openSite('/dashboard/classes')),
      (Icons.quiz_outlined, 'Quizzes', 'Take your group quizzes', () => openSite('/dashboard/quizzes')),
      (Icons.headphones_outlined, 'Audio messages', 'Teachings from your pastor', () => openSite('/dashboard/audio')),
      (Icons.mail_outline, 'Messages', 'Announcements and prayer', () => openSite('/dashboard/messages')),
      (Icons.volunteer_activism_outlined, 'Giving', 'Sow into the school', () => openSite('/dashboard/giving')),
      (Icons.auto_awesome_outlined, 'Testimonies', 'Share what God did', () => openSite('/dashboard/testimonies')),
      (Icons.forum_outlined, 'Community', 'Chat with your intake', () => openSite('/dashboard/community')),
    ];
    return Scaffold(
      appBar: RHeader(title: 'More', subtitle: '${u['name'] ?? ''}'),
      body: Loader<Json>(
        load: () async => await api.get('/me/referrals') as Json,
        builder: (context, ref, _) {
          final code = ref['code'];
          final link = '$siteUrl${ref['path'] ?? '/register?ref=$code'}';
          final count = ref['confirmed'];
          return Body(children: [
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.45,
              children: [
                for (final t in tiles)
                  RCard(
                    padding: const EdgeInsets.all(14),
                    onTap: t.$4,
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Container(
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(color: R.tint, borderRadius: BorderRadius.circular(12)),
                        child: Icon(t.$1, color: R.purple, size: 22),
                      ),
                      const Spacer(),
                      Text(t.$2, style: inter(14, weight: 700)),
                      Text(t.$3, style: inter(12, color: R.muted, height: 1.3), maxLines: 2, overflow: TextOverflow.ellipsis),
                    ]),
                  ),
              ],
            ),
            if (code != null)
              RCard(
                gradient: R.headerGradient,
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Label('Invite and sponsor', color: R.gold),
                  const SizedBox(height: 6),
                  Text.rich(TextSpan(style: inter(15, color: Colors.white), children: [
                    const TextSpan(text: 'Your code '),
                    TextSpan(text: '$code', style: oswald(18, color: R.gold, weight: 700)),
                    if (count != null) TextSpan(text: ' · $count registered through you'),
                  ])),
                  TextButton(
                    onPressed: () => openSite('/dashboard/referrals'),
                    style: TextButton.styleFrom(foregroundColor: Colors.white, padding: EdgeInsets.zero, alignment: Alignment.centerLeft),
                    child: const Text('See who you invited and pay for someone →'),
                  ),
                  Row(children: [
                    Expanded(
                      child: FilledButton(
                        onPressed: () async {
                          await Clipboard.setData(ClipboardData(text: link));
                          if (context.mounted) toast(context, 'Link copied');
                        },
                        style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: R.deep),
                        child: const Text('Copy link'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: () => openUrl('https://wa.me/?text=${Uri.encodeComponent('Join me at Ruach School of Supernatural Encounters. Register here: $link')}'),
                        icon: const Icon(Icons.share_outlined, size: 18),
                        label: const Text('WhatsApp'),
                        style: FilledButton.styleFrom(backgroundColor: R.greenFill),
                      ),
                    ),
                  ]),
                ]),
              ),
            RCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                const Label('Get involved'),
                const SizedBox(height: 10),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final g in ['Ruach Seraph', 'Volunteer', 'Water baptism'])
                    ActionChip(
                      label: Text(g, style: inter(14, color: R.purple, weight: 600)),
                      backgroundColor: R.ground,
                      side: BorderSide.none,
                      onPressed: () => openSite('/dashboard'),
                    ),
                ]),
              ]),
            ),
            OutlinedButton(
              onPressed: () async {
                final yes = await showDialog<bool>(
                  context: context,
                  builder: (c) => AlertDialog(
                    title: const Text('Sign out?'),
                    actions: [
                      TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
                      TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Sign out')),
                    ],
                  ),
                );
                if (yes == true) s.logout();
              },
              style: OutlinedButton.styleFrom(foregroundColor: R.red, side: const BorderSide(color: Color(0xFFF3C3C3), width: 1.5)),
              child: const Text('Sign out'),
            ),
          ]);
        },
      ),
    );
  }
}

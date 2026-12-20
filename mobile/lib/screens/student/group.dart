import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';

class GroupScreen extends StatelessWidget {
  const GroupScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = SessionScope.of(context);
    final u = s.user ?? {};
    final pastor = u['pastor'] as Json?;
    final assistants = ((u['group_assistants'] as List?) ?? []).cast<Json>();
    final api = context.api;
    return Scaffold(
      appBar: RHeader(title: 'My group', subtitle: '${u['group']?['name'] ?? ''}'),
      body: Loader<Json?>(
        load: () async {
          try {
            return await api.get('/me/accountability') as Json?;
          } on ApiError catch (e) {
            if (e.status == 404) return null;
            rethrow;
          }
        },
        builder: (context, ag, _) {
          final members = ((ag?['members'] as List?) ?? []).cast<Json>();
          final iLead = ag != null && ag['leader_id'] == u['id'];
          final leader = members.where((m) => m['is_leader'] == true).firstOrNull;
          final others = members.where((m) => m['id'] != u['id']).toList();
          return Body(children: [
            if (pastor != null)
              RCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Label('Group pastor'),
                  const SizedBox(height: 10),
                  Row(children: [
                    Initials('${pastor['name']}', size: 52, dark: true),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('${pastor['name']}', style: inter(17, weight: 700)),
                        Text('${u['group']?['name'] ?? ''}', style: inter(13, color: R.muted)),
                      ]),
                    ),
                  ]),
                  const SizedBox(height: 14),
                  ContactButtons(phone: pastor['phone'], message: 'Hello Pastor, this is ${u['name']} from ${u['group']?['name'] ?? 'your group'}.'),
                  for (final a in assistants) ...[
                    const Divider(height: 28, color: R.line),
                    Row(children: [
                      Initials('${a['name']}', size: 40),
                      const SizedBox(width: 12),
                      Expanded(child: Text('${a['name']}', style: inter(15, weight: 600))),
                      if (a['phone'] != null)
                        IconButton(tooltip: 'Call ${a['name']}', onPressed: () => call(a['phone']), icon: const Icon(Icons.call_outlined, color: R.purple)),
                      if (a['phone'] != null)
                        IconButton(tooltip: 'WhatsApp ${a['name']}', onPressed: () => whatsapp(a['phone']), icon: const Icon(Icons.chat_outlined, color: R.green)),
                    ]),
                  ],
                ]),
              ),
            if (ag != null)
              RCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Label('Accountability partners'),
                  Text('Leaders change every 4 weeks${ag['next_rotation'] != null ? ' · next on ${shortDate(ag['next_rotation'])}' : ''}', style: inter(12, color: R.muted)),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: const Color(0xFFFFF8E1), borderRadius: BorderRadius.circular(12)),
                    child: Text(
                      iLead ? 'You are the accountability leader. Check on your partners this week.' : 'Your leader is ${leader?['name'] ?? 'not chosen yet'}.',
                      style: inter(14, weight: 600),
                    ),
                  ),
                  for (final m in members)
                    Container(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: R.line))),
                      child: Row(children: [
                        Initials('${m['name']}'),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [
                              Flexible(child: Text(m['id'] == u['id'] ? '${m['name']} (you)' : '${m['name']}', style: inter(15, weight: 600), overflow: TextOverflow.ellipsis)),
                              if (m['is_leader'] == true) ...[const SizedBox(width: 6), const Pill('LEADER', fg: R.deep, bg: R.gold)],
                            ]),
                            if (m['occupation'] != null) Text('${m['occupation']}', style: inter(13, color: R.muted)),
                          ]),
                        ),
                        if (m['id'] != u['id'] && m['phone'] != null)
                          IconButton(tooltip: 'WhatsApp ${m['name']}', onPressed: () => whatsapp(m['phone']), icon: const Icon(Icons.chat_outlined, color: R.green)),
                      ]),
                    ),
                  if (others.isNotEmpty && iLead) ...[
                    const SizedBox(height: 12),
                    Text('Tip: tap the green chat icon to message each partner on WhatsApp.', style: inter(13, color: R.muted)),
                  ],
                ]),
              )
            else
              RCard(child: Text('You have not been placed in an accountability group yet.', style: inter(15, color: R.muted))),
          ]);
        },
      ),
    );
  }
}

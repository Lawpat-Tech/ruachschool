import 'package:material_ui/material_ui.dart';

import '../session.dart';
import '../ui.dart';

/// Bell in the header: shows the unread count and opens the notifications list.
class BellButton extends StatefulWidget {
  const BellButton({super.key});
  @override
  State<BellButton> createState() => _BellButtonState();
}

class _BellButtonState extends State<BellButton> {
  int unread = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.api.get('/notifications/unread');
      if (mounted) setState(() => unread = (r['unread'] as num?)?.toInt() ?? 0);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return IconButton(
      tooltip: unread > 0 ? 'Notifications, $unread new' : 'Notifications',
      onPressed: () async {
        await Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen()));
        _load();
      },
      icon: Badge(
        isLabelVisible: unread > 0,
        label: Text('$unread', style: inter(10, color: R.deep, weight: 700, height: 1)),
        backgroundColor: R.gold,
        child: const Icon(Icons.notifications_none_rounded, color: Colors.white, size: 26),
      ),
    );
  }
}

class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final api = context.api;
    return Scaffold(
      appBar: const RHeader(title: 'Notifications', back: true),
      body: Loader<List>(
        load: () async {
          final r = await api.get('/notifications');
          try {
            await api.post('/notifications/read');
          } catch (_) {}
          return (r['data'] as List?) ?? [];
        },
        builder: (context, items, _) {
          if (items.isEmpty) {
            return Body(children: [Center(child: Text('No notifications yet.', style: inter(15, color: R.muted)))]);
          }
          return Body(children: [
            for (final n in items)
              RCard(
                color: n['read'] == true ? Colors.white : const Color(0xFFFBF9FF),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    if (n['read'] != true)
                      Container(width: 8, height: 8, margin: const EdgeInsets.only(right: 8), decoration: const BoxDecoration(color: R.purple, shape: BoxShape.circle)),
                    Expanded(child: Text(n['actor']?['name'] ?? 'Ruach School', style: inter(13, color: R.muted, weight: 600))),
                    Text(shortDate(n['created_at']), style: inter(12, color: R.muted)),
                  ]),
                  const SizedBox(height: 6),
                  Text('${n['text'] ?? ''}', style: inter(15, weight: 600)),
                  if (n['excerpt'] != null) ...[
                    const SizedBox(height: 4),
                    Text('${n['excerpt']}', style: inter(14, color: R.muted), maxLines: 4, overflow: TextOverflow.ellipsis),
                  ],
                ]),
              ),
          ]);
        },
      ),
    );
  }
}

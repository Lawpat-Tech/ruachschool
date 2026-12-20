import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';

/// Saturday register: one tap per student, saved straight away.
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});
  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  Json? reg;
  List<Json> groups = [];
  int? groupId;
  String? date;
  String? error;
  String search = '';
  final saving = <int>{};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => error = null);
    try {
      final api = context.api;
      if (groups.isEmpty) groups = ((await api.get('/pastor/groups') as List?) ?? []).cast<Json>();
      final q = [if (groupId != null) 'group_id=$groupId', if (date != null) 'date=$date'].join('&');
      final r = await api.get('/pastor/register${q.isEmpty ? '' : '?$q'}') as Json;
      if (mounted) {
        setState(() {
          reg = r;
          groupId = r['group']?['id'];
          date = r['date'];
        });
      }
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    }
  }

  Future<void> _mark(List<Json> students, String status) async {
    final ids = students.map((s) => s['id'] as int).toSet();
    setState(() {
      saving.addAll(ids);
      for (final s in students) {
        s['status'] = status;
      }
    });
    await attempt(context, () async {
      final r = await context.api.post('/pastor/register', {
        'group_id': groupId,
        'date': date,
        'marks': [for (final s in students) {'user_id': s['id'], 'status': status}],
      });
      reg!['counts'] = r['counts'];
    });
    if (mounted) setState(() => saving.removeAll(ids));
  }

  @override
  Widget build(BuildContext context) {
    final r = reg;
    return Scaffold(
      appBar: RHeader(title: 'Attendance register', subtitle: r == null ? 'Tap once per student' : '${r['group']?['name']} · tap once per student'),
      body: r == null
          ? Center(
              child: error == null
                  ? const CircularProgressIndicator(color: R.purple)
                  : Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(mainAxisSize: MainAxisSize.min, children: [
                        Text(error!, textAlign: TextAlign.center, style: inter(15, color: R.muted)),
                        const SizedBox(height: 12),
                        SizedBox(width: 180, child: FilledButton(onPressed: _load, child: const Text('Try again'))),
                      ]),
                    ),
            )
          : RefreshIndicator(onRefresh: _load, color: R.purple, child: _body(r)),
    );
  }

  Widget _body(Json r) {
    final students = ((r['students'] as List?) ?? []).cast<Json>();
    final shown = search.isEmpty ? students : students.where((s) => '${s['name']} ${s['matric_no']}'.toLowerCase().contains(search.toLowerCase())).toList();
    int count(String? st) => students.where((s) => s['status'] == st).length;
    final unmarked = students.where((s) => s['status'] == null).toList();
    final days = ((r['recent_days'] as List?) ?? []).cast<String>();
    return Body(children: [
      RCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(longDate(r['date']).toUpperCase(), style: oswald(22, color: R.purple, weight: 700)),
          Text('Arrive by ${r['starts_at']} · late after ${r['late_after']} · late still counts as attended', style: inter(13, color: R.muted)),
          const SizedBox(height: 12),
          Wrap(spacing: 6, runSpacing: 6, children: [
            Pill('On time ${count('present')}'),
            Pill('Late ${count('late')}', fg: R.amber, bg: R.amberBg),
            Pill('Absent ${count('absent')}', fg: R.red, bg: R.redBg),
            Pill('Excused ${count('excused')}', fg: R.muted, bg: const Color(0xFFF1F0F4)),
            Pill('Not marked ${unmarked.length}', fg: R.muted, bg: const Color(0xFFF1F0F4)),
          ]),
          if (groups.length > 1 || days.length > 1) const SizedBox(height: 12),
          if (groups.length > 1)
            DropdownButtonFormField<int>(
              initialValue: groupId,
              decoration: const InputDecoration(labelText: 'Group'),
              items: [for (final g in groups) DropdownMenuItem(value: g['id'] as int, child: Text('${g['name']}'))],
              onChanged: (v) {
                groupId = v;
                _load();
              },
            ),
          if (days.length > 1) ...[
            const SizedBox(height: 8),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(children: [
                for (final d in days)
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(shortDate(d)),
                      selected: d == r['date'],
                      onSelected: (_) {
                        date = d;
                        _load();
                      },
                    ),
                  ),
              ]),
            ),
          ],
        ]),
      ),
      TextField(
        decoration: const InputDecoration(hintText: 'Find a student…', prefixIcon: Icon(Icons.search)),
        onChanged: (v) => setState(() => search = v),
      ),
      Text('${count('present') + count('late')} of ${students.length} came (${count('late')} late)', style: inter(14, color: R.muted, weight: 600)),
      for (final s in shown) _StudentRow(s: s, busy: saving.contains(s['id']), onMark: (st) => _mark([s], st)),
      if (unmarked.isNotEmpty)
        OutlinedButton(
          onPressed: () async {
            final yes = await showDialog<bool>(
              context: context,
              builder: (c) => AlertDialog(
                title: Text('Mark ${unmarked.length} as absent?'),
                content: const Text('Everyone not yet marked will be recorded as absent for this day.'),
                actions: [
                  TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
                  TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Mark absent')),
                ],
              ),
            );
            if (yes == true) _mark(unmarked, 'absent');
          },
          child: Text('Mark the ${unmarked.length} not marked as absent'),
        ),
    ]);
  }
}

class _StudentRow extends StatelessWidget {
  const _StudentRow({required this.s, required this.busy, required this.onMark});
  final Json s;
  final bool busy;
  final void Function(String) onMark;

  @override
  Widget build(BuildContext context) {
    Widget btn(String st, String label, Color fill) {
      final on = s['status'] == st;
      return Expanded(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 3),
          child: FilledButton(
            onPressed: busy || on ? null : () => onMark(st),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(44),
              padding: EdgeInsets.zero,
              backgroundColor: on ? fill : R.ground,
              foregroundColor: on ? Colors.white : R.purple,
              disabledBackgroundColor: on ? fill : R.ground,
              disabledForegroundColor: on ? Colors.white : R.purple.withValues(alpha: .5),
              textStyle: inter(13, weight: 600),
            ),
            child: Text(label),
          ),
        ),
      );
    }

    return RCard(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          Expanded(child: Text('${s['name']}', style: inter(15, weight: 600))),
          if (s['attendance_mode'] == 'online') const Pill('online', fg: R.purple, bg: R.tint),
          const SizedBox(width: 6),
          Text('${s['matric_no'] ?? ''}', style: inter(12, color: R.muted)),
        ]),
        if (s['joined_online_at'] != null) Text('Joined online', style: inter(12, color: R.green, weight: 600)),
        const SizedBox(height: 8),
        Row(children: [
          btn('present', 'On time', R.greenFill),
          btn('late', 'Late', R.amberFill),
          btn('absent', 'Absent', R.redFill),
          btn('excused', 'Excused', const Color(0xFF6B7280)),
        ]),
      ]),
    );
  }
}

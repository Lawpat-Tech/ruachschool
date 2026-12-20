import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';
import 'student_detail.dart';

class StudentsScreen extends StatefulWidget {
  const StudentsScreen({super.key});
  @override
  State<StudentsScreen> createState() => _StudentsScreenState();
}

class _StudentsScreenState extends State<StudentsScreen> {
  String search = '';

  @override
  Widget build(BuildContext context) {
    final api = context.api;
    return Scaffold(
      appBar: const RHeader(title: 'My students', subtitle: 'Ranked by engagement'),
      body: Loader<Json>(
        load: () async => await api.get('/pastor/engagement') as Json,
        builder: (context, d, reload) {
          final all = ((d['students'] as List?) ?? []).cast<Json>();
          final list = search.isEmpty ? all : all.where((s) => '${s['name']} ${s['matric_no']}'.toLowerCase().contains(search.toLowerCase())).toList();
          final thr = d['threshold'] ?? 70;
          return Body(children: [
            TextField(
              decoration: const InputDecoration(hintText: 'Find a student…', prefixIcon: Icon(Icons.search)),
              onChanged: (v) => setState(() => search = v),
            ),
            Text('${all.length} students · certificate mark $thr%', style: inter(13, color: R.muted, weight: 600)),
            RCard(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              child: Column(children: [
                for (var i = 0; i < list.length; i++)
                  ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                    leading: Initials('${list[i]['name']}', size: 40),
                    title: Text('${list[i]['name']}', style: inter(15, weight: 600)),
                    subtitle: Text('${list[i]['matric_no'] ?? ''}', style: inter(12, color: R.muted)),
                    trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                      Text('${list[i]['score']}%', style: oswald(18, color: list[i]['qualifies'] == true ? R.green : R.amber, weight: 700)),
                      const Icon(Icons.chevron_right, color: R.muted),
                    ]),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => StudentDetail(id: list[i]['user_id']))).then((_) => reload()),
                  ),
              ]),
            ),
          ]);
        },
      ),
    );
  }
}

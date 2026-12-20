import 'package:material_ui/material_ui.dart';

import '../../api.dart';
import '../../session.dart';
import '../../ui.dart';

/// Today's devotional, the Covenant time poll and the daily insight.
class CovenantScreen extends StatelessWidget {
  const CovenantScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final api = context.api;
    return Scaffold(
      appBar: const RHeader(title: 'Covenant time', subtitle: 'Devotional · poll · daily insight'),
      body: Loader<List<dynamic>>(
        load: () async {
          final ov = await api.get('/student/overview') as Json;
          final id = ov['today_devotional']?['id'];
          return Future.wait([
            id == null ? Future.value(null) : api.get('/student/devotionals/$id'),
            api.get('/me/covenant-poll'),
            api.get('/me/insights'),
          ]);
        },
        builder: (context, d, reload) {
          final Json? dev = d[0];
          final Json cov = d[1], ins = d[2];
          return Body(children: [
            if (dev != null) ...[
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(longDate(dev['date']), style: inter(13, color: R.muted, weight: 600)),
                const SizedBox(height: 4),
                Text('${dev['title']}'.toUpperCase(), style: oswald(34, color: R.purple, weight: 700)),
                Text('${dev['scripture'] ?? ''}', style: const TextStyle(fontFamily: 'Georgia', fontStyle: FontStyle.italic, fontSize: 16, color: R.goldText)),
              ]),
              Text('${dev['body'] ?? ''}', style: inter(16, height: 1.6)),
              if ((dev['prayer'] ?? '').toString().isNotEmpty) _Block('Prayer', dev['prayer']),
              if ((dev['confession'] ?? '').toString().isNotEmpty) _Block('Confession', dev['confession']),
            ] else
              RCard(child: Text("Today's devotional hasn't been posted yet. You can still answer the Covenant time poll.", style: inter(15, color: R.muted))),
            if (cov['poll'] != null) _Poll(cov: cov, onChanged: reload),
            _Insight(devotional: dev, insights: ins, onSaved: reload),
          ]);
        },
      ),
    );
  }
}

class _Block extends StatelessWidget {
  const _Block(this.title, this.text);
  final String title;
  final dynamic text;
  @override
  Widget build(BuildContext context) => RCard(
        color: R.tint,
        border: R.tint,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title.toUpperCase(), style: oswald(17, color: R.purple)),
          const SizedBox(height: 4),
          Text('$text', style: inter(15)),
        ]),
      );
}

class _Poll extends StatefulWidget {
  const _Poll({required this.cov, required this.onChanged});
  final Json cov;
  final Future<void> Function() onChanged;
  @override
  State<_Poll> createState() => _PollState();
}

class _PollState extends State<_Poll> {
  bool busy = false;

  Future<void> _answer(bool observed) async {
    setState(() => busy = true);
    final ok = await attempt(context, () => context.api.post('/me/covenant-poll/${widget.cov['poll']['id']}', {'observed': observed}),
        done: 'Thank you. Your answer is saved.');
    if (ok) await widget.onChanged();
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final poll = widget.cov['poll'] as Json;
    final rec = (widget.cov['record'] as Json?) ?? {};
    final mine = poll['my_answer'];
    final opts = (poll['options'] as Json?) ?? {};
    Widget option(bool v, String text) {
      final on = mine == v;
      return Padding(
        padding: const EdgeInsets.only(top: 8),
        child: OutlinedButton(
          onPressed: busy ? null : () => _answer(v),
          style: OutlinedButton.styleFrom(
            alignment: Alignment.centerLeft,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            backgroundColor: on ? R.purple : Colors.white,
            foregroundColor: on ? Colors.white : R.purple,
            side: BorderSide(color: on ? R.purple : R.line, width: 1.5),
          ),
          child: Row(children: [
            Icon(on ? Icons.check_circle : Icons.radio_button_unchecked, size: 20),
            const SizedBox(width: 10),
            Expanded(child: Text(text, style: inter(14, weight: 600, color: on ? Colors.white : R.ink))),
          ]),
        ),
      );
    }

    return RCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Label(poll['is_today'] == true ? 'Covenant time poll · today' : 'Covenant time poll'),
        const SizedBox(height: 4),
        Text(mine == null ? 'Did you observe your Covenant time yesterday?' : 'Thank you. You can change your answer.', style: inter(14, color: R.muted)),
        option(true, '${opts['yes'] ?? 'I observed my Covenant time'}'),
        option(false, '${opts['no'] ?? 'I did not observe my Covenant time'}'),
        const SizedBox(height: 10),
        Wrap(spacing: 8, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
          if ((rec['streak'] ?? 0) > 0) Pill('${rec['streak']}-day streak', fg: R.deep, bg: const Color(0xFFFFF1C2)),
          Text('Observed on ${rec['observed'] ?? 0} of the last ${rec['polls'] ?? 0} days', style: inter(12, color: R.muted)),
        ]),
      ]),
    );
  }
}

class _Insight extends StatefulWidget {
  const _Insight({required this.devotional, required this.insights, required this.onSaved});
  final Json? devotional;
  final Json insights;
  final Future<void> Function() onSaved;
  @override
  State<_Insight> createState() => _InsightState();
}

class _InsightState extends State<_Insight> {
  final text = TextEditingController();
  bool busy = false;

  int get words => text.text.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).length;

  @override
  void initState() {
    super.initState();
    text.addListener(() => setState(() {}));
  }

  Future<void> _submit() async {
    setState(() => busy = true);
    final api = context.api;
    final dev = widget.devotional;
    final ok = await attempt(
      context,
      () => dev != null
          ? api.post('/student/devotionals/${dev['id']}/complete', {'journal': text.text.trim()})
          : api.post('/me/insights', {'body': text.text.trim(), 'date': widget.insights['today']}),
      done: 'Submitted. Your pastor can see it.',
    );
    if (ok) {
      text.clear();
      await widget.onSaved();
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final ins = widget.insights;
    final min = (ins['min_words'] as num?)?.toInt() ?? 30;
    if (ins['done_today'] == true) {
      final items = (ins['items'] as List?) ?? [];
      final latest = items.isEmpty ? null : items.first;
      return RCard(
        color: const Color(0xFFF6FDF8),
        border: const Color(0xFFC9ECD5),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            const Icon(Icons.check_circle, color: R.green),
            const SizedBox(width: 8),
            Text("TODAY'S INSIGHT IS IN", style: oswald(17, color: R.green)),
          ]),
          if (latest != null) ...[
            const SizedBox(height: 8),
            Text('${latest['body']}', style: inter(14, style: FontStyle.italic)),
          ],
          const SizedBox(height: 6),
          Text('${ins['total']} insights submitted', style: inter(12, color: R.muted)),
        ]),
      );
    }
    final ok = words >= min;
    return RCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('MY DAILY INSIGHT', style: oswald(17, color: R.purple)),
        const SizedBox(height: 4),
        Text("What you understood from today's devotional, in your own words. At least $min words.", style: inter(13, color: R.muted)),
        const SizedBox(height: 10),
        TextField(
          controller: text,
          minLines: 5,
          maxLines: 12,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(hintText: 'Today I understood that…'),
        ),
        const SizedBox(height: 8),
        Row(children: [
          Text('$words / $min words', style: inter(13, weight: 600, color: ok ? R.green : R.goldText)),
          const Spacer(),
          Text('Your pastor sees it', style: inter(13, color: R.muted)),
        ]),
        const SizedBox(height: 10),
        FilledButton(
          onPressed: ok && !busy ? _submit : null,
          child: Text(busy ? 'Submitting…' : (widget.devotional != null ? 'Mark as read and submit' : 'Submit insight')),
        ),
      ]),
    );
  }
}

import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';

/// Ruach brand colours, as on www.ruachschool.com.
class R {
  static const purple = Color(0xFF3B05A8);
  static const deep = Color(0xFF1D0459);
  static const ink = Color(0xFF1A1033);
  static const muted = Color(0xFF5B5570);
  static const ground = Color(0xFFF5F2FB);
  static const line = Color(0xFFE6E0F3);
  static const tint = Color(0xFFEFE9FB);
  static const gold = Color(0xFFD4B12A);
  static const goldText = Color(0xFF8A5A00);
  static const green = Color(0xFF15803D);
  static const greenFill = Color(0xFF16A34A);
  static const greenBg = Color(0xFFECFDF3);
  static const amber = Color(0xFFB45309);
  static const amberFill = Color(0xFFD97706);
  static const amberBg = Color(0xFFFFF4E5);
  static const red = Color(0xFFB91C1C);
  static const redFill = Color(0xFFDC2626);
  static const redBg = Color(0xFFFDECEC);

  static const headerGradient = LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [purple, deep]);
}

TextStyle oswald(double size, {Color color = R.ink, double weight = 600, double spacing = 0.3}) => TextStyle(
      fontFamily: 'Oswald',
      fontSize: size,
      color: color,
      height: 1.15,
      letterSpacing: spacing,
      fontVariations: [FontVariation('wght', weight)],
    );

TextStyle inter(double size, {Color color = R.ink, double weight = 400, double height = 1.45, FontStyle? style}) => TextStyle(
      fontFamily: 'Inter',
      fontSize: size,
      color: color,
      height: height,
      fontStyle: style,
      fontVariations: [FontVariation('wght', weight)],
    );

ThemeData ruachTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(seedColor: R.purple, primary: R.purple, surface: Colors.white),
    scaffoldBackgroundColor: R.ground,
    fontFamily: 'Inter',
  );
  return base.copyWith(
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: R.line, width: 1.5)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: R.line, width: 1.5)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: R.purple, width: 1.8)),
      hintStyle: inter(15, color: const Color(0xFF8C8799)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: R.purple,
        foregroundColor: Colors.white,
        disabledBackgroundColor: const Color(0xFFA99BD0),
        disabledForegroundColor: Colors.white,
        minimumSize: const Size.fromHeight(48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: inter(15, weight: 600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: R.purple,
        minimumSize: const Size.fromHeight(46),
        side: const BorderSide(color: R.purple, width: 1.5),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: inter(15, weight: 600),
      ),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}

/// Purple header used at the top of every screen.
class RHeader extends StatelessWidget implements PreferredSizeWidget {
  const RHeader({super.key, required this.title, this.subtitle, this.back = false, this.actions = const []});
  final String title;
  final String? subtitle;
  final bool back;
  final List<Widget> actions;
  @override
  Size get preferredSize => const Size.fromHeight(76);

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(gradient: R.headerGradient),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 10, 8, 12),
          child: Row(children: [
            if (back)
              IconButton(onPressed: () => Navigator.maybePop(context), tooltip: 'Back', icon: const Icon(Icons.arrow_back_ios_new, color: Colors.white, size: 22))
            else
              Padding(padding: const EdgeInsets.symmetric(horizontal: 8), child: Image.asset('assets/images/logo.png', width: 38, height: 38, semanticLabel: 'Ruach School')),
            const SizedBox(width: 4),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                Text(title.toUpperCase(), style: oswald(20, color: Colors.white), maxLines: 1, overflow: TextOverflow.ellipsis),
                if (subtitle != null) Text(subtitle!, style: inter(12, color: const Color(0xFFE7DEFA)), maxLines: 1, overflow: TextOverflow.ellipsis),
              ]),
            ),
            ...actions,
          ]),
        ),
      ),
    );
  }
}

class RCard extends StatelessWidget {
  const RCard({super.key, required this.child, this.padding = const EdgeInsets.all(16), this.color = Colors.white, this.border = R.line, this.onTap, this.gradient});
  final Widget child;
  final EdgeInsets padding;
  final Color color;
  final Color border;
  final VoidCallback? onTap;
  final Gradient? gradient;

  @override
  Widget build(BuildContext context) {
    final box = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: gradient == null ? color : null,
        gradient: gradient,
        borderRadius: BorderRadius.circular(18),
        border: gradient == null ? Border.all(color: border) : null,
      ),
      child: child,
    );
    if (onTap == null) return box;
    return Material(color: Colors.transparent, child: InkWell(borderRadius: BorderRadius.circular(18), onTap: onTap, child: box));
  }
}

class Label extends StatelessWidget {
  const Label(this.text, {super.key, this.color = R.goldText});
  final String text;
  final Color color;
  @override
  Widget build(BuildContext context) => Text(text.toUpperCase(), style: oswald(12, color: color, weight: 500, spacing: 1.6));
}

class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, this.fg = R.green, this.bg = R.greenBg});
  final String text;
  final Color fg, bg;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
        child: Text(text, style: inter(12, color: fg, weight: 700, height: 1.2)),
      );
}

class ProgressRow extends StatelessWidget {
  const ProgressRow({super.key, required this.label, required this.detail, required this.pct});
  final String label, detail;
  final num pct;
  @override
  Widget build(BuildContext context) {
    final p = (pct.clamp(0, 100)) / 100;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        Expanded(child: Text(label, style: inter(13, weight: 600))),
        Text('$detail · ', style: inter(13, color: R.muted)),
        Text('${pct.round()}%', style: inter(13, weight: 700)),
      ]),
      const SizedBox(height: 6),
      ClipRRect(
        borderRadius: BorderRadius.circular(4),
        child: LinearProgressIndicator(value: p.toDouble(), minHeight: 8, color: R.purple, backgroundColor: const Color(0xFFECE7F7)),
      ),
    ]);
  }
}

class Initials extends StatelessWidget {
  const Initials(this.name, {super.key, this.size = 42, this.dark = false});
  final String name;
  final double size;
  final bool dark;
  @override
  Widget build(BuildContext context) {
    final parts = name.replaceFirst(RegExp(r'^(Pastor|Minister|Fr\.)\s+'), '').split(' ').where((p) => p.isNotEmpty).toList();
    final ini = parts.take(2).map((p) => p[0]).join().toUpperCase();
    return CircleAvatar(
      radius: size / 2,
      backgroundColor: dark ? R.purple : R.tint,
      child: Text(ini, style: inter(size * .36, color: dark ? Colors.white : R.purple, weight: 700, height: 1)),
    );
  }
}

/// Loads data, shows a spinner, an error with Try again, and pull-to-refresh.
class Loader<T> extends StatefulWidget {
  const Loader({super.key, required this.load, required this.builder});
  final Future<T> Function() load;
  final Widget Function(BuildContext context, T data, Future<void> Function() reload) builder;
  @override
  State<Loader<T>> createState() => _LoaderState<T>();
}

class _LoaderState<T> extends State<Loader<T>> {
  T? data;
  Object? error;
  bool loading = true;

  @override
  void initState() {
    super.initState();
    reload();
  }

  Future<void> reload() async {
    setState(() {
      loading = data == null;
      error = null;
    });
    try {
      final d = await widget.load();
      if (mounted) setState(() => data = d);
    } catch (e) {
      if (mounted) setState(() => error = e);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (data == null && loading) return const Center(child: CircularProgressIndicator(color: R.purple));
    if (data == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.wifi_off_rounded, size: 40, color: R.muted),
            const SizedBox(height: 12),
            Text('$error', textAlign: TextAlign.center, style: inter(15, color: R.muted)),
            const SizedBox(height: 16),
            SizedBox(width: 180, child: FilledButton(onPressed: reload, child: const Text('Try again'))),
          ]),
        ),
      );
    }
    return RefreshIndicator(color: R.purple, onRefresh: reload, child: widget.builder(context, data as T, reload));
  }
}

/// Standard scrolling page body with 16 px padding and 14 px gaps.
class Body extends StatelessWidget {
  const Body({super.key, required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => ListView.separated(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        itemCount: children.length,
        separatorBuilder: (_, _) => const SizedBox(height: 14),
        itemBuilder: (_, i) => children[i],
      );
}

void toast(BuildContext context, String msg, {bool error = false}) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
    content: Text(msg),
    backgroundColor: error ? R.red : R.ink,
  ));
}

/// Runs an API action, shows its error as a toast. Returns true on success.
Future<bool> attempt(BuildContext context, Future<void> Function() fn, {String? done}) async {
  try {
    await fn();
    if (done != null && context.mounted) toast(context, done);
    return true;
  } on ApiError catch (e) {
    if (context.mounted) toast(context, e.message, error: true);
  } catch (e) {
    if (context.mounted) toast(context, 'Something went wrong. Please try again.', error: true);
  }
  return false;
}

/// Phone numbers stored as 080… become 234… for WhatsApp and tel: links.
String intlPhone(String phone) {
  var p = phone.replaceAll(RegExp(r'[^0-9+]'), '');
  if (p.startsWith('+')) return p.substring(1);
  if (p.startsWith('0')) return '234${p.substring(1)}';
  return p;
}

Future<void> openUrl(String url) => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
Future<void> call(String phone) => launchUrl(Uri.parse('tel:+${intlPhone(phone)}'));
Future<void> whatsapp(String phone, [String text = '']) =>
    openUrl('https://wa.me/${intlPhone(phone)}${text.isEmpty ? '' : '?text=${Uri.encodeComponent(text)}'}');
Future<void> openSite(String path) => openUrl('$siteUrl$path');

class ContactButtons extends StatelessWidget {
  const ContactButtons({super.key, required this.phone, this.message = ''});
  final String? phone;
  final String message;
  @override
  Widget build(BuildContext context) {
    final p = phone;
    if (p == null || p.isEmpty) return Text('No phone number on file', style: inter(13, color: R.muted));
    return Row(children: [
      Expanded(
        child: OutlinedButton.icon(
          onPressed: () => call(p),
          icon: const Icon(Icons.call_outlined, size: 18),
          label: const Text('Call'),
          style: OutlinedButton.styleFrom(side: const BorderSide(color: R.line), backgroundColor: Colors.white),
        ),
      ),
      const SizedBox(width: 10),
      Expanded(
        child: FilledButton.icon(
          onPressed: () => whatsapp(p, message),
          icon: const Icon(Icons.chat_outlined, size: 18),
          label: const Text('WhatsApp'),
          style: FilledButton.styleFrom(backgroundColor: R.greenFill, minimumSize: const Size.fromHeight(46)),
        ),
      ),
    ]);
  }
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const _monthsLong = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const _days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/// "2026-12-19" → that date. Full timestamps ("2026-12-18T23:00:00Z") are read in
/// Nigerian time (UTC+1), so midnight in Uyo is not shown as the day before.
DateTime? ymd(String? s) {
  if (s == null || s.length < 10) return null;
  if (s.length > 10 && s.contains('T')) {
    final t = DateTime.tryParse(s);
    if (t != null) {
      final lagos = t.toUtc().add(const Duration(hours: 1));
      return DateTime(lagos.year, lagos.month, lagos.day);
    }
  }
  return DateTime.tryParse(s.substring(0, 10));
}

String shortDate(String? s) {
  final d = ymd(s);
  return d == null ? '' : '${_days[d.weekday - 1].substring(0, 3)} ${d.day} ${_months[d.month - 1]}';
}

String longDate(String? s) {
  final d = ymd(s);
  return d == null ? '' : '${_days[d.weekday - 1]} ${d.day} ${_monthsLong[d.month - 1]}';
}

String monthShort(DateTime d) => _months[d.month - 1].toUpperCase();
String weekday(DateTime d) => _days[d.weekday - 1];

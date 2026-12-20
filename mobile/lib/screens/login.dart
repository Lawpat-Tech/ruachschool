import 'package:material_ui/material_ui.dart';

import '../session.dart';
import '../ui.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final email = TextEditingController();
  final code = TextEditingController();
  final password = TextEditingController();
  bool usePassword = false;
  bool codeSent = false;
  bool busy = false;
  String? error;

  Future<void> _run(Future<void> Function() fn) async {
    FocusScope.of(context).unfocus();
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await fn();
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.session;
    return Scaffold(
      backgroundColor: R.ground,
      body: SingleChildScrollView(
        child: Column(children: [
          Container(
            width: double.infinity,
            padding: EdgeInsets.fromLTRB(24, MediaQuery.of(context).padding.top + 48, 24, 70),
            decoration: const BoxDecoration(
              gradient: RadialGradient(center: Alignment(0, -0.6), radius: 1.2, colors: [Color(0xFF4A12C4), R.purple, R.deep]),
            ),
            child: Column(children: [
              Image.asset('assets/images/logo.png', width: 96, height: 96, semanticLabel: 'Ruach School logo'),
              const SizedBox(height: 12),
              Text('RUACH SCHOOL', style: oswald(30, color: Colors.white, weight: 700)),
              const SizedBox(height: 4),
              Text('OF SUPERNATURAL ENCOUNTERS', style: inter(12, color: R.gold, weight: 600).copyWith(letterSpacing: 2)),
            ]),
          ),
          Transform.translate(
            offset: const Offset(0, -40),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Container(
                padding: const EdgeInsets.all(22),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: R.line),
                  boxShadow: const [BoxShadow(color: Color(0x2E1D0459), blurRadius: 40, offset: Offset(0, 16))],
                ),
                child: AutofillGroup(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Text('SIGN IN', style: oswald(26, color: R.purple, weight: 700)),
                    const SizedBox(height: 14),
                    SegmentedButton<bool>(
                      segments: const [
                        ButtonSegment(value: false, label: Text('Email code')),
                        ButtonSegment(value: true, label: Text('Password')),
                      ],
                      selected: {usePassword},
                      showSelectedIcon: false,
                      onSelectionChanged: (v) => setState(() {
                        usePassword = v.first;
                        error = null;
                      }),
                    ),
                    const SizedBox(height: 16),
                    if (!usePassword && !codeSent) ...[
                      Text("Enter the email you registered with. We'll send you a 6-digit code.", style: inter(14, color: R.muted)),
                      const SizedBox(height: 12),
                      _field('Email', email, TextInputType.emailAddress, [AutofillHints.email]),
                      const SizedBox(height: 14),
                      FilledButton(
                        onPressed: busy ? null : () => _run(() async {
                          await s.requestCode(email.text);
                          setState(() => codeSent = true);
                        }),
                        child: Text(busy ? 'Sending…' : 'Send me a code'),
                      ),
                    ],
                    if (!usePassword && codeSent) ...[
                      Text.rich(TextSpan(style: inter(14, color: R.muted), children: [
                        const TextSpan(text: 'We sent a code to '),
                        TextSpan(text: email.text.trim(), style: inter(14, weight: 700)),
                        const TextSpan(text: '. Type it below.'),
                      ])),
                      const SizedBox(height: 12),
                      TextField(
                        controller: code,
                        keyboardType: TextInputType.number,
                        maxLength: 6,
                        textAlign: TextAlign.center,
                        autofillHints: const [AutofillHints.oneTimeCode],
                        style: inter(26, weight: 700).copyWith(letterSpacing: 10),
                        decoration: const InputDecoration(counterText: '', hintText: '••••••', labelText: '6-digit code'),
                      ),
                      const SizedBox(height: 14),
                      FilledButton(
                        onPressed: busy ? null : () => _run(() => s.verifyCode(email.text, code.text)),
                        child: Text(busy ? 'Checking…' : 'Verify and sign in'),
                      ),
                      TextButton(onPressed: () => setState(() => codeSent = false), child: const Text('Use another email')),
                    ],
                    if (usePassword) ...[
                      _field('Email', email, TextInputType.emailAddress, [AutofillHints.email]),
                      const SizedBox(height: 12),
                      TextField(
                        controller: password,
                        obscureText: true,
                        autofillHints: const [AutofillHints.password],
                        decoration: const InputDecoration(labelText: 'Password'),
                        onSubmitted: (_) => _run(() => s.login(email.text, password.text)),
                      ),
                      const SizedBox(height: 14),
                      FilledButton(
                        onPressed: busy ? null : () => _run(() => s.login(email.text, password.text)),
                        child: Text(busy ? 'Signing in…' : 'Sign in'),
                      ),
                    ],
                    if (error != null) ...[
                      const SizedBox(height: 12),
                      Text(error!, style: inter(14, color: R.red, weight: 600)),
                    ],
                  ]),
                ),
              ),
            ),
          ),
          Transform.translate(
            offset: const Offset(0, -24),
            child: Column(children: [
              Text('Pastors and ministers: use Password.', style: inter(14, color: R.muted)),
              TextButton(onPressed: () => openSite('/register'), child: const Text('Not a student yet? Apply now')),
            ]),
          ),
        ]),
      ),
    );
  }

  Widget _field(String label, TextEditingController c, TextInputType type, List<String> hints) => TextField(
        controller: c,
        keyboardType: type,
        autofillHints: hints,
        autocorrect: false,
        decoration: InputDecoration(labelText: label),
      );
}

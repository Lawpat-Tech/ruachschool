import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import 'screens/login.dart';
import 'screens/pastor/shell.dart';
import 'screens/student/shell.dart';
import 'session.dart';
import 'ui.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.light);
  final session = Session()..restore();
  runApp(RuachApp(session: session));
}

class RuachApp extends StatelessWidget {
  const RuachApp({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return SessionScope(
      session: session,
      child: MaterialApp(
        title: 'Ruach School',
        debugShowCheckedModeBanner: false,
        theme: ruachTheme(),
        home: const _Gate(),
      ),
    );
  }
}

/// Sends each person to their own app: pastors to the pastor screens, students to the student portal.
class _Gate extends StatelessWidget {
  const _Gate();

  @override
  Widget build(BuildContext context) {
    final s = SessionScope.of(context);
    if (!s.ready) {
      return Scaffold(
        backgroundColor: R.deep,
        body: Center(child: Image.asset('assets/images/logo.png', width: 110, height: 110)),
      );
    }
    if (!s.signedIn) return const LoginScreen();
    if (s.isPastor) return const PastorShell();
    if (s.isStudent) return const StudentShell();
    return const _WebOnly();
  }
}

class _WebOnly extends StatelessWidget {
  const _WebOnly();
  @override
  Widget build(BuildContext context) {
    final s = SessionScope.of(context);
    return Scaffold(
      appBar: RHeader(title: 'Hello, ${s.firstName}'),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Text('Your account is managed on the website', style: oswald(22, color: R.purple), textAlign: TextAlign.center),
          const SizedBox(height: 10),
          Text('The app is for students and group pastors. Office and admin work is done on www.ruachschool.com.',
              style: inter(15, color: R.muted), textAlign: TextAlign.center),
          const SizedBox(height: 20),
          FilledButton(onPressed: () => openSite('/login'), child: const Text('Open the website')),
          const SizedBox(height: 10),
          TextButton(onPressed: s.logout, child: const Text('Sign out')),
        ]),
      ),
    );
  }
}

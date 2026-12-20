import 'package:material_ui/material_ui.dart';

import '../../ui.dart';
import 'home.dart';
import 'reasons.dart';
import 'register.dart';
import 'students.dart';

/// Pastor app: four tabs, as in the approved design.
class PastorShell extends StatefulWidget {
  const PastorShell({super.key});
  static void goTo(BuildContext context, int tab) => context.findAncestorStateOfType<_PastorShellState>()?.go(tab);
  @override
  State<PastorShell> createState() => _PastorShellState();
}

class _PastorShellState extends State<PastorShell> {
  int tab = 0;
  final _keys = List.generate(4, (_) => UniqueKey());
  void go(int t) => setState(() {
        // Coming back to a tab reloads it, so counts are fresh after work elsewhere.
        _keys[t] = UniqueKey();
        tab = t;
      });

  @override
  Widget build(BuildContext context) {
    final pages = [PastorHome(key: _keys[0]), RegisterScreen(key: _keys[1]), ReasonsScreen(key: _keys[2]), StudentsScreen(key: _keys[3])];
    return Scaffold(
      body: IndexedStack(index: tab, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: go,
        backgroundColor: Colors.white,
        indicatorColor: R.tint,
        surfaceTintColor: Colors.white,
        labelTextStyle: WidgetStateProperty.resolveWith((s) => inter(11, color: s.contains(WidgetState.selected) ? R.purple : const Color(0xFF6B6580), weight: 600, height: 1.2)),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded, color: R.purple), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.fact_check_outlined), selectedIcon: Icon(Icons.fact_check_rounded, color: R.purple), label: 'Register'),
          NavigationDestination(icon: Icon(Icons.chat_bubble_outline), selectedIcon: Icon(Icons.chat_bubble_rounded, color: R.purple), label: 'Reasons'),
          NavigationDestination(icon: Icon(Icons.people_outline), selectedIcon: Icon(Icons.people_rounded, color: R.purple), label: 'Students'),
        ],
      ),
    );
  }
}

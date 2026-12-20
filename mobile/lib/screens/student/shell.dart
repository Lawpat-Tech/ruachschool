import 'package:material_ui/material_ui.dart';

import '../../ui.dart';
import 'attendance.dart';
import 'devotional.dart';
import 'group.dart';
import 'home.dart';
import 'more.dart';

/// Student app: five tabs, as in the approved design.
class StudentShell extends StatefulWidget {
  const StudentShell({super.key});
  static void goTo(BuildContext context, int tab) => context.findAncestorStateOfType<_StudentShellState>()?.go(tab);
  @override
  State<StudentShell> createState() => _StudentShellState();
}

class _StudentShellState extends State<StudentShell> {
  int tab = 0;
  final _keys = List.generate(5, (_) => UniqueKey());
  void go(int t) => setState(() {
        if (t == tab) _keys[t] = UniqueKey();
        tab = t;
      });

  @override
  Widget build(BuildContext context) {
    final pages = [
      StudentHome(key: _keys[0]),
      CovenantScreen(key: _keys[1]),
      AttendanceScreen(key: _keys[2]),
      GroupScreen(key: _keys[3]),
      MoreScreen(key: _keys[4]),
    ];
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
          NavigationDestination(icon: Icon(Icons.menu_book_outlined), selectedIcon: Icon(Icons.menu_book_rounded, color: R.purple), label: 'Covenant'),
          NavigationDestination(icon: Icon(Icons.calendar_month_outlined), selectedIcon: Icon(Icons.calendar_month_rounded, color: R.purple), label: 'Attendance'),
          NavigationDestination(icon: Icon(Icons.groups_outlined), selectedIcon: Icon(Icons.groups_rounded, color: R.purple), label: 'Group'),
          NavigationDestination(icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view_rounded, color: R.purple), label: 'More'),
        ],
      ),
    );
  }
}

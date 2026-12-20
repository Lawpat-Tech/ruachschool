import 'package:flutter/widgets.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'api.dart';

/// Who is signed in. Holds the token (kept in the phone's secure storage) and the profile.
class Session extends ChangeNotifier {
  static const _store = FlutterSecureStorage();
  final api = Api(null);
  Json? user;
  bool ready = false;

  Session() {
    api.onUnauthorized = () {
      if (user != null) _clear();
    };
  }

  List<String> get roles => ((user?['roles'] as List?) ?? []).cast<String>();
  List<String> get permissions => ((user?['permissions'] as List?) ?? []).cast<String>();
  bool get signedIn => user != null;
  bool get isPastor =>
      permissions.contains('students.view_assigned') || permissions.contains('students.view_all');
  bool get isStudent => roles.contains('student');
  String get firstName {
    final n = (user?['name'] as String? ?? '').replaceFirst(RegExp(r'^(Pastor|Minister|Fr\.|Rev\.)\s+'), '');
    return n.split(' ').first;
  }

  Future<void> restore() async {
    final t = await _store.read(key: 'token');
    if (t != null) {
      api.token = t;
      try {
        user = await api.get('/auth/me');
      } catch (_) {
        // Offline or token expired: stay on the sign-in screen only if the token is bad.
        if (user == null) api.token = null;
      }
    }
    ready = true;
    notifyListeners();
  }

  Future<void> _issue(Json res) async {
    final t = res['token'] as String;
    api.token = t;
    await _store.write(key: 'token', value: t);
    user = res['user'];
    notifyListeners();
  }

  Future<void> requestCode(String email) => api.post('/auth/otp/request', {'email': email.trim()});

  Future<void> verifyCode(String email, String code) async =>
      _issue(await api.post('/auth/otp/verify', {'email': email.trim(), 'code': code.trim()}));

  Future<void> login(String email, String password) async =>
      _issue(await api.post('/auth/login', {'email': email.trim(), 'password': password}));

  Future<void> refreshUser() async {
    user = await api.get('/auth/me');
    notifyListeners();
  }

  Future<void> logout() async {
    try {
      await api.post('/auth/logout');
    } catch (_) {}
    _clear();
  }

  void _clear() {
    user = null;
    api.token = null;
    _store.delete(key: 'token');
    notifyListeners();
  }
}

class SessionScope extends InheritedNotifier<Session> {
  const SessionScope({super.key, required Session session, required super.child}) : super(notifier: session);
  static Session of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<SessionScope>()!.notifier!;
  static Session read(BuildContext context) => context.getInheritedWidgetOfExactType<SessionScope>()!.notifier!;
}

extension SessionX on BuildContext {
  Session get session => SessionScope.read(this);
  Api get api => SessionScope.read(this).api;
}

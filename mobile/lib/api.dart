import 'dart:convert';

import 'package:http/http.dart' as http;

/// The same API the website uses. Override for local testing with
/// `--dart-define=API_URL=http://10.0.2.2:8000/api` (Android emulator) or
/// `--dart-define=API_URL=http://localhost:8000/api`.
const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'https://www.ruachschool.com/api');

/// The website, for the parts of the portal the app opens in the browser.
const siteUrl = String.fromEnvironment('SITE_URL', defaultValue: 'https://www.ruachschool.com');

class ApiError implements Exception {
  ApiError(this.message, [this.status = 0]);
  final String message;
  final int status;
  @override
  String toString() => message;
}

typedef Json = Map<String, dynamic>;

class Api {
  Api(this._token);
  String? _token;
  void Function()? onUnauthorized;

  set token(String? t) => _token = t;

  Map<String, String> get _headers => {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  Future<dynamic> get(String path) => _send('GET', path);
  Future<dynamic> post(String path, [Object? body]) => _send('POST', path, body);
  Future<dynamic> patch(String path, [Object? body]) => _send('PATCH', path, body);

  Future<dynamic> _send(String method, String path, [Object? body]) async {
    final uri = Uri.parse('$apiUrl$path');
    final req = http.Request(method, uri)..headers.addAll(_headers);
    if (body != null) req.body = jsonEncode(body);
    late http.Response res;
    try {
      res = await http.Response.fromStream(await req.send().timeout(const Duration(seconds: 30)));
    } catch (_) {
      throw ApiError('Could not reach Ruach School. Check your internet connection and try again.');
    }
    final text = res.body;
    dynamic data;
    try {
      data = text.isEmpty ? null : jsonDecode(text);
    } catch (_) {
      data = null;
    }
    if (res.statusCode == 401) {
      onUnauthorized?.call();
      throw ApiError('Please sign in again.', 401);
    }
    if (res.statusCode >= 400) {
      var msg = 'Something went wrong (${res.statusCode}). Please try again.';
      if (data is Map) {
        final errors = data['errors'];
        if (errors is Map && errors.isNotEmpty) {
          final first = errors.values.first;
          msg = first is List && first.isNotEmpty ? '${first.first}' : '$first';
        } else if (data['message'] is String && (data['message'] as String).isNotEmpty) {
          msg = data['message'];
        }
      }
      throw ApiError(msg, res.statusCode);
    }
    return data;
  }
}

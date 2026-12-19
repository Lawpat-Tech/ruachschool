<?php

namespace App\Http\Middleware;

use App\Support\Feature;
use Closure;
use Illuminate\Http\Request;

/** route middleware: feature:quizzes  (any of several: feature:quizzes,pastor_quizzes requires all) */
class EnsureFeature
{
    public function handle(Request $request, Closure $next, string ...$keys)
    {
        foreach ($keys as $k) {
            abort_unless(Feature::on($k), 403, 'This feature is turned off by the administrator.');
        }
        return $next($request);
    }
}

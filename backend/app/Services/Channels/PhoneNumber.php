<?php

namespace App\Services\Channels;

class PhoneNumber
{
    /** E.164-ish: keeps "+" and digits; Nigerian local numbers (0803…) become +234803… */
    public static function normalize(?string $n): ?string
    {
        if (! $n) return null;
        $d = preg_replace('/[^\d+]/', '', $n);
        if (str_starts_with($d, '00')) $d = '+'.substr($d, 2);
        if (preg_match('/^0\d{10}$/', $d)) $d = '+234'.substr($d, 1);
        if (! str_starts_with($d, '+')) $d = '+'.$d;
        return strlen($d) >= 9 ? $d : null;
    }
}

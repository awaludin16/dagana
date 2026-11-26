<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Transaksi dan undangan anggota hanya untuk akun dengan email terverifikasi.
 * Self-register (Owner) memverifikasi lewat tautan email; akun yang dibuat Owner
 * otomatis terverifikasi (keputusan email 2026-11-18, direvisi 2026-11-26).
 */
class EnsureEmailVerified
{
    public function handle(Request $request, Closure $next, string $action = 'melakukan transaksi'): Response
    {
        self::assertVerified($request->user(), $action);

        return $next($request);
    }

    public static function assertVerified(?User $user, string $action = 'melakukan transaksi'): void
    {
        if ($user && ! $user->hasVerifiedEmail()) {
            throw new AuthorizationException("Verifikasi email sebelum {$action}. Buka tautan verifikasi yang dikirim ke email Anda.");
        }
    }
}

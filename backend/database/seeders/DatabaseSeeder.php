<?php

namespace Database\Seeders;

use App\Models\Camp;
use App\Models\Cohort;
use App\Models\Community;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class DatabaseSeeder extends Seeder
{
    public const PERMISSIONS = [
        'dashboard.admin', 'registrations.view', 'registrations.manage', 'users.view', 'users.manage', 'roles.manage',
        'students.view_all', 'students.view_assigned', 'students.promote', 'content.manage',
        'testimonies.moderate', 'community.moderate', 'settings.manage', 'site_updates.manage',
        'junior.view', 'junior.manage', 'involvement.manage', 'messages.send_all', 'messages.send_group', 'giving.manage',
    ];

    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        foreach (self::PERMISSIONS as $p) Permission::findOrCreate($p, 'web');

        $roles = [
            'super_admin' => self::PERMISSIONS, // also bypasses every check via Gate::before
            'chancellor' => ['dashboard.admin', 'registrations.view', 'registrations.manage', 'users.view', 'users.manage',
                'students.view_all', 'students.view_assigned', 'students.promote', 'content.manage', 'testimonies.moderate', 'community.moderate',
                'junior.view', 'junior.manage', 'involvement.manage', 'messages.send_all', 'messages.send_group', 'giving.manage'],
            'admin' => ['dashboard.admin', 'registrations.view', 'registrations.manage', 'users.view', 'students.view_all',
                'content.manage', 'testimonies.moderate', 'junior.view', 'junior.manage', 'involvement.manage', 'messages.send_all', 'messages.send_group', 'giving.manage'],
            'pastor' => ['students.view_assigned', 'students.promote', 'community.moderate', 'messages.send_group'],
            'junior_minister' => ['junior.view'], // Ruach Junior ministers (children 9–20)
            'student' => [],
        ];
        foreach ($roles as $name => $perms) Role::findOrCreate($name, 'web')->syncPermissions($perms);

        foreach ([
            ['Alpha Camp', 'alpha', 1, 1, 3, 'Held in month 3. Encounter Christ, consecration and the altar of daily covenant time.'],
            ['Kratos Camp', 'kratos', 2, 2, 5, 'Held in month 5. Kratos — dominion power: submission, transformation and spiritual authority.'],
            ['Camp 3', 'camp-3', 3, 3, null, 'The mantle: impartation and power to dominate. (Set this camp\'s name and month in Admin → Cohorts & camps.)'],
        ] as [$n, $s, $pos, $lvl, $month, $d]) {
            // Alpha: Thursday–Saturday; Kratos (and the third camp until set): Friday–Saturday. Morning and evening sessions each day.
            Camp::firstOrCreate(['slug' => $s], ['name' => $n, 'position' => $pos, 'level' => $lvl, 'month' => $month, 'description' => $d,
                'days' => $s === 'alpha' ? 3 : 2, 'first_day' => $s === 'alpha' ? 'thursday' : 'friday']);
        }

        $cohort = Cohort::firstOrCreate(['name' => '2027 First Cohort'],
            ['starts_on' => '2027-01-09', 'ends_on' => '2027-07-03', 'is_active' => true, 'registration_open' => true]);

        Community::firstOrCreate(['slug' => 'fellows'], ['name' => 'Ruach Fellows', 'alumni_only' => true,
            'description' => 'The community of Ruach Fellows — graduates of Ruach School. Meet and greet, share testimonies and what it means to walk with God.']);
        Community::firstOrCreate(['slug' => 'cohort-'.$cohort->id], ['name' => "{$cohort->name} Community", 'cohort_id' => $cohort->id,
            'description' => "Fellowship for students of {$cohort->name}."]);

        // On a live server, refuse the example login: the Super Admin must be set in .env.
        if (app()->environment('production')) {
            $e = (string) env('SUPER_ADMIN_EMAIL'); $p = (string) env('SUPER_ADMIN_PASSWORD');
            if ($e === '' || str_ends_with($e, '.test') || strlen($p) < 12 || $p === 'ChangeMe!2026') {
                throw new \RuntimeException('Set SUPER_ADMIN_EMAIL (a real address) and SUPER_ADMIN_PASSWORD (12+ characters, not the example) in .env first.');
            }
        }
        $admin = User::firstOrCreate(['email' => strtolower(env('SUPER_ADMIN_EMAIL', 'superadmin@ruachschool.test'))], [
            'name' => 'Super Admin',
            'password' => Hash::make(env('SUPER_ADMIN_PASSWORD', 'ChangeMe!2026')),
            'status' => 'active',
        ]);
        $admin->assignRole('super_admin');

        if (! app()->environment('production') && (app()->environment('local') || env('SEED_DEMO'))) $this->call(DemoSeeder::class);
    }
}

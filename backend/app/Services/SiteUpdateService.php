<?php

namespace App\Services;

use App\Models\SiteUpdate;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;
use RuntimeException;
use ZipArchive;

/**
 * Applies a website update shipped as a .zip and makes it reversible.
 *
 * Before extracting, every file the zip would overwrite is copied into a backup
 * zip and every file it would *add* is recorded. Rollback restores the backed-up
 * files and deletes the added ones. Only the most recent applied update can be
 * rolled back, so updates unwind in order (like a stack).
 */
class SiteUpdateService
{
    /** Paths (relative to target) an update may never touch. */
    private const PROTECTED = ['.env', '.env.production', '.git/', 'storage/', 'node_modules/', 'vendor/'];

    public function target(): string
    {
        $path = config('ruach.updates.target_path');
        if (! $path || ! is_dir($path)) throw new RuntimeException("Update target folder does not exist: $path");
        return rtrim(realpath($path), '/');
    }

    private function dir(string $sub = ''): string
    {
        $d = storage_path('app/site-updates'.($sub ? "/$sub" : ''));
        File::ensureDirectoryExists($d);
        return $d;
    }

    public function chunkDir(SiteUpdate $u): string { return $this->dir("chunks/{$u->upload_id}"); }

    public function storeChunk(SiteUpdate $u, int $index, string $tmpPath): void
    {
        if ($index < 0 || $index >= $u->total_chunks) throw new RuntimeException('Invalid chunk index.');
        $dest = $this->chunkDir($u)."/$index.part";
        move_uploaded_file($tmpPath, $dest) || rename($tmpPath, $dest);
        $u->update(['received_chunks' => count(glob($this->chunkDir($u).'/*.part'))]);
    }

    public function assemble(SiteUpdate $u): void
    {
        $zipPath = $this->dir('packages')."/{$u->upload_id}.zip";
        $out = fopen($zipPath, 'wb');
        for ($i = 0; $i < $u->total_chunks; $i++) {
            $part = $this->chunkDir($u)."/$i.part";
            if (! is_file($part)) { fclose($out); throw new RuntimeException("Missing chunk $i."); }
            $in = fopen($part, 'rb'); stream_copy_to_stream($in, $out); fclose($in);
        }
        fclose($out);
        File::deleteDirectory($this->chunkDir($u));

        $zip = new ZipArchive();
        if ($zip->open($zipPath) !== true) { @unlink($zipPath); throw new RuntimeException('The uploaded file is not a valid zip archive.'); }
        $entries = $this->entries($zip);
        $zip->close();

        $u->update(['zip_path' => $zipPath, 'status' => 'uploaded', 'size' => filesize($zipPath),
            'log' => 'Package contains '.count($entries).' file(s).']);
    }

    /** Validated list of file entries: rejects zip-slip, absolute and protected paths. */
    private function entries(ZipArchive $zip): array
    {
        $files = [];
        $strip = $this->commonRoot($zip);
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if (str_ends_with($name, '/') || str_starts_with($name, '__MACOSX/') || basename($name) === '.DS_Store') continue;
            $rel = $strip ? substr($name, strlen($strip)) : $name;
            $rel = str_replace('\\', '/', $rel);
            if ($rel === '' || str_starts_with($rel, '/') || preg_match('#(^|/)\.\.(/|$)#', $rel) || str_contains($rel, ':')) {
                throw new RuntimeException("Unsafe path in zip: $name");
            }
            foreach (self::PROTECTED as $p) {
                if ($rel === rtrim($p, '/') || str_starts_with($rel, $p)) throw new RuntimeException("Update may not modify protected path: $rel");
            }
            $files[$i] = $rel;
        }
        if (! $files) throw new RuntimeException('The zip archive is empty.');
        return $files;
    }

    /** If every entry sits inside one top folder (e.g. "site/"), strip it. */
    private function commonRoot(ZipArchive $zip): string
    {
        $root = null;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if (str_starts_with($name, '__MACOSX/')) continue;
            $first = explode('/', $name, 2);
            if (count($first) < 2) return '';
            if ($root === null) $root = $first[0];
            elseif ($root !== $first[0]) return '';
        }
        return $root ? "$root/" : '';
    }

    public function apply(SiteUpdate $u): void
    {
        if ($u->status !== 'uploaded' && $u->status !== 'rolled_back') throw new RuntimeException("Update cannot be applied from status '{$u->status}'.");
        if (SiteUpdate::where('status', 'applying')->exists()) throw new RuntimeException('Another update is being applied.');

        $target = $this->target();
        $zip = new ZipArchive();
        if ($zip->open($u->zip_path) !== true) throw new RuntimeException('Cannot open update package.');
        $entries = $this->entries($zip);

        $u->update(['status' => 'applying']);
        $backupPath = $this->dir('backups')."/{$u->upload_id}-".now()->format('YmdHis').'.zip';
        $backup = new ZipArchive();
        $backup->open($backupPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $changed = ['replaced' => [], 'added' => []];
        $log = ["Applying to $target"];

        try {
            foreach ($entries as $rel) {
                $abs = "$target/$rel";
                if (is_file($abs)) { $backup->addFile($abs, $rel); $changed['replaced'][] = $rel; }
                else $changed['added'][] = $rel;
            }
            $backup->addFromString('.ruach-manifest.json', json_encode($changed));
            $backup->close(); // flush backup to disk BEFORE touching the site

            foreach ($entries as $i => $rel) {
                $abs = "$target/$rel";
                File::ensureDirectoryExists(dirname($abs));
                $tmp = $abs.'.ruach-tmp';
                if (file_put_contents($tmp, $zip->getStream($zip->getNameIndex($i))) === false) throw new RuntimeException("Could not write $rel");
                rename($tmp, $abs);
            }
            $zip->close();
            $log[] = count($changed['replaced']).' replaced, '.count($changed['added']).' added.';
            $log[] = $this->postCommand();

            $u->update(['status' => 'applied', 'backup_path' => $backupPath, 'changed_files' => $changed,
                'applied_at' => now(), 'rolled_back_at' => null, 'log' => implode("\n", array_filter($log))]);
        } catch (\Throwable $e) {
            // Undo partial writes using the backup we just made.
            @$zip->close();
            if (is_file($backupPath)) $this->restore($backupPath, $changed, $target);
            $u->update(['status' => 'failed', 'log' => implode("\n", $log)."\nFAILED: ".$e->getMessage()."\nSite restored to previous state."]);
            throw $e;
        }
    }

    public function rollback(SiteUpdate $u): void
    {
        if ($u->status !== 'applied') throw new RuntimeException('Only an applied update can be rolled back.');
        $latest = SiteUpdate::where('status', 'applied')->latest('applied_at')->first();
        if ($latest && $latest->id !== $u->id) throw new RuntimeException("Roll back the newer update \"{$latest->label}\" first.");

        $this->restore($u->backup_path, $u->changed_files ?? [], $this->target());
        $log = $u->log."\nRolled back at ".now()->toDateTimeString().'.';
        $log .= "\n".$this->postCommand();
        $u->update(['status' => 'rolled_back', 'rolled_back_at' => now(), 'log' => $log]);
    }

    private function restore(string $backupPath, array $changed, string $target): void
    {
        foreach ($changed['added'] ?? [] as $rel) @unlink("$target/$rel");
        $zip = new ZipArchive();
        if ($zip->open($backupPath) !== true) throw new RuntimeException('Backup archive is missing or corrupt.');
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $rel = $zip->getNameIndex($i);
            if ($rel === '.ruach-manifest.json') continue;
            File::ensureDirectoryExists(dirname("$target/$rel"));
            file_put_contents("$target/$rel", $zip->getStream($rel));
        }
        $zip->close();
    }

    /** Optional command after apply/rollback, e.g. "pm2 restart ruach-frontend". */
    private function postCommand(): ?string
    {
        $cmd = config('ruach.updates.post_command');
        if (! $cmd) return null;
        $r = Process::path($this->target())->timeout(600)->run($cmd);
        return "Post command `$cmd` exited {$r->exitCode()}: ".Str::limit(trim($r->output().$r->errorOutput()), 2000);
    }
}

<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteUpdate;
use App\Services\SiteUpdateService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Chunked zip upload (so the browser can show a progress bar and large files
 * survive PHP limits), then apply / rollback.
 */
class SiteUpdateController extends Controller
{
    public function index(SiteUpdateService $svc)
    {
        return [
            'target' => rescue(fn () => $svc->target(), null, false),
            'chunk_size' => config('ruach.updates.chunk_size'),
            'updates' => SiteUpdate::with('uploader:id,name')->latest()->limit(50)->get(),
        ];
    }

    public function init(Request $r)
    {
        $max = config('ruach.updates.max_size');
        $data = $r->validate([
            'label' => 'required|string|max:120',
            'file_name' => ['required', 'string', 'max:200', 'regex:/\.zip$/i'],
            'size' => "required|integer|min:1|max:$max",
        ]);
        return SiteUpdate::create([
            'upload_id' => (string) Str::uuid(), 'label' => $data['label'], 'original_name' => $data['file_name'],
            'size' => $data['size'], 'total_chunks' => (int) ceil($data['size'] / config('ruach.updates.chunk_size')),
            'uploaded_by' => $r->user()->id,
        ]);
    }

    public function chunk(Request $r, SiteUpdate $update, SiteUpdateService $svc)
    {
        abort_unless($update->status === 'uploading', 422, 'Upload already finished.');
        $r->validate(['index' => 'required|integer|min:0', 'chunk' => 'required|file|max:'.(config('ruach.updates.chunk_size') / 1024 + 64)]);
        $svc->storeChunk($update, (int) $r->input('index'), $r->file('chunk')->getRealPath());
        return ['received' => $update->fresh()->received_chunks, 'total' => $update->total_chunks];
    }

    public function complete(SiteUpdate $update, SiteUpdateService $svc)
    {
        abort_unless($update->status === 'uploading', 422, 'Upload already finished.');
        try { $svc->assemble($update); }
        catch (\RuntimeException $e) { $update->update(['status' => 'failed', 'log' => $e->getMessage()]); abort(422, $e->getMessage()); }
        return $update->fresh();
    }

    public function apply(SiteUpdate $update, SiteUpdateService $svc)
    {
        try { $svc->apply($update); } catch (\Throwable $e) { abort(422, $e->getMessage()); }
        return $update->fresh();
    }

    public function rollback(SiteUpdate $update, SiteUpdateService $svc)
    {
        try { $svc->rollback($update); } catch (\Throwable $e) { abort(422, $e->getMessage()); }
        return $update->fresh();
    }
}

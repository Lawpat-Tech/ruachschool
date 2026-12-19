<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InvolvementRequest;
use App\Models\JuniorStudent;
use App\Models\User;
use App\Models\UserPhoto;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/** The signed-in person's profile: picture, up to 4 photos, involvement requests, their Ruach Junior children. */
class ProfileController extends Controller
{
    public function avatar(Request $r)
    {
        $r->validate(['avatar' => 'required|image|mimes:jpg,jpeg,png,webp|max:5120']);
        $u = $r->user();
        if ($u->avatar_path) Storage::disk('local')->delete($u->avatar_path);
        $u->update(['avatar_path' => $r->file('avatar')->store('avatars', 'local')]);
        return ['avatar_url' => $u->avatarUrl()];
    }

    public function removeAvatar(Request $r)
    {
        $u = $r->user();
        if ($u->avatar_path) Storage::disk('local')->delete($u->avatar_path);
        $u->update(['avatar_path' => null]);
        return ['avatar_url' => null];
    }

    public function showAvatar(User $user)
    {
        abort_unless($user->avatar_path, 404);
        return Storage::disk('local')->response($user->avatar_path, null, ['Cache-Control' => 'private, max-age=604800, immutable']);
    }

    public function addPhoto(Request $r)
    {
        abort_unless(\App\Support\Feature::on('profile_photos'), 403, 'Profile photos are turned off.');
        $r->validate(['photo' => 'required|image|mimes:jpg,jpeg,png,webp|max:8192', 'caption' => 'nullable|string|max:160']);
        $u = $r->user();
        abort_if($u->photos()->count() >= UserPhoto::MAX, 422, 'You can add up to '.UserPhoto::MAX.' photos. Remove one first.');
        $photo = $u->photos()->create(['path' => $r->file('photo')->store('photos', 'local'), 'caption' => $r->input('caption')]);
        return response()->json($photo, 201);
    }

    public function removePhoto(Request $r, UserPhoto $photo)
    {
        abort_unless($photo->user_id === $r->user()->id, 403);
        Storage::disk('local')->delete($photo->path);
        $photo->delete();
        return response()->noContent();
    }

    public function showPhoto(UserPhoto $photo)
    {
        return Storage::disk('local')->response($photo->path, null, ['Cache-Control' => 'private, max-age=604800, immutable']);
    }

    /* ---------------- Ruach Seraph, Ruach Volunteer, baptism ---------------- */

    public function involvement(Request $r)
    {
        return $r->user()->involvements()->get()->keyBy('type');
    }

    public function requestInvolvement(Request $r, string $type)
    {
        abort_unless(in_array($type, InvolvementRequest::TYPES), 404);
        abort_unless(\App\Support\Feature::on($type === 'minister' ? 'minister_applications' : $type), 403, 'This is turned off by the administrator.');
        if ($type === 'minister') {
            abort_unless($r->user()->hasRole('student') || $r->user()->isFellow(), 422, 'Ruach minister applications are for Ruach students and Fellows.');
        }
        $rules = match ($type) {
            'minister' => [
                'role' => ['required', Rule::in(['group_pastor', 'assistant', 'junior_minister', 'any'])],
                'calling' => 'required|string|min:20|max:2000',
                'ministry_experience' => 'nullable|string|max:2000',
                'church' => 'nullable|string|max:160',
                'spiritual_gifts' => 'nullable|string|max:300',
                'availability' => 'required|string|max:200',
                'referee_name' => 'nullable|string|max:120',
                'referee_phone' => 'nullable|string|max:40',
                'agree' => 'accepted',
            ],
            'seraph' => [
                'area' => ['required', Rule::in(['singing', 'instrument', 'both'])],
                'voice_part' => 'nullable|string|max:40',
                'instruments' => 'required_if:area,instrument,both|nullable|string|max:200',
                'experience' => 'nullable|string|max:1000',
            ],
            'volunteer' => [
                'areas' => 'required|array|min:1',
                'areas.*' => ['string', Rule::in(['Ushering', 'Protocol', 'Media & photography', 'Technical & sound', 'Prayer', 'Sanctuary keeping', 'Welfare & hospitality', 'Ruach Junior (children)', 'Registration & admin', 'Follow-up'])],
                'availability' => 'nullable|string|max:200',
                'skills' => 'nullable|string|max:1000',
            ],
            'baptism' => [
                'previously_baptized' => 'required|in:never,infant,other',
                'note' => 'nullable|string|max:1000',
            ],
        };
        $details = $r->validate($rules);
        $existing = $r->user()->involvements()->where('type', $type)->first();
        abort_if($existing && in_array($existing->status, ['accepted', 'completed']), 422, 'This request has already been accepted.');

        $req = InvolvementRequest::updateOrCreate(['user_id' => $r->user()->id, 'type' => $type], ['details' => $details, 'status' => 'pending']);
        return response()->json($req, 201);
    }

    public function withdrawInvolvement(Request $r, string $type)
    {
        $r->user()->involvements()->where('type', $type)->where('status', 'pending')->delete();
        return response()->noContent();
    }

    /* ---------------- Children in Ruach Junior ---------------- */

    public function juniors(Request $r)
    {
        $u = $r->user();
        return JuniorStudent::with('minister:id,name,phone')
            ->where(fn ($q) => $q->where('guardian_user_id', $u->id)->orWhere('guardian_email', $u->email))
            ->orderBy('first_name')->get();
    }
}

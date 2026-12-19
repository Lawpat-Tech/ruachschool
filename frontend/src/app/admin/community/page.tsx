"use client";
import { CommunityList } from "@/components/Community";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Page() {
  const { can } = useAuth();
  return (
    <div className="space-y-8">
      <CommunityList base="/admin/community" />
      {can("content.manage") && (
        <form className="card grid gap-3 sm:grid-cols-[1fr_2fr_auto_auto]" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
          await api("/admin/communities", { method: "POST", json: { name: f.get("name"), description: f.get("description"), alumni_only: f.get("alumni_only") === "on" } }); location.reload(); }}>
          <input name="name" required placeholder="New community name" className="input" aria-label="Name" />
          <input name="description" placeholder="Description" className="input" aria-label="Description" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="alumni_only" className="accent-wine" />Fellows only (graduates and Ruach ministers)</label>
          <button className="btn-primary">Create</button>
        </form>
      )}
    </div>
  );
}

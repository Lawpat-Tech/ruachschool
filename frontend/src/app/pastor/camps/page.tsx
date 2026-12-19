"use client";
import { CampSheet } from "@/components/StudentAdmin";

export default function Page() {
  return (
    <div className="space-y-6">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Camp attendance</h1>
        <p className="text-muted">Mark who attended each camp. It counts toward each student&apos;s engagement and certification.</p></div>
      <CampSheet />
    </div>
  );
}

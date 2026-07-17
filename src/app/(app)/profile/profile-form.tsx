"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveProfile, type ProfileFormState } from "./actions";
import type { Profile } from "@/lib/profile/data";

const fields = [
  { name: "degree", label: "Degree", type: "text", placeholder: "BSc Computer Science" },
  { name: "institution", label: "Institution", type: "text", placeholder: "NUST" },
  { name: "cgpa", label: "CGPA / Grade", type: "text", placeholder: "3.42/4.0" },
  { name: "gradYear", label: "Graduation year", type: "text", placeholder: "2021" },
  { name: "workMonths", label: "Work experience (months)", type: "text", placeholder: "18" },
  { name: "publications", label: "Publications", type: "text", placeholder: "0" },
] as const;

export function ProfileForm({ profile }: { profile: Profile | undefined }) {
  const [state, formAction, isPending] = useActionState<ProfileFormState, FormData>(
    saveProfile,
    {},
  );

  const defaults: Record<string, string> = {
    degree: profile?.degree ?? "",
    institution: profile?.institution ?? "",
    cgpa: profile?.cgpa ?? "",
    gradYear: profile?.gradYear?.toString() ?? "",
    workMonths: profile?.workMonths?.toString() ?? "",
    publications: profile?.publications?.toString() ?? "",
  };

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name} className="space-y-2">
            <Label htmlFor={f.name}>{f.label}</Label>
            <Input
              id={f.name}
              name={f.name}
              type={f.type}
              placeholder={f.placeholder}
              defaultValue={defaults[f.name]}
            />
          </div>
        ))}
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p className="text-sm text-emerald-600">Profile saved.</p>
      ) : null}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}

"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createProgramme, type ProgrammeFormState } from "./actions";

const fields = [
  { name: "universityName", label: "University *", placeholder: "TU Munich" },
  { name: "country", label: "Country *", placeholder: "Germany" },
  { name: "city", label: "City", placeholder: "Munich" },
  { name: "ranking", label: "Ranking", placeholder: "50" },
  { name: "programmeName", label: "Programme *", placeholder: "MSc Informatics" },
  { name: "degree", label: "Degree", placeholder: "MSc" },
  { name: "department", label: "Department", placeholder: "Computer Science" },
  { name: "tuition", label: "Tuition", placeholder: "€0/semester" },
  { name: "durationMonths", label: "Duration (months)", placeholder: "24" },
  { name: "sourceUrl", label: "Programme URL", placeholder: "https://…" },
] as const;

export function ProgrammeForm() {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState<
    ProgrammeFormState,
    FormData
  >(createProgramme, {});

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>Add programme</Button>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Add a programme</CardTitle>
        <CardDescription>
          The university is created automatically if it doesn&apos;t exist yet.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.name} className="space-y-1.5">
                <Label htmlFor={f.name}>{f.label}</Label>
                <Input id={f.name} name={f.name} placeholder={f.placeholder} />
              </div>
            ))}
          </div>
          {state.error ? (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save programme"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

"use client";

import { useActionState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  addIntake,
  addRequirement,
  extractRequirements,
  type ProgrammeFormState,
} from "../actions";

const KINDS = ["gpa", "ielts", "gre", "degree", "experience", "portfolio", "other"];
const OPERATORS = ["min", "exact", "required", "optional"];

export function ExtractForm({ programmeId }: { programmeId: string }) {
  const [state, formAction, isPending] = useActionState<
    ProgrammeFormState,
    FormData
  >(extractRequirements, {});

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Assisted entry</CardTitle>
        <CardDescription>
          Paste the admissions page URL and its text. Extracted requirements are
          saved as <strong>unverified</strong> until you tick “I checked this on
          the page myself” on each one.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="programmeId" value={programmeId} />
          <div className="space-y-1.5">
            <Label htmlFor="sourceUrl">Admissions page URL</Label>
            <Input
              id="sourceUrl"
              name="sourceUrl"
              placeholder="https://university.example/msc/admissions"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="text">Admissions text</Label>
            <Textarea
              id="text"
              name="text"
              rows={6}
              placeholder="Paste the requirements section of the page here…"
            />
          </div>
          {state.error ? (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          ) : null}
          {state.ok ? (
            <p className="text-sm text-emerald-600">
              Requirements extracted — review and verify each one below.
            </p>
          ) : null}
          <Button type="submit" disabled={isPending}>
            {isPending ? "Extracting…" : "Extract requirements"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function AddRequirementForm({ programmeId }: { programmeId: string }) {
  const [state, formAction, isPending] = useActionState<
    ProgrammeFormState,
    FormData
  >(addRequirement, {});

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Add requirement manually</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="programmeId" value={programmeId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Kind</Label>
              <Select name="kind" defaultValue="gpa">
                <SelectTrigger aria-label="Requirement kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KINDS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {k}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Operator</Label>
              <Select name="operator" defaultValue="min">
                <SelectTrigger aria-label="Requirement operator">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPERATORS.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="value">Value</Label>
              <Input id="value" name="value" placeholder="7.0 · 3.0/4.0 · 2 years" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="req-source">Source URL</Label>
              <Input id="req-source" name="sourceUrl" placeholder="https://…" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" name="notes" placeholder="e.g. no section below 6.5" />
          </div>
          {state.error ? (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          ) : null}
          <Button type="submit" disabled={isPending} variant="outline">
            {isPending ? "Adding…" : "Add requirement"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function AddIntakeForm({ programmeId }: { programmeId: string }) {
  const [state, formAction, isPending] = useActionState<
    ProgrammeFormState,
    FormData
  >(addIntake, {});

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="programmeId" value={programmeId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="term">Term</Label>
          <Input id="term" name="term" placeholder="Fall 2027" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="deadlineAt">Application deadline</Label>
          <Input id="deadlineAt" name="deadlineAt" type="date" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="intake-source">Source URL</Label>
          <Input id="intake-source" name="sourceUrl" placeholder="https://…" />
        </div>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={isPending} variant="outline" size="sm">
        {isPending ? "Adding…" : "Add intake"}
      </Button>
    </form>
  );
}

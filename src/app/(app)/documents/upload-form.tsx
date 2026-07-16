"use client";

import { UploadCloud } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { uploadDocument, type UploadState } from "./actions";

const DOC_TYPE_OPTIONS = [
  { value: "cv", label: "CV / Résumé" },
  { value: "transcript", label: "Transcript" },
  { value: "certificate", label: "Degree certificate" },
  { value: "reference", label: "Reference letter" },
  { value: "other", label: "Other" },
] as const;

const ACCEPT = ".pdf,.docx,image/*";

export function UploadForm() {
  const [state, formAction, isPending] = useActionState<UploadState, FormData>(
    uploadDocument,
    {},
  );
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [type, setType] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  function onFiles(files: FileList | null) {
    setFileName(files?.[0]?.name ?? null);
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="type" value={type} />
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length && inputRef.current) {
            inputRef.current.files = e.dataTransfer.files;
            onFiles(e.dataTransfer.files);
          }
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors",
          dragging ? "border-primary bg-accent" : "border-input hover:bg-accent/50",
        )}
      >
        <UploadCloud className="size-8 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium">
          {fileName ?? "Drag & drop a file, or click to choose"}
        </p>
        <p className="text-xs text-muted-foreground">PDF, DOCX, or an image (max 15 MB)</p>
        <input
          ref={inputRef}
          type="file"
          name="file"
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => onFiles(e.target.files)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-56" aria-label="Document type">
            <SelectValue placeholder="Document type" />
          </SelectTrigger>
          <SelectContent>
            {DOC_TYPE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" disabled={isPending || !fileName || !type}>
          {isPending ? "Extracting…" : "Upload & extract"}
        </Button>
      </div>

      {isPending ? (
        <p className="text-xs text-muted-foreground">
          Parsing, redacting personal info locally, then extracting facts. This
          can take a moment.
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p className="text-sm text-emerald-600">
          Extracted. Review the facts below before they enter your profile.
        </p>
      ) : null}
    </form>
  );
}

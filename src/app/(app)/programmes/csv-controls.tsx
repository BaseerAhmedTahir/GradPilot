"use client";

import { Download, Upload } from "lucide-react";
import { useActionState, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { exportProgrammesCsv, importProgrammesCsv } from "./actions";

type ImportState = { error?: string; ok?: boolean; imported?: number };

export function CsvControls() {
  const [state, formAction, isPending] = useActionState<ImportState, FormData>(
    importProgrammesCsv,
    {},
  );
  const [exporting, startExport] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function download() {
    startExport(async () => {
      const csv = await exportProgrammesCsv();
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "gradpilot-programmes.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={formAction} ref={formRef} className="contents">
        <input
          ref={fileRef}
          type="file"
          name="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={() => formRef.current?.requestSubmit()}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="size-4" />
          {isPending ? "Importing…" : "Import CSV"}
        </Button>
      </form>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={exporting}
        onClick={download}
      >
        <Download className="size-4" />
        Export CSV
      </Button>
      {state.error ? (
        <span role="alert" className="text-xs text-destructive">
          {state.error}
        </span>
      ) : null}
      {state.ok ? (
        <span className="text-xs text-emerald-600">
          Imported {state.imported} programme{state.imported === 1 ? "" : "s"}.
        </span>
      ) : null}
    </div>
  );
}

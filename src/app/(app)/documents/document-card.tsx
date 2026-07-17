"use client";

import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { deleteDocument, reprocessDocument } from "./actions";
import { FactRow, type FactView } from "./fact-review";

export interface DocumentView {
  id: string;
  fileName: string;
  type: string;
  parseStatus: "pending" | "processing" | "parsed" | "failed";
  parseError: string | null;
  redactionTotal: number | null;
  facts: FactView[];
}

const STATUS_LABEL: Record<DocumentView["parseStatus"], string> = {
  pending: "Pending",
  processing: "Processing",
  parsed: "Parsed",
  failed: "Failed",
};

export function DocumentCard({ doc }: { doc: DocumentView }) {
  const [pending, startTransition] = useTransition();

  const pendingFacts = doc.facts.filter((f) => !f.confirmedAt && !f.dismissedAt);
  const resolved = doc.facts.length - pendingFacts.length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{doc.fileName}</CardTitle>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary" className="capitalize">
                {doc.type}
              </Badge>
              <StatusBadge status={doc.parseStatus} />
              {doc.redactionTotal !== null ? (
                <span title="Personal identifiers removed before sending to the model">
                  {doc.redactionTotal} PII item{doc.redactionTotal === 1 ? "" : "s"} redacted
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await reprocessDocument(doc.id);
                })
              }
            >
              <RefreshCw className="size-4" /> Re-extract
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await deleteDocument(doc.id);
                })
              }
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {doc.parseStatus === "failed" ? (
          <p role="alert" className="text-sm text-destructive">
            {doc.parseError ?? "Extraction failed."}
          </p>
        ) : doc.parseStatus === "processing" || doc.parseStatus === "pending" ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Working…
          </p>
        ) : doc.facts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No facts were extracted from this document.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              {pendingFacts.length} to review · {resolved} resolved. Nothing
              enters your profile until you confirm it.
            </p>
            <ul className="space-y-2">
              {doc.facts.map((f) => (
                <FactRow key={f.id} fact={f} />
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: DocumentView["parseStatus"] }) {
  if (status === "parsed") {
    return <Badge className="bg-emerald-600 hover:bg-emerald-600">{STATUS_LABEL[status]}</Badge>;
  }
  if (status === "failed") {
    return <Badge variant="destructive">{STATUS_LABEL[status]}</Badge>;
  }
  return <Badge variant="secondary">{STATUS_LABEL[status]}</Badge>;
}

"use client";
import { useState } from "react";
import { UploadField } from "@/components/admin/upload-field";
import { Field, Input } from "@/components/ui/input";

/** Upload a private file (stored by key, served via signed URLs) or paste an external link. */
export function ResourceUploadInputs() {
  const [meta, setMeta] = useState<{ mimeType: string; size: number } | null>(null);
  return (
    <>
      <Field label="File (PDF, audio, image, document — up to 100 MB)">
        <UploadField kind="resource" name="storageKey" accept="application/pdf,audio/*,image/*,.doc,.docx,.txt" onUploaded={(r) => setMeta({ mimeType: r.mimeType, size: r.size })} />
        <input type="hidden" name="mimeType" value={meta?.mimeType ?? ""} />
        <input type="hidden" name="sizeBytes" value={meta?.size ?? ""} />
      </Field>
      <Field label="…or an external link" htmlFor="res-url"><Input id="res-url" name="url" type="url" placeholder="https://" /></Field>
    </>
  );
}

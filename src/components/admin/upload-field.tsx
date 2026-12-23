"use client";
import { useRef, useState } from "react";
import { FileUp, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Kind = "cover" | "instructor" | "category" | "site" | "resource" | "caption" | "audio" | "avatar";

/**
 * Uploads a file to /api/uploads and stores the result in a hidden input:
 * public kinds store the public URL, private kinds (resource, caption, audio) store the storage key.
 */
export function UploadField({ kind, name, defaultValue, accept, onUploaded, image }: { kind: Kind; name: string; defaultValue?: string | null; accept?: string; image?: boolean; onUploaded?: (r: { key: string; url: string | null; mimeType: string; size: number; name: string }) => void }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={value} />
      {image && value ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin preview of an arbitrary uploaded URL
        <img src={value} alt="" className="h-28 w-auto rounded-lg border border-sand object-cover" />
      ) : null}
      {!image && value ? <p className="truncate font-mono text-xs text-muted">{value}</p> : null}
      <div className="flex gap-2">
        <input
          ref={input}
          type="file"
          accept={accept}
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBusy(true);
            try {
              const fd = new FormData();
              fd.set("kind", kind);
              fd.set("file", file);
              const res = await fetch("/api/uploads", { method: "POST", body: fd });
              const json = await res.json();
              if (!res.ok) throw new Error(json.error ?? "Upload failed");
              setValue(json.url ?? json.key);
              onUploaded?.(json);
              toast.success("Uploaded");
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Upload failed");
            } finally {
              setBusy(false);
              e.target.value = "";
            }
          }}
        />
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>{busy ? <Loader2 className="animate-spin" /> : <FileUp />}{value ? "Replace" : "Upload"}</Button>
        {value ? <Button type="button" size="sm" variant="ghost" onClick={() => setValue("")}><X />Clear</Button> : null}
      </div>
    </div>
  );
}

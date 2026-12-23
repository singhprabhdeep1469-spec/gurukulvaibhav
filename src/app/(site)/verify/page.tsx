import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "Verify a certificate" };

async function go(fd: FormData) {
  "use server";
  const code = String(fd.get("code") ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40);
  if (code) redirect(`/verify/${code}`);
}

export default function VerifyPage() {
  return (
    <div className="container-page max-w-lg py-20 text-center">
      <h1 className="font-display text-5xl font-semibold text-maroon-800">Verify a certificate</h1>
      <p className="mt-3 text-muted">Enter the verification ID printed at the bottom of the certificate.</p>
      <form action={go} className="mt-8 flex gap-2">
        <Input name="code" placeholder="GK-2026-XXXX-XXXX" required aria-label="Verification ID" />
        <Button type="submit">Verify</Button>
      </form>
    </div>
  );
}

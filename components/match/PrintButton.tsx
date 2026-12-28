"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary min-h-11 gap-2">
      <Printer aria-hidden className="h-5 w-5" /> {label}
    </button>
  );
}

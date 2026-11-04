"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@orbi/ui/components/button";

export function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending} aria-disabled={pending}>{pending ? "처리 중…" : children}</Button>;
}

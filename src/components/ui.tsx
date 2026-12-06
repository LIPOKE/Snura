"use client";

import { useFormStatus } from "react-dom";

export type FormState = { error?: string; ok?: string; data?: Record<string, string> } | undefined;

export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText = "Ukladám…",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || rest.disabled} {...rest}>
      {pending ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <p
      role={state.error ? "alert" : "status"}
      className={`rounded-xl px-3.5 py-3 text-sm ${state.error ? "bg-red-50 text-chyba" : "bg-kobalt-tint text-kobalt"}`}
    >
      {state.error ?? state.ok}
    </p>
  );
}

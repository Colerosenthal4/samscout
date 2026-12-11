"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { buttonVariants, type ButtonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Submit button that shows a working message and blocks double clicks while a server action runs. */
export function SubmitButton({
  children,
  pendingText = "Working…",
  variant,
  size,
  className,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
} & ButtonVariants) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={cn(buttonVariants({ variant, size }), className)}>
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

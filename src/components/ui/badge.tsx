import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", {
  variants: {
    tone: {
      neutral: "bg-surface-2 text-muted ring-border",
      brand: "bg-brand/10 text-brand ring-brand/30",
      good: "bg-good/10 text-good ring-good/30",
      warn: "bg-warn/10 text-warn ring-warn/30",
      bad: "bg-bad/10 text-bad ring-bad/30",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

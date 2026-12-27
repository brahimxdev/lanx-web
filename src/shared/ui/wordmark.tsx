import { cn } from "@/shared/lib/cn";

export const Wordmark = ({ className }: { readonly className?: string }) => (
  <span className={cn("text-primary text-[22px]/7 font-bold tracking-[-0.03em]", className)}>
    Lanx
  </span>
);

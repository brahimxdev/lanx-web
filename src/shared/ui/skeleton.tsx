import { cn } from "@/shared/lib/cn";

export const Skeleton = ({ className }: { readonly className?: string }) => (
  <div aria-hidden className={cn("bg-muted rounded-control h-5", className)} />
);

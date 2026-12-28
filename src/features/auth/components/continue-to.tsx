import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { safeRedirect } from "@/shared/lib/redirect";

export const ContinueTo = ({ redirectTo }: { readonly redirectTo: string | undefined }) => {
  const router = useRouter();
  useEffect(() => {
    router.history.replace(safeRedirect(redirectTo));
  }, [redirectTo, router]);
  return null;
};

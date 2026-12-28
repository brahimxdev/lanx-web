import type { ReactNode } from "react";
import { AuthPage } from "./auth-column";

/** `children` is the way to get a new link or code. */
export const InvalidLink = ({ children }: { readonly children: ReactNode }) => (
  <AuthPage
    focusTitle
    title="This link is no longer valid"
    description="It may have been used already, or replaced by a newer one."
  >
    {children}
  </AuthPage>
);

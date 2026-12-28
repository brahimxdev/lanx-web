import { useState } from "react";
import { ResetByCodeForm } from "./reset-by-code-form";
import { ResetByLinkForm } from "./reset-by-link-form";

interface ResetPasswordPageProps {
  readonly token: string | undefined;
  readonly email: string | undefined;
}

export const ResetPasswordPage = ({ token, email }: ResetPasswordPageProps) => {
  // Kept here, because it leaves the address once it is sent.
  const [linkToken] = useState(token);

  return linkToken === undefined ? (
    <ResetByCodeForm email={email} />
  ) : (
    <ResetByLinkForm token={linkToken} />
  );
};

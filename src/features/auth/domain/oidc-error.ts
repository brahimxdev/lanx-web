const MESSAGES: ReadonlyMap<string, string> = new Map([
  [
    "auth_oidc_email_unverified",
    "Your Google or GitHub account has no verified email. Verify it there, then try again.",
  ],
  [
    "auth_oidc_account_not_linkable",
    "You already have an account with this email. Sign in with your password and verify your email first.",
  ],
]);

export const oidcErrorMessage = (error: string): string =>
  MESSAGES.get(error) ?? "Signing in didn’t work. Try again.";

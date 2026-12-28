import { expect, it } from "vitest";
import { oidcErrorMessage } from "../domain/oidc-error";

const GENERAL = "Signing in didn’t work. Try again.";

it.each([
  [
    "auth_oidc_email_unverified",
    "Your Google or GitHub account has no verified email. Verify it there, then try again.",
  ],
  [
    "auth_oidc_account_not_linkable",
    "You already have an account with this email. Sign in with your password and verify your email first.",
  ],
  ["auth_oidc_failed", GENERAL],
  ["", GENERAL],
  ["<script>", GENERAL],
  ["constructor", GENERAL],
])("for %j", (error, message) => {
  expect(oidcErrorMessage(error)).toBe(message);
});

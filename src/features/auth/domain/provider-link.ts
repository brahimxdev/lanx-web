import type { OidcProvider } from "@/shared/config";
import { safeRedirect } from "@/shared/lib/redirect";

interface ProviderLinkOptions {
  readonly apiUrl: string;
  readonly provider: OidcProvider;
  readonly redirectTo: string;
  readonly origin: string;
}

const encodePath = (path: string, origin: string): string => {
  const { pathname, search, hash } = new URL(path, origin);
  return `${pathname}${search}${hash}`;
};

export const providerLink = ({
  apiUrl,
  provider,
  redirectTo,
  origin,
}: ProviderLinkOptions): string => {
  const link = new URL(`/api/v1/auth/oidc/${provider}/login`, apiUrl);
  // Checked again: encoding makes a path longer, and can leave it starting with "//".
  const path = safeRedirect(encodePath(safeRedirect(redirectTo), origin));
  link.searchParams.set("redirectTo", path);
  return link.href;
};

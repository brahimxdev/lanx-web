import { config, type OidcProvider } from "@/shared/config";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { providerLink } from "../domain/provider-link";

const NAMES: Readonly<Record<OidcProvider, string>> = { google: "Google", github: "GitHub" };

export const ProviderButtons = ({ redirectTo }: { readonly redirectTo: string | undefined }) =>
  config.oidcProviders.length === 0 ? null : (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4 pb-1">
        <span className="bg-border h-px flex-1" />
        <span className="text-muted-foreground text-sm">or</span>
        <span className="bg-border h-px flex-1" />
      </div>
      {config.oidcProviders.map((provider) => (
        <a
          key={provider}
          href={providerLink({
            apiUrl: config.apiUrl,
            provider,
            redirectTo: redirectTo ?? "/",
            origin: window.location.origin,
          })}
          className={cn(buttonVariants({ variant: "outline", size: "large" }), "text-sm")}
        >
          Continue with {NAMES[provider]}
        </a>
      ))}
    </div>
  );

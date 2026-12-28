import { config, type OidcProvider } from "@/shared/config";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { providerLink } from "../domain/provider-link";
import { GitHubIcon, GoogleIcon } from "./provider-icons";

const PROVIDERS = {
  google: { name: "Google", Icon: GoogleIcon },
  github: { name: "GitHub", Icon: GitHubIcon },
} as const satisfies Record<OidcProvider, unknown>;

export const ProviderButtons = ({ redirectTo }: { readonly redirectTo: string | undefined }) =>
  config.oidcProviders.length === 0 ? null : (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2.5 min-[480px]:auto-cols-fr min-[480px]:grid-flow-col">
        {config.oidcProviders.map((provider) => {
          const { name, Icon } = PROVIDERS[provider];
          return (
            <a
              key={provider}
              href={providerLink({
                apiUrl: config.apiUrl,
                provider,
                redirectTo: redirectTo ?? "/",
                origin: window.location.origin,
              })}
              className={cn(buttonVariants({ variant: "outline", size: "large" }), "px-2 text-sm")}
            >
              <Icon />
              Continue with {name}
            </a>
          );
        })}
      </div>
      <div className="flex items-center gap-4">
        <span className="bg-border h-px flex-1" />
        <span className="text-muted-foreground text-xs">or use email</span>
        <span className="bg-border h-px flex-1" />
      </div>
    </div>
  );

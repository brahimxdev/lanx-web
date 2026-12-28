import { z } from "zod/mini";

// Zod otherwise tests for eval, which the content policy blocks and reports.
z.config({ jitless: true });

const isOrigin = (value: string) =>
  URL.canParse(value) &&
  /^https?:$/.test(new URL(value).protocol) &&
  new URL(value).origin === value;

const OIDC_PROVIDERS = ["google", "github"] as const;
export type OidcProvider = (typeof OIDC_PROVIDERS)[number];

const isOidcProvider = (name: string): name is OidcProvider =>
  OIDC_PROVIDERS.some((provider) => provider === name);

const namesIn = (list: string) => [
  ...new Set(
    list
      .split(",")
      .map((name) => name.trim())
      .filter((name) => name !== ""),
  ),
];

const envSchema = z.object({
  VITE_API_URL: z
    .string("is not set")
    .check(z.refine(isOrigin, "must be an origin with no path, such as http://localhost:3000")),
  VITE_OIDC_PROVIDERS: z
    ._default(z.string(), "")
    .check(
      z.refine(
        (list) => namesIn(list).every(isOidcProvider),
        `must be a list of ${OIDC_PROVIDERS.join(", ")}, separated by commas`,
      ),
    ),
});

export interface Config {
  readonly apiUrl: string;
  readonly oidcProviders: readonly OidcProvider[];
}

export const parseConfig = (env: Readonly<Record<string, unknown>>): Config => {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`);
    throw new Error(`Invalid configuration: ${problems.join("; ")}. See .env.example.`);
  }
  return {
    apiUrl: result.data.VITE_API_URL,
    oidcProviders: namesIn(result.data.VITE_OIDC_PROVIDERS).filter(isOidcProvider),
  };
};

export const config = parseConfig(import.meta.env);

import { z } from "zod/mini";

// Zod otherwise tests for eval, which the content policy blocks and reports.
z.config({ jitless: true });

const isOrigin = (value: string) =>
  URL.canParse(value) &&
  /^https?:$/.test(new URL(value).protocol) &&
  new URL(value).origin === value;

const envSchema = z.object({
  VITE_API_URL: z
    .string("is not set")
    .check(z.refine(isOrigin, "must be an origin with no path, such as http://localhost:3000")),
});

export interface Config {
  readonly apiUrl: string;
}

export const parseConfig = (env: Readonly<Record<string, unknown>>): Config => {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`);
    throw new Error(`Invalid configuration: ${problems.join("; ")}. See .env.example.`);
  }
  return { apiUrl: result.data.VITE_API_URL };
};

export const config = parseConfig(import.meta.env);

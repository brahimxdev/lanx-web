import createClient, { type FetchOptions, type Middleware } from "openapi-fetch";
import type {
  FilterKeys,
  HttpMethod,
  MediaType,
  PathsWithMethod,
  RequiredKeysOf,
  ResponseObjectMap,
  SuccessResponse,
} from "openapi-typescript-helpers";
import { toApiError, toRequestError } from "./api-error";
import type { paths } from "./schema";

type Options<Operation> = Omit<FetchOptions<Operation>, "parseAs">;
type Args<Init> = RequiredKeysOf<Init> extends never ? [init?: Init] : [init: Init];
type Data<Operation> =
  Operation extends Record<string | number, unknown>
    ? [SuccessResponse<ResponseObjectMap<Operation>, MediaType>] extends [never]
      ? undefined
      : SuccessResponse<ResponseObjectMap<Operation>, MediaType>
    : never;

// openapi-fetch's own types accept unknown body fields, and make `data` optional though errors throw.
type Call<Method extends HttpMethod> = <Path extends PathsWithMethod<paths, Method>>(
  path: Path,
  ...args: Args<Options<FilterKeys<paths[Path], Method>>>
) => Promise<{ data: Data<FilterKeys<paths[Path], Method>>; response: Response }>;

export interface ApiClient {
  readonly GET: Call<"get">;
  readonly POST: Call<"post">;
  readonly PATCH: Call<"patch">;
  readonly DELETE: Call<"delete">;
}

interface ApiClientOptions {
  readonly baseUrl: string;
  readonly middleware?: readonly Middleware[];
}

const throwErrors: Middleware = {
  onResponse: async ({ response }) => {
    if (!response.ok) throw await toApiError(response);
  },
  onError: ({ error }) => toRequestError(error),
};

export const createApiClient = ({ baseUrl, middleware = [] }: ApiClientOptions): ApiClient => {
  // Looked up per call: openapi-fetch would keep the one from before MSW replaces it.
  const client = createClient<paths>({ baseUrl, fetch: (request) => fetch(request) });
  // Responses pass through in reverse, so the others still see a 401 before it is thrown.
  client.use(throwErrors, ...middleware);
  return client as unknown as ApiClient;
};

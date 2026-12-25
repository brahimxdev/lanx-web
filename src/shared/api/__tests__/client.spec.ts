import { http, HttpResponse } from "msw";
import { describe, expect, expectTypeOf, it } from "vitest";
import { API_URL, server } from "../../../../test/server";
import { ApiError, NetworkError } from "../api-error";
import { createApiClient } from "../client";

const ME = "/api/v1/me";
const client = () => createApiClient({ baseUrl: API_URL });

describe("createApiClient", () => {
  it("returns the response data", async () => {
    server.use(http.get(API_URL + ME, () => HttpResponse.json({ id: "user-1" })));

    const { data } = await client().GET(ME);

    expect(data).toEqual({ id: "user-1" });
  });

  it("throws an ApiError for an error response", async () => {
    server.use(
      http.get(API_URL + ME, () => HttpResponse.html("<h1>Bad gateway</h1>", { status: 502 })),
    );

    const error = await client()
      .GET(ME)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: "UNKNOWN" });
  });

  it("throws a NetworkError when the connection fails", async () => {
    server.use(http.get(API_URL + ME, () => HttpResponse.error()));

    await expect(client().GET(ME)).rejects.toBeInstanceOf(NetworkError);
  });

  it("leaves a cancelled request as an AbortError", async () => {
    server.use(http.get(API_URL + ME, () => HttpResponse.json({})));

    await expect(client().GET(ME, { signal: AbortSignal.abort() })).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("lets middleware replace a 401 before it is thrown", async () => {
    server.use(http.get(API_URL + ME, () => new HttpResponse(null, { status: 401 })));
    const replacing = createApiClient({
      baseUrl: API_URL,
      middleware: [
        {
          onResponse: ({ response }) =>
            response.status === 401 ? Response.json({ id: "user-1" }) : undefined,
        },
      ],
    });

    const { data } = await replacing.GET(ME);

    expect(data).toEqual({ id: "user-1" });
  });

  it("fails a test that calls the API without a handler", async () => {
    await expect(client().GET(ME)).rejects.toBeInstanceOf(NetworkError);
  });

  it("rejects wrong paths, bodies and response fields at compile time", () => {
    const api = client();
    const calls = [
      // @ts-expect-error unknown path
      () => api.GET("/api/v1/nope"),
      // @ts-expect-error missing body
      () => api.POST("/api/v1/auth/sign-in"),
      () =>
        // @ts-expect-error wrong type
        api.POST("/api/v1/auth/sign-in", { body: { email: 1, password: "x" } }),
      () =>
        api.PATCH("/api/v1/me", {
          // @ts-expect-error misspelt optional field
          body: { firstName: "Ada", lastNam: "Okafor" },
        }),
      // @ts-expect-error missing path parameter
      () => api.GET("/api/v1/clients/{id}"),
      () => api.GET("/api/v1/clients/{id}", { params: { path: { id: "client-1" } } }),
      async () => {
        const { data } = await api.GET("/api/v1/reference/currencies");
        expectTypeOf(data.data[0]?.code).toEqualTypeOf<string | undefined>();
        // @ts-expect-error unknown response field
        return data.data[0]?.nope;
      },
      async () => {
        const { data } = await api.POST("/api/v1/auth/sign-out");
        expectTypeOf(data).toEqualTypeOf<undefined>();
      },
    ];

    expect(calls).toHaveLength(8);
  });
});

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod/mini";
import { createApiClient } from "@/shared/api/client";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { API_URL, server } from "../../../../test/server";
import { FormError } from "../form-error";
import { SubmitButton } from "../submit-button";
import { useApiForm } from "../use-api-form";

const client = createApiClient({ baseUrl: API_URL });
const schema = z.object({
  email: z.string().check(z.trim(), z.minLength(1, "Enter your email.")),
  password: z.string().check(z.minLength(1, "Enter your password.")),
  hidden: z.string(),
});

const TestForm = ({ showHidden = false }: { readonly showHidden?: boolean }) => {
  const apiForm = useApiForm({
    schema,
    defaultValues: { email: "", password: "", hidden: "" },
    onSubmit: ({ email, password }) =>
      client.POST("/api/v1/auth/sign-in", { body: { email, password } }),
  });
  const { register, formState } = apiForm.form;
  return (
    <form {...apiForm.formProps}>
      <Field label="Email" error={formState.errors.email?.message}>
        <Input type="email" {...register("email")} />
      </Field>
      <Field label="Password" error={formState.errors.password?.message}>
        <Input {...register("password")} />
      </Field>
      {showHidden && (
        <Field label="Hidden" error={formState.errors.hidden?.message}>
          <Input {...register("hidden")} />
        </Field>
      )}
      <FormError form={apiForm} words={{ INVALID_CREDENTIALS: "They don’t match." }} />
      <SubmitButton isPending={apiForm.isPending}>Send</SubmitButton>
    </form>
  );
};

const answer = (response: () => Response | Promise<Response>) => {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${API_URL}/api/v1/auth/sign-in`, async ({ request }) => {
      bodies.push(await request.json());
      return (await response()) as HttpResponse<null>;
    }),
  );
  return bodies;
};

const refuse = (status: number, errorCode: string, extra: object = {}, headers = {}) =>
  HttpResponse.json({ errorCode, detail: "API text", ...extra }, { status, headers });

const invalid = (...paths: string[]) =>
  refuse(422, "VALIDATION_FAILED", {
    errors: paths.map((path) => ({ path, message: `Bad ${path}` })),
  });

const email = () => screen.getByRole("textbox", { name: "Email" });
const password = () => screen.getByRole("textbox", { name: "Password" });
const send = () => screen.getByRole("button", { name: "Send" });

const fillAndSend = async () => {
  await userEvent.type(email(), " ada@example.com ");
  await userEvent.type(password(), "secret");
  await userEvent.click(send());
};

describe("sending", () => {
  it("sends the parsed values once when submitted twice", async () => {
    let finish = () => {};
    const bodies = answer(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(HttpResponse.json({}));
        }),
    );
    render(<TestForm />);
    await userEvent.type(email(), " ada@example.com ");
    await userEvent.type(password(), "secret");
    const button = send();
    button.click();
    button.click();
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(password(), "{Enter}");
    finish();
    await waitFor(() => expect(button).not.toHaveAttribute("aria-disabled", "true"));

    expect(bodies).toEqual([{ email: "ada@example.com", password: "secret" }]);
  });

  it("can be sent again after a failure", async () => {
    const bodies = answer(() => refuse(503, "SERVICE_UNAVAILABLE"));
    render(<TestForm />);
    await fillAndSend();
    await screen.findByRole("alert");
    await userEvent.click(send());

    await waitFor(() => expect(bodies).toHaveLength(2));
  });
});

describe("field errors", () => {
  it("focuses the first invalid field, and clears its error once corrected", async () => {
    const bodies = answer(() => HttpResponse.json({}));
    render(<TestForm />);
    await userEvent.click(send());

    await waitFor(() => expect(email()).toHaveFocus());
    expect(email()).toHaveAccessibleDescription("Enter your email.");
    expect(password()).toBeInvalid();
    expect(bodies).toHaveLength(0);

    await userEvent.type(email(), "a");
    await waitFor(() => expect(email()).not.toHaveAttribute("aria-invalid", "true"));
    expect(email()).not.toHaveAccessibleDescription();
  });

  it("puts the API's errors on their fields and focuses the first on the page", async () => {
    answer(() => invalid("password", "email"));
    render(<TestForm />);
    await fillAndSend();

    await waitFor(() => expect(email()).toHaveFocus());
    expect(email()).toHaveAccessibleDescription("Bad email");
    expect(password()).toHaveAccessibleDescription("Bad password");
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("shows an error for an unknown path or a hidden field above the button", async () => {
    answer(() => invalid("timezone", "hidden"));
    const { rerender } = render(<TestForm showHidden />);
    rerender(<TestForm />);
    await fillAndSend();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Bad timezone");
    expect(alert).toHaveTextContent("Bad hidden");
  });
});

describe("other failures", () => {
  it.each([
    [
      "a 429",
      () => refuse(429, "TOO_MANY_REQUESTS", {}, { "Retry-After": "290" }),
      "Too many attempts. Try again in 5 minutes.",
    ],
    [
      "a 429 without a time",
      () => refuse(429, "TOO_MANY_REQUESTS"),
      "Too many attempts. Try again later.",
    ],
    ["a 503", () => refuse(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
    ["a lost connection", () => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
    ["a code with its own words", () => refuse(401, "INVALID_CREDENTIALS"), "They don’t match."],
    [
      "anything else",
      () => refuse(500, "INTERNAL", { requestId: "req-1" }),
      "Something went wrong.Request ID: req-1",
    ],
  ])("explains %s and keeps what was typed", async (_name, response, text) => {
    answer(response);
    render(<TestForm />);
    await fillAndSend();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(text);
    expect(alert).not.toHaveTextContent("API text");
    expect(password()).toHaveValue("secret");
    expect(send()).toHaveFocus();
  });

  it("doesn't log anything", async () => {
    const log = vi.spyOn(console, "error");
    answer(() => refuse(500, "INTERNAL"));
    render(<TestForm />);
    await fillAndSend();
    await screen.findByRole("alert");

    expect(log).not.toHaveBeenCalled();
  });
});

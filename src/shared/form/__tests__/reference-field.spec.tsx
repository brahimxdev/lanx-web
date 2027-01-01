import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useForm, useWatch } from "react-hook-form";
import { beforeEach, expect, it } from "vitest";
import { useCountries } from "@/shared/api/reference";
import { queryClient, session } from "@/shared/api/session";
import { problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { COUNTRIES, answerReference } from "../../../../test/business";
import { server } from "../../../../test/server";
import { ReferenceField, toCountryOption } from "../reference-field";

interface Fields {
  readonly home: string | null;
}

const Form = ({ home, error }: { readonly home: string | null; readonly error?: string }) => {
  const { control } = useForm<Fields>({ defaultValues: { home } });
  const value = useWatch({ control, name: "home" });
  return (
    <>
      <ReferenceField
        label="Home country"
        name="home"
        control={control}
        list={useCountries()}
        toOption={toCountryOption}
        error={error}
      />
      <p>Value: {value ?? "none"}</p>
    </>
  );
};

const show = (home: string | null = null, error?: string) =>
  render(
    <QueryClientProvider client={queryClient}>
      <Form home={home} {...(error !== undefined && { error })} />
    </QueryClientProvider>,
  );
const field = () => screen.getByRole("combobox", { name: "Home country" });

beforeEach(() => {
  queryClient.clear();
  session.start(tokensFor("user-1", "token"));
});

it("is off while the list loads, and doesn't show the bare code", async () => {
  server.use(http.get(COUNTRIES, () => new Promise<HttpResponse<null>>(() => undefined)));
  show("NG");

  expect(field()).toBeDisabled();
  expect(field()).toHaveValue("");
  expect(field()).toHaveAttribute("placeholder", "Loading…");
});

it("shows the saved choice, and changes and clears the form's value", async () => {
  answerReference();
  show("NG");
  await waitFor(() => expect(field()).toHaveValue("Nigeria"));
  await userEvent.clear(field());
  expect(screen.getByText("Value: none")).toBeInTheDocument();
  await userEvent.type(field(), "Gha");
  await userEvent.click(await screen.findByRole("option", { name: "Ghana" }));

  expect(screen.getByText("Value: GH")).toBeInTheDocument();
});

it("keeps the code after a failure, and takes the focus once the list is here", async () => {
  server.use(http.get(COUNTRIES, () => problem(500, "INTERNAL")));
  show("NG");
  const again = await screen.findByRole("button", {
    name: "Try again to load the list for Home country",
  });
  expect(field()).toHaveAccessibleDescription("Couldn’t load the list.");
  expect(field()).toHaveValue("NG");
  answerReference();
  await userEvent.click(again);

  await waitFor(() => expect(field()).toHaveValue("Nigeria"));
  await waitFor(() => expect(field()).toHaveFocus());
});

it("shows its error", async () => {
  answerReference();
  show(null, "Choose a country.");

  await waitFor(() => expect(field()).toBeInvalid());
  expect(screen.getByRole("alert")).toHaveTextContent("Choose a country.");
});

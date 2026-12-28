import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { PASSWORD, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { server } from "../../../../test/server";
import { DEVICES, PHONE, THIS, answerDevices, openSecurity } from "./security-support";

const NO_PASSWORD = "You sign in with Google or GitHub, so there is no password to change.";
const changed = () => HttpResponse.json(tokensFor("user-1", "token-2"));

const answerChange = (...answers: (() => Response)[]) => {
  const sent: { readonly token: string | null; readonly body: unknown }[] = [];
  server.use(
    http.post(PASSWORD, async ({ request }) => {
      sent.push({ token: request.headers.get("Authorization"), body: await request.json() });
      return answers[Math.min(sent.length, answers.length) - 1]?.() as HttpResponse<null>;
    }),
  );
  return sent;
};
const current = () => screen.getByLabelText("Current password");
const next = () => screen.getByLabelText("New password");
const button = () => screen.getByRole("button", { name: "Change password" });
const change = async () => {
  await userEvent.type(current(), "old");
  await userEvent.type(next(), "correct horse{Enter}");
};
const expectChanged = async () =>
  expect((await screen.findAllByText("Password changed")).length).toBeGreaterThan(0);

it("changes the password, keeps the user signed in, empties the form and reloads the list", async () => {
  const sent = answerChange(changed);
  const seen = answerDevices(THIS, PHONE);
  const { session } = await openSecurity();
  await screen.findByText("Safari on iOS");
  answerDevices(THIS);
  await change();
  await expectChanged();

  expect(sent).toEqual([
    { token: "Bearer token-1", body: { currentPassword: "old", newPassword: "correct horse" } },
  ]);
  expect(session.accessToken()).toBe("token-2");
  expect(session.getState().status).toBe("signed-in");
  expect(current()).toHaveValue("");
  expect(next()).toHaveValue("");
  expect(screen.queryByText("Enter your current password.")).not.toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText("Safari on iOS")).not.toBeInTheDocument());
  expect(seen.lists).toBe(1);
});

it("says on the field that the current password is wrong, and stays signed in", async () => {
  answerDevices(THIS);
  const sent = answerChange(() => problem(401, "INVALID_CREDENTIALS"), changed);
  const { session } = await openSecurity();
  await change();

  await waitFor(() => expect(current()).toHaveFocus());
  expect(current()).toHaveAccessibleDescription("This isn’t your current password.");
  expect(next()).toHaveValue("correct horse");
  expect(session.getState().status).toBe("signed-in");
  expect(session.accessToken()).toBe("token-1");
  await userEvent.type(current(), "er{Enter}");
  await expectChanged();
  expect(sent).toHaveLength(2);
});

it("checks both fields before sending", async () => {
  answerDevices(THIS);
  const sent = answerChange(changed);
  await openSecurity();
  await userEvent.type(next(), "too short");
  await userEvent.click(button());

  await waitFor(() => expect(current()).toHaveFocus());
  expect(current()).toHaveAccessibleDescription("Enter your current password.");
  expect(next()).toHaveAccessibleDescription(/Use at least 10 characters\./);
  expect(sent).toHaveLength(0);
});

describe("an account without a password", () => {
  it("gets the explanation instead of the form", async () => {
    answerDevices(THIS);
    await openSecurity({ hasPassword: false });

    expect(screen.getByText(NO_PASSWORD)).toBeInTheDocument();
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
    expect(await screen.findByText("Chrome on macOS")).toBeInTheDocument();
  });

  it("gets it from the API's answer too", async () => {
    answerDevices(THIS);
    answerChange(() => problem(409, "AUTH_PASSWORD_NOT_SET"));
    await openSecurity();
    await change();

    expect(await screen.findByRole("alert")).toHaveTextContent(NO_PASSWORD);
  });
});

it("puts the API's messages beside their fields", async () => {
  answerDevices(THIS);
  answerChange(() =>
    HttpResponse.json(
      { errorCode: "VALIDATION_FAILED", errors: [{ path: "newPassword", message: "Refused" }] },
      { status: 422 },
    ),
  );
  await openSecurity();
  await change();

  await waitFor(() => expect(next()).toHaveAccessibleDescription(/Refused/));
});

it.each([
  [
    () =>
      HttpResponse.json(
        { errorCode: "TOO_MANY_REQUESTS" },
        { status: 429, headers: { "Retry-After": "600" } },
      ),
    "Too many attempts. Try again in 10 minutes.",
  ],
  [() => problem(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
  [() => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
  [() => problem(500, "INTERNAL"), "Something went wrong."],
])("keeps what was typed after another error, to be sent again (%#)", async (fail, message) => {
  answerDevices(THIS);
  answerChange(fail, changed);
  await openSecurity();
  await change();
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(next()).toHaveValue("correct horse");
  await userEvent.click(button());

  await expectChanged();
});

it("works when the devices can't be loaded", async () => {
  server.use(http.get(DEVICES, () => problem(500, "INTERNAL")));
  answerChange(changed);
  await openSecurity();
  await screen.findByRole("button", { name: "Retry" });
  await change();

  await expectChanged();
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
});

import { execFile } from "node:child_process";
import { promisify, stripVTControlCharacters } from "node:util";
import { expect } from "@playwright/test";

const run = promisify(execFile);

const workerLog = async (): Promise<string> => {
  const { stdout } = await run(
    "docker",
    ["compose", "-p", "lanx-server", "logs", "worker", "--no-log-prefix", "--since", "5m"],
    { maxBuffer: 32 * 1024 * 1024 },
  );
  return stripVTControlCharacters(stdout);
};

/** The code in the last email to this address. The worker prints it only with `MAIL_TRANSPORT=log`. */
export const mailCodeFor = async (address: string): Promise<string> => {
  let code = "";
  await expect
    .poll(
      async () => {
        const [, mail = ""] = (await workerLog()).split(` to ${address}`).slice(-2);
        code = /Enter this code[^:]*:\s*(\d{6})\b/.exec(mail)?.[1] ?? "";
        return code;
      },
      {
        message: `No code for ${address} in the worker's log. Is it running with MAIL_TRANSPORT=log?`,
        timeout: 15_000,
      },
    )
    .toMatch(/^\d{6}$/);
  return code;
};

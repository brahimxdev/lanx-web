import { useId, useRef, useState } from "react";
import { FormError } from "@/shared/form/form-error";
import { formatDateTime } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter } from "@/shared/ui/dialog";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Skeleton } from "@/shared/ui/skeleton";
import { toast } from "@/shared/ui/toast";
import { useDevices, useSignOutDevice, useSignOutOthers } from "../api";
import { type Device, currentFirst, deviceActionFor } from "../domain/device";

const METHODS: Readonly<Record<Device["signInMethod"], string>> = {
  password: "Password",
  oidc: "Google or GitHub",
};
const PANEL = "border-border bg-card divide-border rounded-panel divide-y border";
const BUSY = "data-disabled:pointer-events-none data-disabled:opacity-50";

const nameOf = ({ deviceLabel }: Device) => deviceLabel ?? "Unknown device";

interface DeviceRowProps {
  readonly device: Device;
  readonly timezone: string;
  readonly onSignOut: () => void;
}

const DeviceRow = ({ device, timezone, onSignOut }: DeviceRowProps) => {
  const details = [
    `Active ${formatDateTime(device.lastActiveAt, timezone)}`,
    METHODS[device.signInMethod],
    device.ip,
  ];
  return (
    <li className="flex items-center justify-between gap-4 p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold break-words">{nameOf(device)}</p>
        <p className="text-muted-foreground text-sm break-words">
          {details.filter(Boolean).join(" · ")}
        </p>
      </div>
      {deviceActionFor(device) === "sign-out" ? (
        <Button variant="outline" aria-label={`Sign out ${nameOf(device)}`} onClick={onSignOut}>
          Sign out
        </Button>
      ) : (
        <span className="bg-status-active text-status-active-foreground inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold">
          This device
        </span>
      )}
    </li>
  );
};

type Target = Device | "others";

const wordsFor = (target: Target) =>
  target === "others"
    ? {
        title: "Sign out all other devices?",
        description: "They will need to sign in again.",
        done: "Other devices are signed out",
      }
    : {
        title: `Sign out ${nameOf(target)}?`,
        description: "This device will need to sign in again.",
        done: `${nameOf(target)} is signed out`,
      };

export const DeviceList = ({ timezone }: { readonly timezone: string }) => {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const devices = useDevices();
  const signOutDevice = useSignOutDevice();
  const signOutOthers = useSignOutOthers();
  const [target, setTarget] = useState<Target>("others");
  const [isOpen, setIsOpen] = useState(false);
  const isSignedOut = useRef(false);
  const signOut = target === "others" ? signOutOthers : signOutDevice;
  const words = wordsFor(target);

  const ask = (next: Target) => {
    signOutDevice.reset();
    signOutOthers.reset();
    isSignedOut.current = false;
    setTarget(next);
    setIsOpen(true);
  };

  const finish = () => {
    isSignedOut.current = true;
    setIsOpen(false);
    toast.success({ title: words.done });
  };

  const confirm = () => {
    if (target === "others") signOutOthers.mutate(undefined, { onSuccess: finish });
    else signOutDevice.mutate(target.id, { onSuccess: finish });
  };

  const content = () => {
    if (devices.data !== undefined) {
      return (
        <ul className={PANEL}>
          {currentFirst(devices.data).map((device) => (
            <DeviceRow
              key={device.id}
              device={device}
              timezone={timezone}
              onSignOut={() => ask(device)}
            />
          ))}
        </ul>
      );
    }
    if (devices.isError) {
      return (
        <ErrorMessage
          error={devices.error}
          action={
            <Button
              variant="outline"
              disabled={devices.isFetching}
              focusableWhenDisabled
              onClick={() => void devices.refetch()}
              className={BUSY}
            >
              Retry
            </Button>
          }
        />
      );
    }
    return (
      <div className={PANEL}>
        <output className="sr-only">Loading</output>
        {[1, 2, 3].map((row) => (
          <div key={row} className="flex flex-col gap-1 p-4">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="w-64 max-w-full" />
          </div>
        ))}
      </div>
    );
  };

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h2
          ref={headingRef}
          id={titleId}
          tabIndex={-1}
          className="text-lg/7 font-semibold outline-none"
        >
          Devices
        </h2>
        {devices.data?.some((device) => deviceActionFor(device) !== null) && (
          <Button
            variant="ghost"
            onClick={() => ask("others")}
            className="text-destructive px-0 hover:bg-transparent hover:underline"
          >
            Sign out all other devices
          </Button>
        )}
      </div>
      {content()}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          title={words.title}
          finalFocus={() => (isSignedOut.current ? headingRef.current : true)}
        >
          <DialogDescription>{words.description}</DialogDescription>
          {signOut.isError && (
            <FormError form={{ formError: signOut.error, unplacedErrors: [], hasSummary: false }} />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={signOut.isPending}
              focusableWhenDisabled
              aria-busy={signOut.isPending}
              onClick={confirm}
              className={BUSY}
            >
              Sign out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};

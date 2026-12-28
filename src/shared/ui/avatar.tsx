import { useState } from "react";
import type { User } from "@/shared/api/session";
import { cn } from "@/shared/lib/cn";

const SIZES = { small: "size-8 text-xs", large: "size-16 text-lg" };

type AvatarUser = Pick<User, "firstName" | "lastName" | "avatarUrl">;

const initialsOf = ({ firstName, lastName }: AvatarUser): string =>
  [firstName, lastName ?? ""].map((name) => /^./u.exec(name)?.[0].toUpperCase() ?? "").join("");

interface AvatarProps {
  readonly user: AvatarUser;
  readonly size?: keyof typeof SIZES;
}

/** Decorative: the name is always beside it. */
export const Avatar = ({ user, size = "small" }: AvatarProps) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { avatarUrl } = user;

  return (
    <span
      aria-hidden
      className={cn(
        "bg-primary text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold",
        SIZES[size],
      )}
    >
      {avatarUrl === null || avatarUrl === failedUrl ? (
        initialsOf(user)
      ) : (
        <img
          src={avatarUrl}
          alt=""
          onError={() => setFailedUrl(avatarUrl)}
          className="size-full object-cover"
        />
      )}
    </span>
  );
};

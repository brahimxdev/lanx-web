import { Image } from "lucide-react";
import { useState } from "react";

export const LogoPreview = ({ url }: { readonly url: string | null }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  return (
    <span
      aria-hidden
      className="border-border bg-card text-muted-foreground rounded-control flex size-16 items-center justify-center overflow-hidden border"
    >
      {url === null || url === failedUrl ? (
        <Image strokeWidth={1.75} />
      ) : (
        <img
          src={url}
          alt=""
          onError={() => setFailedUrl(url)}
          className="size-full object-contain"
        />
      )}
    </span>
  );
};

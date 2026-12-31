import { type ComponentType, useState } from "react";
import { toast } from "@/shared/ui/toast";

/** Loads a popup's content on the first press, or sooner through `preload`. */
export const usePopupOnDemand = <Props>(load: () => Promise<ComponentType<Props>>) => {
  const [isOpen, setIsOpen] = useState(false);
  const [Content, setContent] = useState<ComponentType<Props> | null>(null);

  const loadContent = async () => {
    const loaded = await load();
    setContent(() => loaded);
  };

  const preload = () => {
    loadContent().catch(() => undefined);
  };

  const onOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open || Content) return;
    loadContent().catch(() => {
      setIsOpen(false);
      toast.error({
        title: "Couldn’t open the menu",
        description: "Check your connection, then reload the page.",
      });
    });
  };

  return { Content, isOpen, onOpenChange, preload };
};

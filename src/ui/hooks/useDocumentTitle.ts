import { useEffect } from "react";

// Sets the tab's title while a screen is shown. Without a title the tab keeps
// the one it has: a screen that is still loading does not know its name yet.

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
}

"use client";

import { useCallback, useEffect, useState } from "react";

interface UseNavigationGuardOptions {
  shouldBlock: boolean;
  message?: string;
  /** Opt-in interception of same-origin links for forms outside the listing editor. */
  onNavigate?: (href: string) => void;
}

const DEFAULT_MESSAGE = "You have unsaved changes. Leave without saving?";

/**
 * Generic "warn before losing unsaved work" guard — not specific to the
 * Property Editor, so any future dashboard form (Company Profile, Account
 * Settings) can adopt it the same way. Covers two exit paths:
 *
 *  - Leaving the page entirely (tab close, refresh, typed URL) via the native
 *    `beforeunload` prompt — browsers show their own generic text for this,
 *    never a custom message, which is why `message` only applies below.
 *  - In-app navigation the consumer itself initiates (a Cancel/Back button, a
 *    breadcrumb) — wrap whatever the control would otherwise do directly in
 *    `guardNavigation(action)`; it runs immediately when nothing is unsaved,
 *    or holds the action and opens a confirmation dialog when it is.
 *
 * Consumers can opt into same-origin link interception with onNavigate.
 * Modified clicks, downloads, external destinations and in-page hash links keep
 * their native behavior. Pair with NavigationGuardDialog for confirmation.
 */
export function useNavigationGuard({
  shouldBlock,
  message = DEFAULT_MESSAGE,
  onNavigate,
}: UseNavigationGuardOptions) {
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    if (!shouldBlock) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      // Legacy browsers require a truthy returnValue to trigger the native prompt.
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [shouldBlock]);

  const guardNavigation = useCallback(
    (action: () => void) => {
      if (shouldBlock) {
        setPendingAction(() => action);
      } else {
        action();
      }
    },
    [shouldBlock],
  );

  const confirmNavigation = useCallback(() => {
    pendingAction?.();
    setPendingAction(null);
  }, [pendingAction]);

  const cancelNavigation = useCallback(() => setPendingAction(null), []);

  useEffect(() => {
    if (!shouldBlock || !onNavigate) return;
    function intercept(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.download ||
        (anchor.target && anchor.target !== "_self")
      )
        return;
      const url = new URL(anchor.href, window.location.href);
      if (
        url.origin !== window.location.origin ||
        (url.pathname === window.location.pathname &&
          url.search === window.location.search)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      guardNavigation(() => onNavigate?.(url.pathname + url.search + url.hash));
    }
    document.addEventListener("click", intercept, true);
    return () => document.removeEventListener("click", intercept, true);
  }, [shouldBlock, onNavigate, guardNavigation]);

  return {
    isDialogOpen: pendingAction !== null,
    message,
    guardNavigation,
    confirmNavigation,
    cancelNavigation,
  };
}

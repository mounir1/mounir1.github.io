import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { confirmDiscard, setDirty } from "@/components/admin/dirty-guard";

const CONTROL_ROLES = '[role="switch"],[role="checkbox"],[role="radio"],[role="option"],[role="menuitem"],[role="slider"]';

/**
 * Drop-in for the shadcn DialogContent in admin edit forms. Any typing or
 * control change inside marks the dialog dirty; Escape, an outside click or
 * the × button then ask before discarding. Submitting closes the dialog
 * through its own state, which is not intercepted.
 */
export const GuardedDialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, onEscapeKeyDown, onInteractOutside, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
  const key = React.useId();
  const dirtyRef = React.useRef(false);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const bypass = React.useRef(false);

  React.useEffect(() => () => setDirty(key, false), [key]);

  const markDirty = () => {
    if (!dirtyRef.current) {
      dirtyRef.current = true;
      setDirty(key, true);
    }
  };

  // The wrapper stays mounted while the dialog is closed, so state is reset on
  // every open and close (including a close caused by a successful submit).
  const reset = () => {
    dirtyRef.current = false;
    bypass.current = false;
    setDirty(key, false);
  };

  const guard = (e: { preventDefault: () => void }) => {
    if (!dirtyRef.current || bypass.current) return;
    e.preventDefault();
    void confirmDiscard().then((ok) => {
      if (!ok) return;
      bypass.current = true;
      dirtyRef.current = false;
      setDirty(key, false);
      closeRef.current?.click();
    });
  };

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
          className,
        )}
        onInputCapture={markDirty}
        onChangeCapture={markDirty}
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest?.(CONTROL_ROLES)) markDirty();
        }}
        onOpenAutoFocus={(e) => {
          onOpenAutoFocus?.(e);
          reset();
        }}
        onCloseAutoFocus={(e) => {
          onCloseAutoFocus?.(e);
          reset();
        }}
        onEscapeKeyDown={(e) => {
          onEscapeKeyDown?.(e);
          guard(e);
        }}
        onInteractOutside={(e) => {
          onInteractOutside?.(e);
          guard(e);
        }}
        {...props}
      >
        {children}
        <button
          type="button"
          onClick={(e) => {
            if (dirtyRef.current && !bypass.current) guard(e);
            else closeRef.current?.click();
          }}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>
        <DialogPrimitive.Close ref={closeRef} className="hidden" tabIndex={-1} aria-hidden="true" />
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});
GuardedDialogContent.displayName = "GuardedDialogContent";

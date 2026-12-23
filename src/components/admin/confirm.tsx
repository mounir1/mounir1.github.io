import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerConfirmHost, type PendingConfirm } from "@/components/admin/confirm-store";

export function ConfirmHost() {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    registerConfirmHost((p) => {
      setTyped("");
      setPending(p);
    });
    return () => registerConfirmHost(null);
  }, []);

  const close = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };
  const blocked = !!pending?.requireText && typed !== pending.requireText;

  return (
    <Dialog open={pending !== null} onOpenChange={(open) => !open && close(false)}>
      {pending && (
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{pending.title}</DialogTitle>
            {pending.description && <DialogDescription>{pending.description}</DialogDescription>}
          </DialogHeader>
          {pending.requireText && (
            <div className="space-y-2">
              <Label htmlFor="confirm-text" className="text-sm">
                Type <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{pending.requireText}</code> to continue
              </Label>
              <Input id="confirm-text" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button
              variant={pending.destructive ? "destructive" : "default"}
              disabled={blocked}
              onClick={() => close(true)}
              autoFocus={!pending.requireText}
            >
              {pending.confirmLabel ?? "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

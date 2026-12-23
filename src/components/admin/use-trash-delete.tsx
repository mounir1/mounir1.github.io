import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { confirmAction } from "@/components/admin/confirm-store";
import { logAdminEvent } from "@/lib/admin-events";
import { TrashUnavailableError, deletePermanently, moveToTrash, restoreFromTrash } from "@/lib/admin-trash";

/**
 * One delete flow for every admin tab: styled confirm → move to Trash → toast
 * with Undo. If the trash rules are not deployed yet, it says so and asks
 * before deleting for good, instead of failing or deleting silently.
 */
export function useTrashDelete() {
  const { toast } = useToast();

  return async function remove(collection: string, id: string, label: string, noun = "item"): Promise<boolean> {
    const ok = await confirmAction({
      title: `Delete ${noun}?`,
      description: `"${label}" will be moved to Trash. You can restore it from Data & Trash.`,
      confirmLabel: "Move to Trash",
      destructive: true,
    });
    if (!ok) return false;

    try {
      const trashId = await moveToTrash(collection, id, label);
      logAdminEvent("content.deleted", `Moved ${noun} "${label}" to Trash`, collection, id);
      toast({
        title: `${noun[0].toUpperCase()}${noun.slice(1)} moved to Trash`,
        description: label,
        action: (
          <ToastAction
            altText="Undo delete"
            onClick={() =>
              restoreFromTrash(trashId).then(() => logAdminEvent("content.restored", `Restored ${noun} "${label}"`, collection, id)).catch((e) =>
                toast({ title: "Could not restore", description: String(e), variant: "destructive" }),
              )
            }
          >
            Undo
          </ToastAction>
        ),
      });
      return true;
    } catch (err) {
      if (!(err instanceof TrashUnavailableError)) {
        toast({ title: `Failed to delete ${noun}`, description: String(err), variant: "destructive" });
        return false;
      }
      const hard = await confirmAction({
        title: "Trash is not set up yet",
        description: `Deploy firestore.rules to enable restorable deletes. Delete "${label}" permanently instead?`,
        confirmLabel: "Delete permanently",
        destructive: true,
      });
      if (!hard) return false;
      try {
        await deletePermanently(collection, id);
        logAdminEvent("content.purged", `Permanently deleted ${noun} "${label}"`, collection, id);
        toast({ title: `${noun[0].toUpperCase()}${noun.slice(1)} deleted`, description: label });
        return true;
      } catch (e) {
        toast({ title: `Failed to delete ${noun}`, description: String(e), variant: "destructive" });
        return false;
      }
    }
  };
}

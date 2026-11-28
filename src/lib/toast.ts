/** Tiny toast store (the app's stand-in for sonner). Rendered by <Toaster />. */
export interface ToastItem {
  id: number;
  kind: "success" | "error" | "info";
  title: string;
  description?: string;
}

type Listener = (items: ToastItem[]) => void;
const listeners = new Set<Listener>();
let items: ToastItem[] = [];
let next = 1;

function push(kind: ToastItem["kind"], title: string, opts?: { description?: string; duration?: number }) {
  const item: ToastItem = { id: next++, kind, title, description: opts?.description };
  items = [...items.slice(-2), item];
  listeners.forEach((l) => l(items));
  setTimeout(() => dismiss(item.id), opts?.duration ?? (kind === "error" ? 5000 : 3200));
}

export function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  listeners.forEach((l) => l(items));
}

export function subscribeToasts(l: Listener) {
  listeners.add(l);
  l(items);
  return () => {
    listeners.delete(l);
  };
}

export const toast = {
  success: (title: string, opts?: { description?: string; duration?: number }) => push("success", title, opts),
  error: (title: string, opts?: { description?: string; duration?: number }) => push("error", title, opts),
  info: (title: string, opts?: { description?: string; duration?: number }) => push("info", title, opts),
};

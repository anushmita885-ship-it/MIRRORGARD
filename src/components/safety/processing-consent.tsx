import { useEffect, useState } from "react";
import { View } from "react-native";
import { Fingerprint, Lock, ShieldCheck } from "lucide-react-native";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { IconTile } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { getSafetySettings, updateSafetySettings } from "@/lib/safety";

/*
 * "User consent before processing sensitive evidence" (data.md §9).
 * The first time a file is added on this device, we explain what happens to it.
 */

let resolver: ((ok: boolean) => void) | null = null;
let decision: boolean | null = null;
const listeners = new Set<(open: boolean) => void>();

export function requestProcessingConsent(): Promise<boolean> {
  if (getSafetySettings().processingConsentAt) return Promise.resolve(true);
  return new Promise((resolve) => {
    resolver?.(false);
    resolver = resolve;
    decision = null;
    listeners.forEach((l) => l(true));
  });
}

/** Records the first answer and starts closing the sheet; `finish` reports it once the sheet is gone. */
function settle(ok: boolean) {
  if (decision !== null) return; // e.g. a backdrop tap while it's already closing
  if (ok) updateSafetySettings({ processingConsentAt: new Date().toISOString() });
  decision = ok;
  listeners.forEach((l) => l(false));
}

/**
 * The caller opens the photo picker as soon as this resolves. On iOS that must
 * wait until the sheet's modal has been dismissed (otherwise the picker is
 * presented on the closing modal, may vanish, and Cancel leaves an invisible
 * modal that freezes the app), plus a moment for UIKit to finish the dismissal.
 */
function finish() {
  const resolve = resolver;
  const ok = decision === true;
  resolver = null;
  decision = null;
  if (resolve) setTimeout(() => resolve(ok), 150);
}

const POINTS = [
  { icon: Fingerprint, title: "Fingerprinted on your phone", body: "We compute file hashes and visual fingerprints here, on this device." },
  { icon: Lock, title: "Stored privately", body: "Files stay in this app's private storage. You can delete them at any time." },
  {
    icon: ShieldCheck,
    title: "Never shared automatically",
    body: "Nothing leaves this phone unless you export or report it, or turn on server analysis for your own MIRRORGARD server.",
  },
];

/** Mounted once at the root. */
export function ProcessingConsentHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    listeners.add(setOpen);
    return () => {
      listeners.delete(setOpen);
    };
  }, []);
  return (
    <Sheet
      open={open}
      onClose={() => settle(false)}
      onClosed={finish}
      title="Before you add files"
      description="MIRRORGARD needs to read the files you add so it can protect and analyse them."
      footer={
        <>
          <Button block size="lg" onPress={() => settle(true)}>
            I understand, continue
          </Button>
          <Button block variant="ghost" onPress={() => settle(false)}>
            Not now
          </Button>
        </>
      }
    >
      {POINTS.map((p) => (
        <View key={p.title} style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}>
          <IconTile icon={p.icon} size={40} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong">{p.title}</Text>
            <Text variant="callout" tone="muted">
              {p.body}
            </Text>
          </View>
        </View>
      ))}
    </Sheet>
  );
}

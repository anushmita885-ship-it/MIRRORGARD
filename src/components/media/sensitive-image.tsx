import { useState } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { SvgXml } from "react-native-svg";
import { Eye, EyeOff, ImageOff } from "lucide-react-native";
import { Button } from "@/components/ui/button";
import { CheckRow } from "@/components/ui/inputs";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import { SVG_DATA_PREFIX } from "@/lib/api/mock/placeholders";
import { haptic } from "@/lib/haptics";
import { useBlobUrl } from "@/lib/queries";
import { setWarnedThisSession, useSafetySettings, warnedThisSession } from "@/lib/safety";
import { alpha, radius, useTheme } from "@/theme";

function WarningSheet({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: () => void }) {
  const [dontAsk, setDontAsk] = useState(false);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="View this image?"
      description="It may be upsetting to see. Take a breath — you can hide it again at any time."
      footer={
        <>
          <Button
            block
            size="lg"
            icon={Eye}
            onPress={() => {
              if (dontAsk) setWarnedThisSession();
              onClose();
              onConfirm();
            }}
          >
            View image
          </Button>
          <Button block variant="ghost" onPress={onClose}>
            Not now
          </Button>
        </>
      }
    >
      <CheckRow checked={dontAsk} onChange={setDontAsk}>
        <Text variant="callout" tone="muted">
          Don&apos;t ask again until I leave the app
        </Text>
      </CheckRow>
    </Sheet>
  );
}

/** Reveal state for sensitive media: honours blur-by-default + warnings, and logs reveals in the audit trail. */
export function useReveal(sensitive: boolean, evidenceId?: string) {
  const { blurByDefault, contentWarnings } = useSafetySettings();
  const [revealed, setRevealed] = useState(false);
  const [asking, setAsking] = useState(false);
  const hidden = sensitive && blurByDefault && !revealed;
  const reveal = () => {
    setRevealed(true);
    haptic.tap();
    if (evidenceId) void api.evidence.logView(evidenceId);
  };
  return {
    hidden,
    canHide: sensitive && blurByDefault && revealed,
    request: () => (contentWarnings && !warnedThisSession() ? setAsking(true) : reveal()),
    hide: () => setRevealed(false),
    sheet: <WarningSheet open={asking} onClose={() => setAsking(false)} onConfirm={reveal} />,
  };
}

export function MediaImage({ uri, fit = "cover", blurred }: { uri: string; fit?: "cover" | "contain"; blurred?: boolean }) {
  const { colors: c } = useTheme();
  if (uri.startsWith(SVG_DATA_PREFIX)) {
    const xml = decodeURIComponent(uri.slice(SVG_DATA_PREFIX.length));
    return (
      <View style={StyleSheet.absoluteFill}>
        <SvgXml xml={xml} width="100%" height="100%" preserveAspectRatio={fit === "cover" ? "xMidYMid slice" : "xMidYMid meet"} />
        {!!blurred && <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha(c.mutedStrong, 0.94) }]} />}
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[StyleSheet.absoluteFill, blurred && { transform: [{ scale: 1.2 }] }]}
      contentFit={fit}
      blurRadius={blurred ? 70 : 0}
      transition={160}
      cachePolicy="none"
      accessibilityIgnoresInvertColors
    />
  );
}

export interface SensitiveImageProps {
  blobKey?: string;
  uri?: string;
  alt: string;
  sensitive?: boolean;
  evidenceId?: string;
  fit?: "cover" | "contain";
  /** Small tiles: no labels, no reveal (they live inside another pressable) */
  thumbnail?: boolean;
  style?: StyleProp<ViewStyle>;
  rounded?: number;
}

/** Stored media. Sensitive items stay blurred until the person chooses to look. */
export function SensitiveImage({ blobKey, uri: directUri, alt, sensitive = false, evidenceId, fit = "cover", thumbnail, style, rounded = radius.lg }: SensitiveImageProps) {
  const { colors: c } = useTheme();
  const { data, isLoading, isError } = useBlobUrl(directUri ? undefined : blobKey);
  const uri = directUri ?? data;
  const { hidden, canHide, request, hide, sheet } = useReveal(sensitive, evidenceId);

  return (
    <View style={[{ overflow: "hidden", borderRadius: rounded, backgroundColor: c.muted }, style]} accessibilityLabel={hidden ? `${alt} (hidden)` : alt} accessibilityRole="image">
      {!!isLoading && !directUri ? (
        <Skeleton height={9999} rounded={0} style={StyleSheet.absoluteFill} />
      ) : !uri || isError ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
          <ImageOff size={thumbnail ? 18 : 26} color={c.textSubtle} />
        </View>
      ) : (
        <MediaImage uri={uri} fit={fit} blurred={hidden} />
      )}

      {!!hidden && uri && thumbnail && (
        // Thumbnails sit inside another pressable tile, so this overlay must not be a button itself.
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: alpha(c.card, 0.85), alignItems: "center", justifyContent: "center" }}>
            <EyeOff size={15} color={c.text} />
          </View>
        </View>
      )}
      {!!hidden && uri && !thumbnail && (
        <Pressable
          onPress={request}
          accessibilityRole="button"
          accessibilityLabel={`Show ${alt}`}
          style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", gap: 8 }]}
        >
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: alpha(c.card, 0.85), alignItems: "center", justifyContent: "center" }}>
            <EyeOff size={20} color={c.text} />
          </View>
          <View style={{ alignItems: "center", gap: 2 }}>
            <Text variant="bodyStrong">Hidden for your safety</Text>
            <Text variant="caption" tone="muted">
              Tap to view
            </Text>
          </View>
        </Pressable>
      )}

      {!!canHide && !thumbnail && (
        <Pressable
          onPress={hide}
          accessibilityRole="button"
          accessibilityLabel="Hide image"
          hitSlop={8}
          style={{ position: "absolute", top: 10, right: 10, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 32, borderRadius: 16, backgroundColor: alpha(c.card, 0.9) }}
        >
          <EyeOff size={14} color={c.text} />
          <Text variant="label">Hide</Text>
        </Pressable>
      )}
      {sheet}
    </View>
  );
}

import { useState } from "react";
import { View } from "react-native";
import { FileText, ImagePlus, Images, Video, X } from "lucide-react-native";
import { requestProcessingConsent } from "@/components/safety/processing-consent";
import { Button, IconButton } from "@/components/ui/button";
import { IconTile } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import type { LocalFile } from "@/lib/api/types";
import { formatBytes, pickDocuments, pickFromLibrary } from "@/lib/files";
import { isImage, isVideo } from "@/lib/imaging/media";
import { toast } from "@/lib/toast";
import { radius, useTheme } from "@/theme";
import { SensitiveImage } from "./sensitive-image";

/** Ask for consent (first time only), then open the photo library or Files. */
export async function pickFile(source: "library" | "files", opts: { allowVideo?: boolean; types?: string[] } = {}) {
  if (!(await requestProcessingConsent())) return undefined;
  try {
    const files = source === "library" ? await pickFromLibrary({ allowVideo: opts.allowVideo ?? true }) : await pickDocuments({ types: opts.types });
    return files[0];
  } catch (e) {
    toast.error("Couldn't open that file", { description: (e as Error).message });
    return undefined;
  }
}

export function FilePickerCard({
  value,
  onChange,
  title = "Add a photo or video",
  hint = "From your gallery or the Files app",
  allowVideo = true,
  types,
  sensitive = true,
}: {
  value?: LocalFile;
  onChange: (file?: LocalFile) => void;
  title?: string;
  hint?: string;
  allowVideo?: boolean;
  types?: string[];
  /** Blur the preview of the picked file */
  sensitive?: boolean;
}) {
  const { colors: c } = useTheme();
  const [busy, setBusy] = useState<"library" | "files" | null>(null);

  const pick = async (source: "library" | "files") => {
    setBusy(source);
    const f = await pickFile(source, { allowVideo, types });
    setBusy(null);
    if (f) onChange(f);
  };

  if (value) {
    return (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          padding: 12,
          borderRadius: radius.lg,
          backgroundColor: c.card,
          borderWidth: 1,
          borderColor: c.border,
        }}
      >
        {isImage(value.mimeType) ? (
          <SensitiveImage uri={value.uri} alt={value.name} sensitive={sensitive} thumbnail style={{ width: 64, height: 64 }} rounded={radius.md} />
        ) : (
          <IconTile icon={isVideo(value.mimeType) ? Video : FileText} size={64} />
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {value.name}
          </Text>
          <Text variant="caption" tone="muted">
            {formatBytes(value.size)}
            {value.mimeType ? ` · ${value.mimeType.split("/")[1]?.toUpperCase()}` : ""}
          </Text>
        </View>
        <IconButton icon={X} variant="ghost" size={36} accessibilityLabel="Remove file" onPress={() => onChange(undefined)} />
      </View>
    );
  }

  return (
    <View
      style={{
        alignItems: "center",
        gap: 12,
        paddingVertical: 22,
        paddingHorizontal: 16,
        borderRadius: radius.xl,
        borderWidth: 1.5,
        borderStyle: "dashed",
        borderColor: c.borderStrong,
        backgroundColor: c.card,
      }}
    >
      <IconTile icon={ImagePlus} size={48} />
      <View style={{ alignItems: "center", gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="muted" align="center">
          {hint}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button size="sm" variant="secondary" icon={Images} loading={busy === "library"} onPress={() => pick("library")}>
          Gallery
        </Button>
        <Button size="sm" variant="outline" icon={FileText} loading={busy === "files"} onPress={() => pick("files")}>
          Files
        </Button>
      </View>
      {busy === "library" && (
        <Text variant="caption" tone="muted" align="center">
          Getting your photo… Photos kept in iCloud download first, which can take a little while.
        </Text>
      )}
    </View>
  );
}

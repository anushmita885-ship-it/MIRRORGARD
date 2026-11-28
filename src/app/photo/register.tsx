import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Fingerprint, Lock, ShieldPlus } from "lucide-react-native";
import { ConsentFields, EMPTY_DECLARATION } from "@/components/domain/consent";
import { FilePickerCard } from "@/components/media/file-picker";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { Field, OptionCard, TextField } from "@/components/ui/inputs";
import { Text } from "@/components/ui/text";
import { api } from "@/lib/api";
import type { ConsentDeclaration, LocalFile } from "@/lib/api/types";
import { haptic } from "@/lib/haptics";
import { useApiMutation } from "@/lib/queries";

export default function RegisterPhoto() {
  const [file, setFile] = useState<LocalFile>();
  const [title, setTitle] = useState("");
  const [storeCopy, setStoreCopy] = useState(false);
  const [consent, setConsent] = useState<ConsentDeclaration>(EMPTY_DECLARATION);
  const register = useApiMutation(api.media.register, { success: "Photo protected. Its Image DNA is saved." });

  const submit = async () => {
    if (!file) return;
    const m = await register.mutateAsync({ file, title: title.trim() || file.name.replace(/\.[a-z0-9]+$/i, ""), consent, storeCopy });
    haptic.success();
    router.replace({ pathname: "/photo/[id]", params: { id: m.id } });
  };

  return (
    <StackScreen
      modal
      title="Protect a photo"
      footer={
        <Button size="lg" block style={{ flex: 1 }} icon={ShieldPlus} disabled={!file} loading={register.isPending} onPress={submit}>
          {register.isPending ? "Creating Image DNA…" : "Protect this photo"}
        </Button>
      }
    >
      <PageIntro
        title="Register your original"
        body="We create its Image DNA (fingerprints) on this phone. Later, edited, cropped or recompressed copies can be matched back to it."
      />
      <FilePickerCard value={file} onChange={setFile} title="Choose the original photo or video" />
      <TextField label="Name it" value={title} onChangeText={setTitle} placeholder="e.g. Graduation portrait" />

      <Field label="What should we keep?">
        <View style={{ gap: 8 }}>
          <OptionCard
            icon={Fingerprint}
            title="Fingerprint only"
            hint="Recommended for intimate photos. We keep the Image DNA, never the photo itself."
            selected={!storeCopy}
            onPress={() => setStoreCopy(false)}
          />
          <OptionCard
            icon={Lock}
            title="Fingerprint and a private copy"
            hint="Keeps the original in this app's private storage, so you can compare images side by side."
            selected={storeCopy}
            onPress={() => setStoreCopy(true)}
          />
        </View>
      </Field>

      <View style={{ gap: 6, marginTop: 6 }}>
        <Text variant="subheading">How you shared it (optional)</Text>
        <Text variant="callout" tone="muted">
          Starts your consent ledger for this photo: a timestamped record of what you agreed to.
        </Text>
      </View>
      <ConsentFields value={consent} onChange={setConsent} />
    </StackScreen>
  );
}

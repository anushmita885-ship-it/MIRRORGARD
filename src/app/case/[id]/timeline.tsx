import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { History, Plus } from "lucide-react-native";
import { Timeline } from "@/components/domain/timeline";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/inputs";
import { Sheet } from "@/components/ui/sheet";
import { Card, EmptyState, Skeleton } from "@/components/ui/surface";
import { api } from "@/lib/api";
import { useApiMutation, useTimeline } from "@/lib/queries";

export default function CaseTimeline() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading } = useTimeline(id);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const add = useApiMutation((text: string) => api.incidents.addNote(id, text), { success: "Note added" });

  return (
    <StackScreen
      title="Timeline"
      refreshable
      footer={
        <Button size="lg" variant="secondary" block style={{ flex: 1 }} icon={Plus} onPress={() => setOpen(true)}>
          Add a note
        </Button>
      }
    >
      <PageIntro title="Everything, in order" body="Each step is timestamped automatically, so you have a clear record of what happened and when." />
      {isLoading ? (
        <Skeleton height={300} rounded={20} />
      ) : data?.length ? (
        <Card>
          <Timeline events={data} />
        </Card>
      ) : (
        <EmptyState icon={History} title="No activity yet" />
      )}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Add a note"
        description="For calls, emails, police visits, or anything else worth remembering."
        footer={
          <Button
            block
            size="lg"
            disabled={!note.trim()}
            loading={add.isPending}
            onPress={async () => {
              await add.mutateAsync(note.trim());
              setNote("");
              setOpen(false);
            }}
          >
            Add note
          </Button>
        }
      >
        <TextField value={note} onChangeText={setNote} multiline autoFocus placeholder="What happened?" />
      </Sheet>
    </StackScreen>
  );
}

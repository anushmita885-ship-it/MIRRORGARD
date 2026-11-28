import { router } from "expo-router";
import { Compass } from "lucide-react-native";
import { StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";

export default function NotFound() {
  return (
    <StackScreen>
      <EmptyState icon={Compass} title="This page doesn't exist" body="It may have moved, or the link is out of date." action={<Button onPress={() => router.replace("/")}>Go home</Button>} />
    </StackScreen>
  );
}

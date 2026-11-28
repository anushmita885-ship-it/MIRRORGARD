import { Pill } from "@/components/ui/surface";
import { useBackendStatus } from "@/lib/api/backend";

export function ServerStatusPill() {
  const status = useBackendStatus();
  if (status.state === "online") return <Pill tone="success" dot size="sm">Connected</Pill>;
  if (status.state === "checking") return <Pill tone="info" dot size="sm">Checking</Pill>;
  if (status.state === "offline") return <Pill tone="warning" dot size="sm">Unreachable</Pill>;
  return <Pill size="sm">Not set up</Pill>;
}

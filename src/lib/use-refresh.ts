import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

/** Pull-to-refresh: refetches every active query (files excepted). */
export function useRefresh() {
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "file" });
    } finally {
      setRefreshing(false);
    }
  };
  return { refreshing, onRefresh };
}

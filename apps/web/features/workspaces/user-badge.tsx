"use client";

import { useMe } from "./hooks";

export function UserBadge() {
  const { data } = useMe();
  if (!data) return null;
  return <span className="text-xs text-muted-foreground">{data.displayName ?? data.email}</span>;
}

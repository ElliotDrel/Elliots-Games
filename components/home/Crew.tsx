"use client";

import { groupLink } from "@/components/hub/links";
import { useHub } from "@/lib/hub/useHub";

/** Goes straight to the group when this device knows exactly one. */
export default function Crew({ className }: { className?: string }) {
  const { groups } = useHub();
  const only = groups.length === 1 ? groups[0] : null;
  return (
    <a className={className} href={only ? groupLink(only.id) : "/groups"}>
      {only ? `Open ${only.name}` : groups.length ? "Open your groups" : "Set up your group"}
    </a>
  );
}

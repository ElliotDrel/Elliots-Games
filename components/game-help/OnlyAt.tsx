"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Mafia's screens share one layout. Secret and active screens have their own paths. */
export function OnlyAt({ path, children }: { path: string; children: ReactNode }) {
	return usePathname() === path ? children : null;
}

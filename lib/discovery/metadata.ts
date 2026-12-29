import type { Metadata } from "next";
import { preview } from "@/lib/preview";
import { guideAt } from "./guides";

export function guideMetadata(path: string): Metadata {
  const guide = guideAt(path);
  return guide ? preview(path, `${guide.title} | Elliot’s Games`, guide.description) : {};
}

import type { Metadata } from "next";
import Room from "@/games/impostor-online/Room";
import { preview } from "@/lib/preview";

// The preview stays the same for every link, so a pasted invitation reveals nothing about the room.
export const metadata: Metadata = {
  ...preview(
    "/impostor/room",
    "Join an Impostor game",
    "Everyone gets a secret on their own phone. One of you is bluffing.",
    "impostor",
  ),
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Room />;
}

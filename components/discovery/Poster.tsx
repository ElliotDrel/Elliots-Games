import type { ComponentProps } from "react";
import LidArt from "@/components/home/LidArt";
import impostor from "./art/impostor.svg";
import manicMinute from "./art/manic-minute.svg";
import nightShift from "./art/night-shift.svg";
import paircast from "./art/paircast.svg";
import styles from "./discovery.module.css";

const posters: Partial<Record<string, readonly [src: string, alt: string]>> = {
  "manic-minute": [manicMinute.src, "Two speech bubbles above a red bell"],
  mafia: ["/mafia/art/cover.svg", "A figure in a fedora and trench coat in front of a huge moon"],
  "night-shift": [nightShift.src, "A masked thief tiptoes over a laser toward a ruby in a museum"],
  impostor: [
    impostor.src,
    "A crowd of smiling yellow faces, and a red one lowering its yellow mask",
  ],
  paircast: [paircast.src, "A red and a blue walkie-talkie over a board of words"],
};

/** Full-height art for a game. One without a poster uses the picture from its homepage box. */
export default function Poster({ slug }: { slug: string }) {
  const poster = posters[slug];
  return (
    <div className={styles.poster}>
      {poster ? (
        // biome-ignore lint/performance/noImgElement: These are static SVGs, so there's nothing to optimize.
        <img src={poster[0]} alt={poster[1]} width="800" height="960" />
      ) : (
        <LidArt game={slug as ComponentProps<typeof LidArt>["game"]} />
      )}
    </div>
  );
}

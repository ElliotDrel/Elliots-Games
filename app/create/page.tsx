import type { Viewport } from "next";
import "@/components/hub/fonts.css";
import "@/components/hub/hub.css";
import "@/components/hub/themes.css";
import { preview } from "@/lib/preview";
import { repo } from "./idea";
import Wizard from "./Wizard";

export const metadata = preview(
  "/create",
  "Create a game | Elliot’s games",
  "Turn your party game idea into a prompt for ChatGPT, Claude or Gemini, then share what you make. You don’t need to know how to code to start.",
);
export const viewport: Viewport = { themeColor: "#8ecbd0" };

export default function Page() {
  return (
    <div className="hub">
      <header className="hub-top">
        <a className="hub-home" href="/">
          Elliot’s games
        </a>
      </header>
      <main className="hub-main">
        <h1>Turn your idea into a game</h1>
        <noscript>
          <p>
            The questions below need JavaScript. You can still{" "}
            <a href={`${repo}/issues/new`}>suggest your idea on GitHub</a>.
          </p>
        </noscript>
        <Wizard />
      </main>
    </div>
  );
}

import { preview } from "@/lib/preview";
import type { Metadata } from "next";
import "@/components/hub/fonts.css";
import "@/components/hub/hub.css";
import "@/components/hub/themes.css";
import styles from "./privacy.module.css";

export const metadata: Metadata = preview(
  "/privacy",
  "Privacy | Elliot’s Games",
  "Learn what stays on your phone, what gets shared when you play together and how to manage your data.",
);

export default function Page() {
  return (
    <div className="hub">
      <header className="hub-top">
        <a className="hub-home" href="/">
          Elliot’s games
        </a>
      </header>
      <main className="hub-main">
        <h1>Privacy</h1>
        <article className={`hub-panel ${styles.sheet}`}>
          <p>
            I’m Elliot, and I run Elliot’s games, a site for playing games with friends in person.
            You can play without an account. This page explains what the site stores, where it goes
            and who can see it.
          </p>

          <section>
            <h2>Playing as a guest</h2>
            <p>
              Your groups, player names, finished games, games in progress and settings are saved in
              this browser. Manic Minute, Mafia, Night Shift and one-phone Impostor run on your
              device. While you’re a guest, what you enter in them stays there.
            </p>
            <p>
              A random ID marks this browser’s guest profile. It stays in this browser and isn’t
              linked to anyone’s name. Everyone who plays here without signing in shares the same
              guest library.
            </p>
          </section>

          <section>
            <h2>Paircast rooms</h2>
            <p>
              Paircast connects several phones, so it works online even for guests. Player names,
              the room code and the moves people make go through the site’s server and are stored in
              its database. After 24 hours without activity, nobody can open the room, but its
              record stays in the database. The site only tries to delete expired records when
              someone creates another room. If that never happens, they may stay there indefinitely.
            </p>
            <p>
              If you opt in to screen alerts, during clues or guesses the room can briefly show your
              name when the game leaves your screen for at least eight seconds. You can turn this
              off at any time. Paircast can’t tell why you left or which app you opened. The room
              stores your choice and a timestamp. The room shares an alert for up to ten seconds.
              Each screen dismisses it after six seconds in view, or you can dismiss it sooner.
              The next room change clears expired alerts. They never enter your game history.
            </p>
            <p>
              Players’ phones also save the finished game in their own browsers. If a player is
              signed in, their copy syncs to their account, including the names of everyone who
              played.
            </p>
          </section>

          <section>
            <h2>Impostor rooms</h2>
            <p>
              When you play on separate phones, the server stores your names, secret cards, answers,
              votes and game state so each phone can reconnect. Keep your seat on your own device.
              Answers are revealed together. Your secret and vote stay private during voting. Rooms
              expire after 24 hours without activity. The server attempts to clear expired records
              when someone creates a room.
            </p>
          </section>

          <section>
            <h2>Creating a game</h2>
            <p>
              This browser saves your draft on this device. Anyone using this browser can reopen it.
              Check your idea for personal details before sharing it with an AI service or posting a
              public GitHub issue.
            </p>
          </section>

          <section>
            <h2>Signing in</h2>
            <p>
              Signing in is optional. It lets you share a group and see your games on other devices.
            </p>
            <p>
              If you use Google, the site receives your basic profile, such as your name and
              picture, and your email address. It doesn’t ask for access to your Gmail, contacts,
              calendar or files. If email sign-in is available, you can enter your email address and
              get a sign-in link instead.
            </p>
            <p>
              Supabase, the site’s account and database service, stores these details. If you use
              Google, it keeps the linked Google identity for as long as your account exists. All of
              this is used only to identify you and sign you in. The site doesn’t show your email
              address or Google profile to other players.
            </p>
            <p>
              Signing in doesn’t add your guest library to your account. You choose which guest
              groups and finished games to add. Adding a group includes all its games. What you add
              moves out of the guest library and syncs to your account. The rest stays in this
              browser, where the next guest can see it.
            </p>
            <p>
              If you sign in from an unfinished game that runs on this device, that game’s save
              switches to your account so you can keep playing. Paircast and Impostor room seats
              stay with the original guest or account. Finish the round before signing in.
            </p>
            <p>
              New groups and finished games sync automatically while you’re signed in. This browser
              keeps a copy so you can see them offline.
            </p>
          </section>

          <section>
            <h2>Groups and sharing</h2>
            <p>
              Your copy of a game is private to your account unless it’s in a group. Everyone in the
              group, including people who join later, can see its full result and replay. That
              includes player names, teams, roles and scores.
            </p>
            <p>
              Any member can invite or remove people. An invite link lasts up to seven days, and
              anyone who has it can sign in and join. Removing a member cancels the group’s
              outstanding invite links.
            </p>
            <p>
              Leaving or being removed ends online access to the group’s games, including ones you
              added. The games stay with the group. Offline copies can remain on a device until it
              next syncs, and copies saved elsewhere can’t be recalled.
            </p>
          </section>

          <section>
            <h2>Services that run the site</h2>
            <p>
              Vercel hosts the site. Supabase handles accounts, stored games and live Paircast and
              Impostor updates. Google handles Google sign-in. When email sign-in is available,
              Resend receives your email address so it can deliver your sign-in link.
            </p>
            <p>
              These services may process basic request details and logs, such as your IP address,
              browser and the time of a request.
            </p>
          </section>

          <section>
            <h2>Your choices</h2>
            <p>
              <strong>Sign out.</strong> Open <a href="/settings">Account</a> and choose Sign out.
              This browser goes back to its guest library. Your synced games stay online, and your
              account’s offline copy stays in this browser’s storage.
            </p>
            <p>
              <strong>Clear this browser.</strong> Delete this site’s data in your browser settings.
              That erases guest games and any changes that haven’t synced. It doesn’t delete
              anything already online.
            </p>
            <p>
              <strong>Ask for access or deletion.</strong> Email{" "}
              <a href="mailto:elliotdrel@gmail.com">elliotdrel@gmail.com</a> to request your data,
              or to ask for your account or data to be deleted. If you have an account, write from
              the email address you sign in with. Say whether you mean your account, your saved
              games or a group, because group data is shared with other people.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}

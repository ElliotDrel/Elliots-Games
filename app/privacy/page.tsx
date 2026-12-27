import type { Metadata } from "next";
import "@/components/hub/fonts.css";
import "@/components/hub/hub.css";
import "@/components/hub/themes.css";
import styles from "./privacy.module.css";

export const metadata: Metadata = {
  title: "Privacy | Elliot’s games",
  description:
    "What Elliot’s games stores when you play as a guest, join a Paircast room or sign in, who can see it, and how to ask for access or deletion.",
  alternates: { canonical: "https://games.elliotdrel.com/privacy" },
};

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
              this browser. Manic Minute, Mafia and Night Shift run on your device. While you’re a
              guest, what you enter in them stays there.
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
              Players’ phones also save the finished game in their own browsers. If a player is
              signed in, their copy syncs to their account, including the names of everyone who
              played.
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
              When you sign in, all guest groups and finished games in this browser move into your
              account automatically. New groups and finished games sync too. This browser keeps a
              copy so you can see them offline.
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
              Vercel hosts the site. Supabase handles accounts, stored games and live Paircast
              updates. Google handles Google sign-in. When email sign-in is available, Resend
              receives your email address so it can deliver your sign-in link.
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
              This browser goes back to an empty guest library. Your synced games stay online, and
              your account’s offline copy stays in this browser’s storage.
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

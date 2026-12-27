"use client";

import { useState } from "react";
import { configured, invite } from "@/lib/hub/bridge";
import type { Group } from "@/lib/hub/model";
import { rememberPage } from "@/lib/hub/return";
import { useHub } from "@/lib/hub/useHub";
import { useAction } from "./useAction";

export default function Invite({ group }: { group: Group }) {
  const { userId } = useHub();
  const { busy, error, run } = useAction();
  const [link, setLink] = useState<{ url: string; code: string } | null>(null);
  const [copied, setCopied] = useState(false);
  if (!userId && !configured) return null;
  if (!userId)
    return (
      <p>
        <a href="/settings" onClick={rememberPage}>
          Sign in
        </a>{" "}
        to invite people to {group.name}. They’ll sign in too, so everyone can see the same history.
      </p>
    );
  if (!link)
    return (
      <div className="hub-invite">
        <p>
          Anyone who joins sees every game in {group.name}, past and future, and has the same say as
          you.
        </p>
        <button
          type="button"
          className="hub-btn"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const url = await invite(group.id);
              // Games share this module through history, so load the encoder only when it's needed.
              const { default: QRCode } = await import("qrcode");
              setLink({ url, code: await QRCode.toDataURL(url, { margin: 4, width: 640 }) });
            })
          }
        >
          {busy ? "Making the invite…" : "Invite with a QR code"}
        </button>
        {error && (
          <p className="hub-error" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  return (
    <div className="hub-invite">
      <img src={link.code} width={320} height={320} alt={`QR code to join ${group.name}`} />
      <p role="status">Scan to join {group.name}. This invite works for seven days.</p>
      <label>
        Invite link
        <input readOnly value={link.url} onFocus={(event) => event.target.select()} />
      </label>
      <button
        type="button"
        className="hub-btn"
        onClick={() =>
          run(async () => {
            await navigator.clipboard.writeText(link.url);
            setCopied(true);
          })
        }
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
      {error && (
        <p className="hub-error" role="alert">
          The link couldn’t be copied. Select it above and copy it yourself.
        </p>
      )}
    </div>
  );
}

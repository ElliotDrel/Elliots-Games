/** The short version, opened from the site header. GameHelp under the menu has the rest. */
export default function Rules() {
  return (
    <div className="im-rules">
      <h2>How to play</h2>
      <p>
        Pass one phone around. Someone at the table is an impostor, and everyone else has to work
        out who. Impostor takes 3 to 12 players.
      </p>
      <h3>Secret word</h3>
      <p>
        Everyone sees the same word except the impostor. Take turns giving a one-word clue. Prove
        you know the word, but don’t make it easy to guess.
      </p>
      <h3>Secret question</h3>
      <p>
        Everyone types an answer in private. The impostor answered a different question, or didn’t
        get one at all. The phone shows all the answers with the real question, and everyone
        explains theirs.
      </p>
      <h3>Vote and score</h3>
      <p>
        Vote for who you think it is. Catch every impostor and each crew member gets a point. Miss
        one and each impostor gets two. In Secret word, impostors who are all caught get one guess
        at the word. If they’re right, they win anyway.
      </p>
      <h3>If something interrupts you</h3>
      <p>
        Lock the phone or close the page whenever you need to. Secrets hide right away, and the
        round picks up on the same turn. Once the menu says it’s ready offline, you can play without
        a connection.
      </p>
    </div>
  );
}

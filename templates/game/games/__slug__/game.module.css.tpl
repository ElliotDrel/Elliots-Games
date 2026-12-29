.table {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 1rem;
  box-sizing: border-box;
  min-height: calc(100svh - var(--hub-bar, 0px));
  padding: max(1rem, env(safe-area-inset-top)) 1rem max(1.5rem, env(safe-area-inset-bottom));
  background: #15524a;
  color: #fff7cf;
  font:
    700 1.2rem / 1.4 system-ui,
    sans-serif;
  overflow-wrap: anywhere;
  text-align: center;
}

.table h1 {
  font:
    900 clamp(2rem, 10vw, 4rem) / 1 "Titan One",
    system-ui,
    sans-serif;
  margin: 0;
}

.table p {
  max-width: 27ch;
  margin: 0;
}

.tray {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  width: min(62vw, 36svh, 17rem);
  gap: 0.65rem;
}

.tray span {
  aspect-ratio: 1;
  border-radius: 50%;
  background: #ffcc48;
  box-shadow:
    0 4px #c66b17,
    inset 0 0 0 5px #ffa935;
}

.tray [data-empty] {
  background: #123d35;
  box-shadow: inset 0 3px #0c3028;
}

.actions {
  display: flex;
  gap: 1rem;
}

.table button {
  padding: 1rem 1.5rem;
  background: #fff7cf;
  color: #123d35;
  font: inherit;
  border: 0;
  border-radius: 2rem;
  box-shadow: 0 4px #ffa935;
  cursor: pointer;
}

.table button:focus-visible {
  outline: 3px solid white;
  outline-offset: 6px;
}

.table button:disabled {
  opacity: 0.5;
  cursor: default;
}

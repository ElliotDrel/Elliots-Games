/** One of the people on the box. The impostor holds up somebody else's smile. */
export function Face({ impostor = false }: { impostor?: boolean }) {
  return (
    <svg className="im-face" viewBox="0 0 64 64" aria-hidden="true">
      <g stroke="#1b2350" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="32" cy="32" r="27" fill={impostor ? "#e8432e" : "#ffc22e"} />
        {impostor ? (
          <>
            <path d="m37 22 13 5M42 31h5" fill="none" />
            <circle cx="21" cy="41" r="19" fill="#ffc22e" />
            <path d="M14 36v3M28 36v3M13 46q8 7 16 0" fill="none" />
          </>
        ) : (
          <path d="M23 26v5M41 26v5M20 40q12 10 24 0" fill="none" />
        )}
      </g>
    </svg>
  );
}

// The same landscape on both screens illustrates a direct transfer.
export const TransferArt = () => (
  <svg
    viewBox="0 0 470 188"
    className="transfer-art"
    aria-hidden="true"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <defs>
      <pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1" fill="var(--border)" opacity=".35" />
      </pattern>
      <g id="photo">
        <rect width="106" height="70" rx="5" fill="#bbefe6" />
        <circle cx="77" cy="18" r="10" fill="#ffbb64" />
        <path d="m0 52 30-32 19 18 12-10 45 29v7q0 6-6 6H6q-6 0-6-6Z" fill="#48bda9" />
        <path d="m0 60 19-12 20 8 32-20 35 17v11q0 6-6 6H6q-6 0-6-6Z" fill="#107b73" />
        <path d="M5 70q-5 0-5-6v-5q25-9 55 3l24 8Z" fill="#0b4d4b" />
        <path d="M13 14h14m-3-5h9" stroke="white" strokeWidth="3" />
      </g>
      <path id="glint" d="M0-5V5m-5-5H5" stroke="var(--accent)" strokeWidth="2" />
    </defs>
    <rect x="7" y="13" width="454" height="146" fill="url(#dots)" />
    <path d="M4 169h450" stroke="var(--rule)" strokeWidth="2" />
    <path
      d="M148 76C214 1 321 3 389 75M386 120q-64 78-191-1"
      stroke="var(--accent)"
      strokeWidth="2"
      strokeDasharray="3 8"
    />
    <g stroke="var(--ink)" strokeWidth="2.5">
      <rect x="31" y="45" width="186" height="117" rx="10" fill="var(--paper)" />
      <rect x="39" y="54" width="170" height="98" rx="4" fill="var(--soft)" strokeWidth="1.5" />
      <path d="M17 158h214v3q-4 8-16 8H33q-13 0-16-8Z" fill="var(--paper)" />
      <path d="M107 159h34" />
    </g>
    <use href="#photo" x="71" y="68" />
    <g transform="translate(362 35)" stroke="var(--ink)" strokeWidth="2.5">
      <rect width="77" height="134" rx="14" fill="var(--paper)" />
      <rect x="6" y="7" width="65" height="119" rx="9" fill="var(--soft)" strokeWidth="1.2" />
      <path d="M30 11h17M29 121h19" />
      <use href="#photo" transform="translate(11 47) scale(.52)" stroke="none" />
    </g>
    <g transform="translate(171 16) rotate(-8 33 23)" strokeWidth="2.25">
      <path
        d="M0 10Q0 0 10 0H56Q66 0 66 10V34Q66 44 56 44H30L15 55V44H10Q0 44 0 34Z"
        stroke="var(--ink)"
        fill="var(--paper)"
      />
      <path d="M13 16h40M13 27h25" stroke="var(--accent)" strokeWidth="4" />
    </g>
    <g transform="translate(260 53)">
      <circle cx="30" cy="30" r="31" fill="var(--accent)" />
      <path d="M14 23h31l-8-8M46 37H15l8 8" stroke="var(--on-accent)" strokeWidth="4.5" />
    </g>
    <g transform="translate(319 111) rotate(9)" stroke="var(--qr-ink)" strokeWidth="2">
      <path d="M0 5Q0 0 5 0H19l6 7h24q5 0 5 5v27H0Z" fill="#efa951" />
      <path d="M-3 18q0-4 4-4h52q5 0 4 5l-3 19q-1 5-6 5H6q-5 0-6-5Z" fill="#ffd18b" />
    </g>
    <use href="#glint" x="69" y="24" />
    <use href="#glint" x="241" y="112" />
    <use href="#glint" x="346" y="43" />
    <use href="#glint" x="456" y="118" />
  </svg>
)

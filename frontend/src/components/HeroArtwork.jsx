// Lettering drawn on a 100-unit cap height so both lines keep their shape as fonts load.
const S = "M86 31H56V27Q56 22 50 22H36Q30 22 30 27V30Q30 34 36 35L65 40Q86 44 86 63V77Q86 100 61 100H25Q0 100 0 77V69H30V73Q30 78 36 78H50Q56 78 56 73V70Q56 66 50 65L21 60Q0 56 0 37V23Q0 0 25 0H61Q86 0 86 23Z";
const L = "M0 0H30V75H75V100H0Z";
const E = "M0 0H78V23H30V38H74V60H30V77H78V100H0Z";

export function HeroTitle() {
  return <h1 className="hero-title" data-testid="hero-title">
    <span className="sr-only">Lewis Hamilton — Still We Rise</span>
    <svg viewBox="0 0 552 207" fill="currentColor" aria-hidden="true">
      <g transform="translate(18 0) skewX(-10)">
        <path d={S} />
        <path d="M90 0H176V25H148V100H118V25H90Z" />
        <path d="M181 0H211V100H181Z" />
        <path transform="translate(217)" d={L} />
        <path transform="translate(297)" d={L} />
      </g>
      <g transform="translate(18 107) skewX(-10)">
        <path d="M0 0H30L36 60L48 0H75L87 60L93 0H123L106 100H72L61.5 50L51 100H17Z" />
        <path transform="translate(127)" d={E} />
        <g fill="var(--hero-accent)">
          <path transform="translate(236)" fillRule="evenodd" d="M0 0H61Q86 0 86 23V42Q86 58 71 63L90 100H57L41 67H30V100H0ZM30 23V45H49Q56 45 56 39V29Q56 23 49 23Z" />
          <path d="M330 0H360V100H330Z" />
          <path transform="translate(365)" d={S} />
          <path transform="translate(456)" d={E} />
        </g>
      </g>
    </svg>
  </h1>;
}

// Map the red channel of the floodlights into the other team colours. Rows sum
// to one, keeping black asphalt and neutral light sources unchanged.
const LIGHTS = {
  mercedes: ".04 .96 0 0 0  .92 .08 0 0 0  .82 0 .18 0 0  0 0 0 1 0",
  mclaren: "1 0 0 0 0  .4 .6 0 0 0  0 0 1 0 0  0 0 0 1 0",
};
const FOUR = "M73 0H131V93H148V125H131V155H91V125H0V95ZM91 37L48 93H91Z";

export function NightCircuit({ team }) {
  return <div className="hero-circuit" aria-hidden="true">
    <svg width="0" height="0" className="hero-filters">
      <defs>
        {Object.entries(LIGHTS).map(([key, matrix]) => (
          <filter key={key} id={`lights-${key}`} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
            <feColorMatrix type="matrix" values={matrix} />
          </filter>
        ))}
      </defs>
    </svg>
    <img src="/images/hero-circuit.webp" alt="" draggable="false" style={{ filter: LIGHTS[team] ? `url(#lights-${team})` : "none" }} />
    <svg className="hero-number" viewBox="0 0 331 157" fillRule="evenodd">
      <g transform="translate(29 1) skewX(-10)">
        <path d={FOUR} />
        <path transform="translate(153)" d={FOUR} />
      </g>
    </svg>
  </div>;
}

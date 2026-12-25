import type { ReactNode } from "react";

// Drawn in code, so they stay sharp at any size and need no image files.
// Colours come from the brand palette in app/globals.css.
const BLUE = "#626fda";
const RED = "#e3484f";
const YELLOW = "#e69c3f";
const PANEL = "#2f3555";
const LINE = "#8f98c9";
const WHITE = "#ffffff";

function Cybersecurity() {
  return (
    <>
      <g fill="none" stroke={BLUE} strokeOpacity={0.45} strokeWidth={2}>
        <circle cx={240} cy={180} r={118} strokeDasharray="6 10" />
        <circle cx={240} cy={180} r={150} strokeOpacity={0.2} />
        <path d="M122 180H72M358 180h50M156 97l-36-30M324 97l36-30M156 263l-36 30M324 263l36 30" />
      </g>
      <g fill={PANEL} stroke={LINE} strokeWidth={2}>
        <circle cx={60} cy={180} r={13} />
        <circle cx={420} cy={180} r={13} />
        <circle cx={110} cy={59} r={13} />
        <circle cx={370} cy={59} r={13} />
        <circle cx={110} cy={301} r={13} />
        <circle cx={370} cy={301} r={13} />
      </g>
      <circle cx={370} cy={59} r={5} fill={RED} />
      <circle cx={110} cy={301} r={5} fill={YELLOW} />
      <circle cx={60} cy={180} r={5} fill={BLUE} />
      <path d="M240 82l78 28v62c0 52-32 88-78 108-46-20-78-56-78-108v-62z" fill={BLUE} />
      <path d="M240 82l78 28v62c0 52-32 88-78 108z" fill={WHITE} fillOpacity={0.12} />
      <path d="M218 168v-16a22 22 0 0 1 44 0v16" fill="none" stroke={WHITE} strokeWidth={9} />
      <rect x={204} y={166} width={72} height={56} rx={9} fill={WHITE} />
      <circle cx={240} cy={189} r={7} fill={RED} />
      <path d="M240 192v14" stroke={RED} strokeWidth={6} strokeLinecap="round" />
    </>
  );
}

function Training() {
  return (
    <>
      <rect x={92} y={84} width={296} height={190} rx={14} fill={PANEL} stroke={LINE} strokeWidth={2} />
      <rect x={108} y={100} width={264} height={158} rx={6} fill="#171b30" />
      <path d="M62 274h356l-18 24H80z" fill={LINE} />
      <rect x={122} y={116} width={128} height={84} rx={6} fill={BLUE} />
      <path d="M176 140v36l30-18z" fill={WHITE} />
      <rect x={122} y={214} width={128} height={7} rx={3.5} fill={WHITE} fillOpacity={0.18} />
      <rect x={122} y={214} width={82} height={7} rx={3.5} fill={YELLOW} />
      {[122, 152, 182].map((y, i) => (
        <g key={y}>
          <circle cx={276} cy={y + 6} r={9} fill={i < 2 ? BLUE : "none"} stroke={i < 2 ? BLUE : LINE} strokeWidth={2} />
          {i < 2 && <path d={`M272 ${y + 6}l3 3 6-6`} fill="none" stroke={WHITE} strokeWidth={2} />}
          <rect x={294} y={y + 2} width={62 - i * 10} height={7} rx={3.5} fill={WHITE} fillOpacity={0.45} />
        </g>
      ))}
      <path d="M240 28l82 32-82 32-82-32z" fill={RED} />
      <path d="M196 78v24c22 16 66 16 88 0V78l-44 17z" fill="#b8343b" />
      <path d="M322 60v38" stroke={YELLOW} strokeWidth={4} strokeLinecap="round" />
      <circle cx={322} cy={102} r={7} fill={YELLOW} />
      <path d="M326 250l-8 40 20-10 20 10-8-40z" fill={RED} />
      <circle cx={338} cy={234} r={26} fill={YELLOW} />
      <path d="M326 234l8 8 16-16" fill="none" stroke={WHITE} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function Software() {
  const code: [number, number, number, string][] = [
    [104, 128, 58, RED],
    [122, 148, 96, BLUE],
    [122, 168, 66, YELLOW],
    [140, 188, 84, LINE],
    [140, 208, 52, BLUE],
    [122, 228, 40, YELLOW],
    [104, 248, 58, RED],
  ];
  return (
    <>
      <rect x={76} y={72} width={236} height={208} rx={14} fill={PANEL} stroke={LINE} strokeWidth={2} />
      <path d="M76 104h236" stroke={LINE} strokeWidth={2} />
      <circle cx={96} cy={88} r={5} fill={RED} />
      <circle cx={112} cy={88} r={5} fill={YELLOW} />
      <circle cx={128} cy={88} r={5} fill={BLUE} />
      {code.map(([x, y, w, fill]) => (
        <rect key={y} x={x} y={y} width={w} height={8} rx={4} fill={fill} />
      ))}
      <rect x={258} y={122} width={148} height={184} rx={14} fill={WHITE} />
      <rect x={274} y={138} width={116} height={70} rx={8} fill={BLUE} fillOpacity={0.18} />
      <circle cx={304} cy={164} r={11} fill={YELLOW} />
      <path d="M278 204l34-28 20 16 24-26 30 38z" fill={BLUE} />
      <rect x={274} y={222} width={84} height={8} rx={4} fill={PANEL} />
      <rect x={274} y={238} width={108} height={6} rx={3} fill={LINE} fillOpacity={0.6} />
      <rect x={274} y={250} width={92} height={6} rx={3} fill={LINE} fillOpacity={0.6} />
      <rect x={274} y={270} width={58} height={20} rx={10} fill={RED} />
      <path d="M356 262l44 16-18 8-8 18z" fill={PANEL} stroke={WHITE} strokeWidth={3} strokeLinejoin="round" />
      <path d="M362 62l-22 24 22 24M392 62l22 24-22 24" fill="none" stroke={YELLOW} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function Connectivity() {
  return (
    <>
      <g fill={WHITE}>
        <circle cx={70} cy={58} r={2} />
        <circle cx={142} cy={96} r={1.5} />
        <circle cx={214} cy={42} r={2} />
        <circle cx={420} cy={132} r={2} />
        <circle cx={286} cy={92} r={1.5} />
        <circle cx={56} cy={150} r={1.5} />
      </g>
      <g transform="rotate(-24 344 76)">
        <rect x={270} y={60} width={54} height={32} rx={3} fill={BLUE} />
        <rect x={364} y={60} width={54} height={32} rx={3} fill={BLUE} />
        <path d="M288 60v32M306 60v32M382 60v32M400 60v32" stroke={PANEL} strokeWidth={2} />
        <rect x={326} y={54} width={36} height={44} rx={6} fill={WHITE} />
        <circle cx={344} cy={76} r={8} fill={RED} />
      </g>
      <path d="M322 110L250 159" stroke={YELLOW} strokeWidth={4} strokeDasharray="4 12" strokeLinecap="round" />
      <path d="M0 296c70-44 150-52 236-30s170 14 244-22v116H0z" fill={PANEL} />
      <path d="M0 324c100-30 190-24 270-10s150 6 210-12v58H0z" fill={BLUE} fillOpacity={0.35} />
      <path d="M166 224l-20 62M170 224l24 62" stroke={LINE} strokeWidth={6} strokeLinecap="round" />
      <rect x={104} y={200} width={128} height={14} rx={6} fill={WHITE} transform="rotate(38 168 207)" />
      <g fill="none" stroke={RED} strokeWidth={5} strokeLinecap="round">
        <path d="M184 164a34 34 0 0 1 26 32" />
        <path d="M190 140a58 58 0 0 1 44 54" strokeOpacity={0.6} />
      </g>
      <path d="M300 238l46-36 46 36v54h-92z" fill={WHITE} />
      <path d="M290 242l56-44 56 44" fill="none" stroke={RED} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={336} y={260} width={20} height={32} fill={PANEL} />
      <rect x={312} y={250} width={15} height={15} fill={YELLOW} />
      <rect x={365} y={250} width={15} height={15} fill={YELLOW} />
    </>
  );
}

function Equipment() {
  return (
    <>
      <path d="M48 298h384" stroke={LINE} strokeWidth={4} strokeLinecap="round" />
      <rect x={72} y={86} width={112} height={210} rx={10} fill={PANEL} stroke={LINE} strokeWidth={2} />
      {[102, 148, 194, 240].map((y, i) => (
        <g key={y}>
          <rect x={86} y={y} width={84} height={36} rx={5} fill="#171b30" />
          <circle cx={100} cy={y + 18} r={5} fill={i === 2 ? YELLOW : BLUE} />
          <path d={`M116 ${y + 13}h42M116 ${y + 23}h28`} stroke={LINE} strokeWidth={4} strokeLinecap="round" />
        </g>
      ))}
      <rect x={214} y={172} width={168} height={106} rx={9} fill={PANEL} stroke={LINE} strokeWidth={2} />
      <rect x={225} y={183} width={146} height={84} rx={4} fill={BLUE} />
      <path d="M196 280h204l-10 16H206z" fill={WHITE} />
      <path d="M298 194l28 10v18c0 17-11 28-28 35-17-7-28-18-28-35v-18z" fill={WHITE} />
      <path d="M286 223l9 9 16-17" fill="none" stroke={RED} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M412 58v66M412 92h-26" stroke={LINE} strokeWidth={8} strokeLinecap="round" />
      <g transform="rotate(-14 330 94)">
        <rect x={272} y={72} width={114} height={42} rx={10} fill={WHITE} />
        <rect x={258} y={66} width={90} height={10} rx={5} fill={RED} />
        <circle cx={286} cy={94} r={13} fill="#171b30" />
        <circle cx={286} cy={94} r={6} fill={BLUE} />
        <circle cx={372} cy={86} r={3.5} fill={RED} />
      </g>
      <path d="M262 122l-36 34M274 128l-22 32" stroke={YELLOW} strokeWidth={3} strokeDasharray="3 8" strokeLinecap="round" />
    </>
  );
}

function Media() {
  return (
    <>
      <rect x={66} y={96} width={236} height={158} rx={14} fill={PANEL} stroke={LINE} strokeWidth={2} />
      <rect x={82} y={112} width={204} height={104} rx={6} fill={BLUE} />
      <path d="M82 216l56-52 34 28 42-46 72 70z" fill={WHITE} fillOpacity={0.25} />
      <circle cx={184} cy={164} r={27} fill={WHITE} />
      <path d="M176 150v28l23-14z" fill={RED} />
      <rect x={82} y={230} width={204} height={7} rx={3.5} fill={WHITE} fillOpacity={0.2} />
      <rect x={82} y={230} width={92} height={7} rx={3.5} fill={RED} />
      <circle cx={174} cy={233.5} r={7} fill={WHITE} />
      <rect x={250} y={196} width={160} height={104} rx={16} fill={WHITE} />
      <path d="M296 196l10-20h48l10 20z" fill={WHITE} />
      <rect x={250} y={218} width={160} height={14} fill={RED} />
      <circle cx={330} cy={250} r={38} fill="#171b30" />
      <circle cx={330} cy={250} r={25} fill={BLUE} />
      <circle cx={321} cy={241} r={7} fill={WHITE} fillOpacity={0.7} />
      <circle cx={392} cy={210} r={5} fill={YELLOW} />
      <path d="M326 66h76a14 14 0 0 1 14 14v36a14 14 0 0 1-14 14h-44l-20 18v-18h-12a14 14 0 0 1-14-14V80a14 14 0 0 1 14-14z" fill={YELLOW} />
      <path d="M364 116l-19-18a11 11 0 0 1 19-13 11 11 0 0 1 19 13z" fill={WHITE} />
    </>
  );
}

const ILLUSTRATIONS: Record<string, () => ReactNode> = {
  cybersecurity: Cybersecurity,
  trainings: Training,
  "software-design": Software,
  "connectivity-solutions": Connectivity,
  "it-security-equipment": Equipment,
  "other-services": Media,
};

/** False for services created in the CMS, which have no drawing. */
export function hasServiceIllustration(slug: string): boolean {
  return Object.hasOwn(ILLUSTRATIONS, slug);
}

/** Decorative: the page's text already says what the picture shows. */
export default function ServiceIllustration({ slug, className }: { slug: string; className?: string }) {
  if (!hasServiceIllustration(slug)) return null;
  const Drawing = ILLUSTRATIONS[slug];
  return (
    <div className={`overflow-hidden rounded-3xl bg-brand-dark ${className ?? ""}`}>
      <svg viewBox="0 0 480 360" className="block h-auto w-full" aria-hidden="true" focusable="false">
        <circle cx={400} cy={40} r={170} fill={BLUE} fillOpacity={0.1} />
        <circle cx={60} cy={340} r={150} fill={RED} fillOpacity={0.08} />
        <Drawing />
      </svg>
    </div>
  );
}

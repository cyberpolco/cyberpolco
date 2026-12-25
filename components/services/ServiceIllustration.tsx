import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

// Drawn in code, so they stay sharp at any size and need no image files.
// Colours come from the brand palette in app/globals.css; the motion is the
// sv-* block in the same file. Every scene is composed so that it is complete
// with all animation switched off (that is what reduced motion shows).
// They have no background of their own: they are made to sit on brand-dark.
const BLUE = "#626fda";
const BLUE_LIGHT = "#9aa4f5";
const RED = "#e3484f";
const YELLOW = "#e69c3f";
const EDGE = "#525c92";
const INK = "#0f1220";
const WHITE = "#ffffff";

const fill = (name: string) => `url(#sv-${name})`;

/** Timing for one animated element: loop length and start delay, in seconds. */
const time = (duration: number, delay = 0) =>
  ({ "--sv-t": `${duration}s`, "--sv-d": `${delay}s` }) as CSSProperties;

function Defs() {
  const vertical: [string, string, string][] = [
    ["blue", "#8b96f3", "#4a56c0"],
    ["red", "#f3696f", "#c3323a"],
    ["yellow", "#f5bd72", "#d58527"],
    ["panel", "#414a7a", "#232845"],
    ["screen", "#1b2140", "#0f1220"],
    ["white", "#ffffff", "#d5daf4"],
  ];
  return (
    <defs>
      {vertical.map(([name, from, to]) => (
        <linearGradient key={name} id={`sv-${name}`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      ))}
      <radialGradient id="sv-glow">
        <stop offset="0" stopColor={BLUE} stopOpacity="0.42" />
        <stop offset="0.55" stopColor={BLUE} stopOpacity="0.12" />
        <stop offset="1" stopColor={BLUE} stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sv-floor">
        <stop offset="0" stopColor="#05060d" stopOpacity="0.75" />
        <stop offset="1" stopColor="#05060d" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** A dash of light that runs along a path. */
function Flow({ d, color, t, delay = 0 }: { d: string; color: string; t: number; delay?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={EDGE} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" />
      <path d={d} pathLength={100} className="sv-flow" style={time(t, delay)} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" />
    </>
  );
}

/** Threats run at the shield and are stopped; safe traffic gets through. */
function Cybersecurity() {
  const shield = "M280 96l92 33v76c0 64-38 106-92 131-54-25-92-67-92-131v-76z";
  const node = (x: number, y: number, delay: number, icon: ReactNode, danger = false) => (
    <g transform={`translate(${x} ${y})`}>
      <g className="sv-float" style={time(5, delay)}>
        <rect x={-33} y={-29} width={66} height={58} rx={14} fill={fill("panel")} stroke={danger ? RED : EDGE} strokeWidth={1.5} />
        {icon}
      </g>
    </g>
  );
  return (
    <>
      <defs>
        <linearGradient id="sv-sweep" x1="0" y1="0.3" x2="0.95" y2="0.55">
          <stop offset="0" stopColor={BLUE_LIGHT} stopOpacity="0" />
          <stop offset="1" stopColor={BLUE_LIGHT} stopOpacity="0.32" />
        </linearGradient>
        <clipPath id="sv-shield-clip">
          <path d={shield} />
        </clipPath>
      </defs>
      <g fill="none" stroke={BLUE}>
        <circle cx={280} cy={216} r={205} strokeOpacity={0.18} />
        <circle cx={280} cy={216} r={164} strokeOpacity={0.4} strokeWidth={2} strokeDasharray="3 13" strokeLinecap="round" className="sv-spin" style={{ ...time(60), transformOrigin: "280px 216px" }} />
        <circle cx={280} cy={216} r={128} strokeOpacity={0.22} />
      </g>
      <path d="M280 216V11A205 205 0 0 1 437.5 84.9z" fill={fill("sweep")} className="sv-spin" style={{ ...time(9), transformOrigin: "280px 216px" }} />

      <Flow d="M104 112C140 112 156 150 190 160" color={BLUE_LIGHT} t={3.2} />
      <Flow d="M104 326C148 326 160 284 202 262" color={BLUE_LIGHT} t={3.2} delay={1.1} />
      <Flow d="M456 326C412 326 400 284 358 262" color={BLUE_LIGHT} t={3.2} delay={2} />
      <Flow d="M456 104C420 104 410 146 374 160" color={RED} t={2.4} />
      <circle cx={374} cy={160} r={26} fill="none" stroke={RED} strokeWidth={3} className="sv-ripple" style={time(2.4)} />

      {node(72, 112, 0, (
        <g fill="none" stroke={WHITE} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
          <rect x={-14} y={-12} width={28} height={18} rx={3} />
          <path d="M-20 13h40" />
        </g>
      ))}
      {node(72, 326, -2, (
        <g fill="none" stroke={WHITE} strokeWidth={3} strokeLinecap="round">
          <rect x={-10} y={-17} width={20} height={34} rx={4} />
          <path d="M-2 11h4" />
        </g>
      ))}
      {node(488, 326, -3, (
        <path d="M-12 12a9 9 0 0 1-1-18 13 13 0 0 1 25-2 10 10 0 0 1 1 20z" fill="none" stroke={WHITE} strokeWidth={3} strokeLinejoin="round" />
      ))}
      {node(488, 104, -1, (
        <>
          <path d="M0-16l18 31h-36z" fill={fill("red")} stroke={RED} strokeWidth={3} strokeLinejoin="round" />
          <path d="M0-5v9M0 10v.1" stroke={WHITE} strokeWidth={3.5} strokeLinecap="round" />
        </>
      ), true)}

      <ellipse cx={280} cy={372} rx={100} ry={14} fill={fill("floor")} />
      <path d={shield} fill={fill("blue")} stroke={BLUE_LIGHT} strokeWidth={2} />
      <g clipPath="url(#sv-shield-clip)">
        <path d="M280 96l92 33v76c0 64-38 106-92 131z" fill={INK} fillOpacity={0.14} />
        <path d="M150 60h46l-70 300H80z" fill={WHITE} fillOpacity={0.28} className="sv-glint" style={time(6, 1)} />
      </g>
      <path d="M280 114l75 27v64c0 53-31 88-75 110-44-22-75-57-75-110v-64z" fill="none" stroke={WHITE} strokeOpacity={0.3} strokeWidth={2} />
      <path d="M256 214v-24a24 24 0 0 1 48 0v24" fill="none" stroke={WHITE} strokeWidth={10} strokeLinecap="round" className="sv-lock" style={time(6)} />
      <rect x={238} y={204} width={84} height={66} rx={13} fill={fill("white")} />
      <circle cx={280} cy={231} r={8} fill={RED} />
      <path d="M280 234v16" stroke={RED} strokeWidth={7} strokeLinecap="round" />
    </>
  );
}

/** The lesson plays, chapters get ticked, the certificate is stamped. */
function Training() {
  return (
    <>
      <ellipse cx={280} cy={392} rx={230} ry={18} fill={fill("floor")} />
      <rect x={106} y={132} width={348} height={226} rx={18} fill={fill("panel")} stroke={EDGE} strokeWidth={1.5} />
      <rect x={121} y={147} width={318} height={196} rx={8} fill={fill("screen")} />
      <path d="M62 358h436l-14 17a14 14 0 0 1-11 5H87a14 14 0 0 1-11-5z" fill={fill("white")} />
      <path d="M240 358h80a10 10 0 0 1-10 8h-60a10 10 0 0 1-10-8z" fill={EDGE} fillOpacity={0.5} />

      <rect x={137} y={163} width={176} height={112} rx={8} fill={fill("blue")} />
      <path d="M181 275c0-28 18-42 44-42s44 14 44 42z" fill={INK} fillOpacity={0.45} />
      <circle cx={225} cy={210} r={19} fill={fill("white")} />
      <g fill={WHITE} fillOpacity={0.85}>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={279 + i * 7} y={176} width={4} height={16} rx={2} className="sv-bar" style={time(0.9, -i * 0.23)} />
        ))}
      </g>
      <rect x={137} y={288} width={176} height={7} rx={3.5} fill={WHITE} fillOpacity={0.16} />
      <rect x={137} y={288} width={176} height={7} rx={3.5} fill={YELLOW} className="sv-fill" style={time(9)} />
      <rect x={137} y={308} width={120} height={7} rx={3.5} fill={WHITE} fillOpacity={0.3} />
      <rect x={137} y={323} width={84} height={7} rx={3.5} fill={WHITE} fillOpacity={0.16} />

      {[0, 1, 2, 3].map((i) => {
        const y = 176 + i * 36;
        return (
          <g key={i}>
            <circle cx={341} cy={y} r={10} fill="none" stroke={EDGE} strokeWidth={2} />
            <rect x={360} y={y - 4} width={[62, 48, 58, 40][i]} height={8} rx={4} fill={WHITE} fillOpacity={0.4} />
            <g className="sv-pop" style={time(9, 0.8 + i * 1.7)}>
              <circle cx={341} cy={y} r={11} fill={fill("blue")} />
              <path d={`M336 ${y}l4 4 7-8`} fill="none" stroke={WHITE} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>
        );
      })}

      <g className="sv-float" style={time(5)}>
        <path d="M228 84v36c30 21 74 21 104 0V84l-52 21z" fill="#a92c34" />
        <path d="M280 24l104 40-104 40-104-40z" fill={fill("red")} />
        <path d="M280 24l104 40-104 40z" fill={INK} fillOpacity={0.1} />
        <g className="sv-swing" style={{ ...time(5), transformOrigin: "360px 70px" }}>
          <path d="M360 72v44" stroke={YELLOW} strokeWidth={4} strokeLinecap="round" />
          <path d="M354 114h12l3 22h-18z" fill={fill("yellow")} />
        </g>
        <path d="M280 62l80 10" stroke={YELLOW} strokeWidth={4} strokeLinecap="round" />
      </g>

      {/* Frenglify: the two languages taught online */}
      <g className="sv-float" style={time(6, -2)}>
        <path d="M34 164h62a14 14 0 0 1 14 14v28a14 14 0 0 1-14 14H64l-16 15v-15H34a14 14 0 0 1-14-14v-28a14 14 0 0 1 14-14z" fill={fill("blue")} />
        <text x={65} y={200} textAnchor="middle" fontSize={22} fontWeight={700} fill={WHITE}>EN</text>
      </g>
      <g className="sv-float" style={time(6, -4.5)}>
        <path d="M464 132h62a14 14 0 0 1 14 14v28a14 14 0 0 1-14 14h-14v15l-16-15h-32a14 14 0 0 1-14-14v-28a14 14 0 0 1 14-14z" fill={fill("white")} />
        <text x={495} y={168} textAnchor="middle" fontSize={22} fontWeight={700} fill="#4a56c0">FR</text>
      </g>

      <g transform="rotate(7 452 318)">
        <rect x={386} y={268} width={140} height={100} rx={10} fill={fill("white")} />
        <rect x={394} y={276} width={124} height={84} rx={5} fill="none" stroke={BLUE} strokeOpacity={0.35} strokeWidth={1.5} />
        <rect x={408} y={291} width={70} height={8} rx={4} fill="#2f3555" />
        <rect x={408} y={308} width={92} height={5} rx={2.5} fill={EDGE} fillOpacity={0.5} />
        <rect x={408} y={320} width={58} height={5} rx={2.5} fill={EDGE} fillOpacity={0.5} />
        <path d="M408 344c8-10 12 6 20-3s10 3 18-1" fill="none" stroke={BLUE} strokeWidth={2.5} strokeLinecap="round" />
        <g className="sv-stamp" style={time(9, 6)}>
          <path d="M488 340l-7 32 13-7 13 7-7-32z" fill={RED} />
          <circle cx={494} cy={336} r={18} fill={fill("yellow")} />
          <path d="M486 336l6 6 11-12" fill="none" stroke={WHITE} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </>
  );
}

/** Code types itself, the page it describes assembles, a cursor tries it. */
function Software() {
  const code: [number, number, string][] = [
    [98, 52, RED],
    [116, 104, BLUE_LIGHT],
    [116, 72, YELLOW],
    [134, 92, WHITE],
    [134, 60, BLUE_LIGHT],
    [134, 80, WHITE],
    [116, 44, YELLOW],
    [98, 60, RED],
  ];
  return (
    <>
      <ellipse cx={290} cy={404} rx={220} ry={16} fill={fill("floor")} />
      <rect x={40} y={78} width={344} height={284} rx={16} fill={fill("panel")} stroke={EDGE} strokeWidth={1.5} />
      <path d="M41 112h342v234a15 15 0 0 1-15 15H56a15 15 0 0 1-15-15z" fill={fill("screen")} />
      <circle cx={62} cy={95} r={5.5} fill={RED} />
      <circle cx={80} cy={95} r={5.5} fill={YELLOW} />
      <circle cx={98} cy={95} r={5.5} fill={BLUE_LIGHT} />
      <rect x={122} y={86} width={150} height={18} rx={9} fill={INK} fillOpacity={0.45} />
      {code.map(([x, w, color], i) => {
        const y = 136 + i * 26;
        return (
          <g key={y}>
            <rect x={62} y={y + 1} width={12} height={6} rx={3} fill={EDGE} fillOpacity={0.6} />
            <rect x={x} y={y} width={w} height={9} rx={4.5} fill={color} fillOpacity={color === WHITE ? 0.45 : 1} className="sv-type" style={time(10, i * 0.45)} />
          </g>
        );
      })}
      <rect x={168} y={314} width={3} height={18} fill={WHITE} className="sv-blink" style={time(1)} />

      {/* design: a curve being drawn with its handles */}
      <g className="sv-float" style={time(6, -3)}>
        <rect x={394} y={34} width={138} height={98} rx={14} fill={fill("panel")} stroke={EDGE} strokeWidth={1.5} />
        <path d="M416 106L436 56M510 58L486 108" stroke={BLUE_LIGHT} strokeWidth={1.5} />
        <path d="M416 106C436 56 486 108 510 58" pathLength={100} fill="none" stroke={YELLOW} strokeWidth={5} strokeLinecap="round" className="sv-draw" style={time(7)} />
        <circle cx={436} cy={56} r={4.5} fill={BLUE_LIGHT} />
        <circle cx={486} cy={108} r={4.5} fill={BLUE_LIGHT} />
        <rect x={410} y={100} width={12} height={12} rx={2} fill={WHITE} />
        <rect x={504} y={52} width={12} height={12} rx={2} fill={WHITE} />
      </g>

      <rect x={318} y={154} width={182} height={238} rx={18} fill={INK} fillOpacity={0.4} />
      <rect x={310} y={146} width={182} height={238} rx={18} fill={fill("white")} />
      <g className="sv-pop" style={time(10, 0.9)}>
        <rect x={326} y={162} width={150} height={88} rx={10} fill="#dfe3fb" />
        <circle cx={360} cy={190} r={12} fill={fill("yellow")} />
        <path d="M326 240l42-34 26 20 30-30 52 44a10 10 0 0 1-10 10H336a10 10 0 0 1-10-10z" fill={fill("blue")} />
      </g>
      <rect x={326} y={266} width={104} height={11} rx={5.5} fill="#2f3555" className="sv-type" style={time(10, 1.8)} />
      <rect x={326} y={287} width={146} height={7} rx={3.5} fill={EDGE} fillOpacity={0.45} className="sv-type" style={time(10, 2.3)} />
      <rect x={326} y={302} width={118} height={7} rx={3.5} fill={EDGE} fillOpacity={0.45} className="sv-type" style={time(10, 2.7)} />
      <g className="sv-pop" style={time(10, 3.2)}>
        <g className="sv-press" style={time(10)}>
          <rect x={326} y={328} width={96} height={34} rx={17} fill={fill("red")} />
          <rect x={350} y={342} width={48} height={6} rx={3} fill={WHITE} />
        </g>
      </g>
      <circle cx={402} cy={348} r={24} fill="none" stroke={RED} strokeWidth={3} className="sv-click" style={time(10)} />
      <path d="M402 346l40 17-17 7-8 17z" fill={INK} stroke={WHITE} strokeWidth={3.5} strokeLinejoin="round" className="sv-cursor" style={time(10)} />
    </>
  );
}

/** The satellite's signal reaches the dish, then lights the homes. */
function Connectivity() {
  const stars: [number, number, number][] = [
    [52, 70, 2], [120, 126, 1.5], [176, 42, 2], [262, 92, 1.5], [500, 60, 2],
    [528, 172, 1.5], [80, 214, 2], [330, 40, 1.5], [462, 206, 1.5], [286, 176, 1.5],
  ];
  return (
    <>
      <defs>
        <linearGradient id="sv-beam" x1="1" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor={YELLOW} stopOpacity="0.5" />
          <stop offset="1" stopColor={YELLOW} stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id="sv-earth" x1="0" y1="0" x2="0" y2="0.24">
          <stop offset="0" stopColor="#4a56c0" />
          <stop offset="1" stopColor={INK} />
        </linearGradient>
        <radialGradient id="sv-fade" gradientUnits="userSpaceOnUse" cx={280} cy={330} r={1} gradientTransform="translate(280 330) scale(285 112) translate(-280 -330)">
          <stop offset="0.5" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <mask id="sv-horizon">
          <rect width={560} height={440} fill={fill("fade")} />
        </mask>
      </defs>
      {stars.map(([x, y, r], i) => (
        <circle key={x} cx={x} cy={y} r={r} fill={WHITE} className="sv-twinkle" style={time(3 + (i % 3), -i * 0.7)} />
      ))}
      <path d="M30 188C150 62 370 20 540 96" fill="none" stroke={BLUE} strokeOpacity={0.45} strokeWidth={2} strokeDasharray="3 10" strokeLinecap="round" />

      <path d="M396 92L148 286l74 24z" fill={fill("beam")} className="sv-glow" style={time(3)} />
      <Flow d="M384 104L192 288" color={YELLOW} t={2} />
      <Flow d="M206 296L398 112" color={WHITE} t={2.6} delay={0.8} />

      <g mask="url(#sv-horizon)">
        <circle cx={280} cy={794} r={462} fill="none" stroke={BLUE_LIGHT} strokeOpacity={0.14} strokeWidth={16} />
        <circle cx={280} cy={794} r={454} fill={fill("earth")} stroke={BLUE_LIGHT} strokeWidth={2} />
        <path d="M60 420c70-30 120-16 176-26s120-30 180-8 90 24 130 22" fill="none" stroke={WHITE} strokeOpacity={0.08} strokeWidth={14} strokeLinecap="round" />
      </g>

      {/* acacia */}
      <path d="M84 388c2-20 0-30-12-46M84 388c0-22 6-34 20-46" fill="none" stroke="#3f4a86" strokeWidth={6} strokeLinecap="round" />
      <path d="M38 342c8-18 28-20 40-22 20-8 50 0 58 20 2 6-94 8-98 2z" fill="#3f4a86" />

      <Flow d="M196 350C240 336 290 332 330 340" color={YELLOW} t={2} delay={1} />
      <path d="M186 352v-40" stroke={BLUE_LIGHT} strokeWidth={8} strokeLinecap="round" />
      <path d="M166 356l20-18 20 16" fill="none" stroke={BLUE_LIGHT} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <g transform="rotate(20 186 300)">
        <rect x={138} y={296} width={96} height={15} rx={6} fill={EDGE} />
        <rect x={138} y={290} width={96} height={13} rx={6} fill={fill("white")} />
      </g>
      <circle cx={190} cy={292} r={34} fill="none" stroke={YELLOW} strokeWidth={3} className="sv-ripple" style={time(2)} />

      <g fill="none" stroke={RED} strokeWidth={6} strokeLinecap="round">
        <path d="M366 238a20 20 0 0 1 28 0" className="sv-signal" style={time(2.4)} />
        <path d="M353 223a38 38 0 0 1 54 0" className="sv-signal" style={time(2.4, 0.25)} />
        <path d="M340 208a57 57 0 0 1 80 0" className="sv-signal" style={time(2.4, 0.5)} />
      </g>
      <path d="M330 296l50-38 50 38v58h-100z" fill={fill("white")} />
      <path d="M380 258l50 38v58h-50z" fill={INK} fillOpacity={0.08} />
      <path d="M318 302l62-48 62 48" fill="none" stroke={RED} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M369 354v-30a11 11 0 0 1 22 0v30z" fill="#2f3555" />
      <rect x={341} y={308} width={18} height={18} rx={3} fill={YELLOW} className="sv-window" style={time(5, 0.5)} />
      <rect x={401} y={308} width={18} height={18} rx={3} fill={YELLOW} className="sv-window" style={time(5, 0.9)} />
      <path d="M464 344h42v36h-42z" fill="#c9cff0" />
      <path d="M454 348l31-28 31 28z" fill={fill("blue")} />
      <rect x={478} y={356} width={14} height={13} rx={2} fill={YELLOW} className="sv-window" style={time(5, 1.5)} />

      <g className="sv-drift" style={time(9)}>
        <g transform="rotate(-24 400 84)">
          <path d="M340 84h120" stroke={EDGE} strokeWidth={6} />
          {[304, 432].map((x) => (
            <g key={x}>
              <rect x={x} y={62} width={64} height={44} rx={4} fill={fill("blue")} stroke={BLUE_LIGHT} strokeWidth={1.5} />
              <path d={`M${x + 16} 62v44M${x + 32} 62v44M${x + 48} 62v44M${x} 84h64`} stroke={INK} strokeOpacity={0.35} strokeWidth={1.5} />
            </g>
          ))}
          <rect x={377} y={56} width={46} height={56} rx={9} fill={fill("white")} />
          <circle cx={400} cy={84} r={11} fill={fill("red")} />
          <path d="M386 112h28l-6 12h-16z" fill={EDGE} />
          <circle cx={414} cy={65} r={3.5} fill={RED} className="sv-blink" style={time(1.6)} />
        </g>
      </g>
    </>
  );
}

/** Servers feed the laptop, the camera watches, the reader checks a finger. */
function Equipment() {
  return (
    <>
      <defs>
        <linearGradient id="sv-cone" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor={YELLOW} stopOpacity="0.5" />
          <stop offset="1" stopColor={YELLOW} stopOpacity="0" />
        </linearGradient>
        <clipPath id="sv-reader-clip">
          <rect x={452} y={262} width={64} height={76} rx={8} />
        </clipPath>
      </defs>
      <ellipse cx={284} cy={384} rx={250} ry={20} fill={fill("floor")} />

      <path d="M180 74l24 14v276l-24 12z" fill="#1b2038" />
      <rect x={48} y={74} width={134} height={302} rx={12} fill={fill("panel")} stroke={EDGE} strokeWidth={1.5} />
      {[0, 1, 2, 3, 4].map((i) => {
        const y = 90 + i * 55;
        return (
          <g key={i}>
            <rect x={62} y={y} width={106} height={45} rx={7} fill={fill("screen")} stroke={EDGE} strokeOpacity={0.5} />
            <circle cx={77} cy={y + 15} r={4.5} fill={i === 3 ? YELLOW : BLUE_LIGHT} className="sv-blink" style={time(1.1 + i * 0.37, -i * 0.3)} />
            <circle cx={77} cy={y + 30} r={4.5} fill={i === 1 ? RED : BLUE} className="sv-blink" style={time(1.7 + i * 0.21, -i * 0.5)} />
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <rect key={n} x={94 + n * 11} y={y + 12} width={5} height={21} rx={2.5} fill={EDGE} className={(n + i) % 3 === 0 ? "sv-glow" : undefined} style={time(1.8, -n * 0.3)} />
            ))}
          </g>
        );
      })}

      <Flow d="M182 332C208 332 200 351 228 351" color={BLUE_LIGHT} t={1.8} />
      <Flow d="M182 222C214 222 214 252 250 252" color={YELLOW} t={2.2} delay={0.6} />

      <g className="sv-pan" style={{ ...time(8), transformOrigin: "472px 84px" }}>
        <g transform="rotate(-28 472 84)">
          <path d="M376 76v24L196 178V22z" fill={fill("cone")} />
        </g>
      </g>

      <rect x={240} y={206} width={196} height={136} rx={12} fill={fill("panel")} stroke={EDGE} strokeWidth={1.5} />
      <rect x={250} y={216} width={176} height={116} rx={6} fill={fill("blue")} />
      <path d="M216 342h244l-10 14a10 10 0 0 1-8 4H234a10 10 0 0 1-8-4z" fill={fill("white")} />
      <path d="M338 226l36 13v25c0 24-15 40-36 50-21-10-36-26-36-50v-25z" fill={fill("white")} />
      <path d="M321 266l12 12 23-25" pathLength={100} fill="none" stroke={RED} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" className="sv-draw" style={time(5)} />

      <path d="M528 40v84" stroke={EDGE} strokeWidth={12} strokeLinecap="round" />
      <path d="M528 82h-54" stroke={EDGE} strokeWidth={10} />
      <g className="sv-pan" style={{ ...time(8), transformOrigin: "472px 84px" }}>
        <g transform="rotate(-28 472 84)">
          <rect x={384} y={62} width={122} height={50} rx={14} fill={fill("white")} />
          <path d="M372 52h112a8 8 0 0 1 8 8v4H372a6 6 0 0 1 0-12z" fill={fill("red")} />
          <rect x={372} y={68} width={30} height={40} rx={10} fill={INK} />
          <circle cx={387} cy={88} r={11} fill={fill("blue")} />
          <circle cx={384} cy={84} r={3.5} fill={WHITE} />
          <circle cx={488} cy={98} r={4} fill={RED} className="sv-blink" style={time(1.4)} />
        </g>
      </g>

      <rect x={438} y={246} width={92} height={136} rx={16} fill={fill("panel")} stroke={EDGE} strokeWidth={1.5} />
      <rect x={452} y={262} width={64} height={76} rx={8} fill={fill("screen")} />
      <g fill="none" stroke={BLUE_LIGHT} strokeWidth={3.5} strokeLinecap="round">
        <path d="M463 308v-10a21 21 0 0 1 42 0v14" />
        <path d="M471 318v-20a13 13 0 0 1 26 0v22" />
        <path d="M479 326v-28a5 5 0 0 1 10 0v28" />
      </g>
      <g clipPath="url(#sv-reader-clip)">
        <g className="sv-scan" style={time(3.2)}>
          <rect x={452} y={276} width={64} height={22} fill={YELLOW} fillOpacity={0.18} />
          <rect x={452} y={297} width={64} height={3} fill={YELLOW} />
        </g>
      </g>
      <rect x={464} y={354} width={40} height={10} rx={5} fill={YELLOW} className="sv-glow" style={time(3.2)} />
    </>
  );
}

/** The camera flashes, a photo comes out, and the likes start rising. */
function Media() {
  const wave = [10, 22, 34, 18, 28, 40, 24, 14, 30, 38, 20, 12, 26, 34, 16];
  const heart = "M0 9l-10-10a6 6 0 0 1 10-7 6 6 0 0 1 10 7z";
  return (
    <>
      <defs>
        <radialGradient id="sv-flash">
          <stop offset="0" stopColor={WHITE} />
          <stop offset="0.25" stopColor={WHITE} stopOpacity="0.65" />
          <stop offset="1" stopColor={WHITE} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={290} cy={394} rx={230} ry={16} fill={fill("floor")} />
      <rect x={36} y={92} width={322} height={228} rx={18} fill={fill("panel")} stroke={EDGE} strokeWidth={1.5} />
      <rect x={52} y={108} width={290} height={160} rx={10} fill={fill("blue")} />
      <circle cx={280} cy={146} r={17} fill={fill("yellow")} className="sv-float" style={time(7)} />
      <path d="M52 250l70-66 44 38 56-60 120 88v8a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10z" fill="#3a45a5" />
      <path d="M52 262l58-32 62 24 74-34 96 38a10 10 0 0 1-10 10H62a10 10 0 0 1-10-6z" fill="#28307a" />
      <rect x={64} y={120} width={52} height={20} rx={10} fill={INK} fillOpacity={0.55} />
      <circle cx={77} cy={130} r={4.5} fill={RED} className="sv-blink" style={time(1.4)} />
      <rect x={87} y={127} width={20} height={6} rx={3} fill={WHITE} />
      <circle cx={184} cy={190} r={36} fill="none" stroke={WHITE} strokeWidth={3} className="sv-ripple" style={time(3)} />
      <circle cx={184} cy={190} r={31} fill={fill("white")} />
      <path d="M175 174v32l27-16z" fill={RED} stroke={RED} strokeWidth={3} strokeLinejoin="round" />
      <rect x={52} y={288} width={290} height={8} rx={4} fill={WHITE} fillOpacity={0.16} />
      <rect x={52} y={288} width={200} height={8} rx={4} fill={RED} className="sv-fill" style={time(9)} />

      <rect x={36} y={332} width={236} height={58} rx={14} fill={fill("panel")} stroke={EDGE} strokeWidth={1.5} />
      {wave.map((h, i) => (
        <rect key={i} x={54 + i * 13.5} y={361 - h / 2} width={6} height={h} rx={3} fill={i < 6 ? YELLOW : BLUE_LIGHT} className="sv-bar" style={time(1 + (i % 4) * 0.18, -i * 0.21)} />
      ))}

      <g transform="rotate(8 452 170)">
        <g className="sv-print" style={time(7)}>
          <rect x={392} y={92} width={122} height={140} rx={8} fill={fill("white")} />
          <rect x={402} y={102} width={102} height={90} rx={4} fill={fill("yellow")} />
          <path d="M402 192v-22l30-26 24 20 18-14 30 26v16z" fill="#a92c34" />
          <circle cx={478} cy={124} r={9} fill={WHITE} />
        </g>
      </g>

      <path d="M344 232l12-24h60l12 24z" fill={fill("white")} />
      <rect x={300} y={228} width={216} height={148} rx={22} fill={fill("white")} />
      <rect x={300} y={256} width={216} height={18} fill={fill("red")} />
      <rect x={456} y={214} width={34} height={14} rx={5} fill={RED} />
      <circle cx={392} cy={308} r={56} fill={INK} />
      <circle cx={392} cy={308} r={56} fill="none" stroke={EDGE} strokeWidth={3} />
      <circle cx={392} cy={308} r={40} fill={fill("blue")} />
      <g className="sv-aperture" style={{ ...time(7), transformOrigin: "392px 308px" }}>
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} d="M392 268a40 40 0 0 1 34.6 20l-16 9.2a22 22 0 0 0-18.6-11z" fill={INK} fillOpacity={0.55} transform={`rotate(${a} 392 308)`} />
        ))}
      </g>
      <circle cx={380} cy={295} r={9} fill={WHITE} fillOpacity={0.8} />
      <circle cx={484} cy={300} r={8} fill={fill("yellow")} />
      <circle cx={386} cy={218} r={150} fill={fill("flash")} className="sv-flash" style={time(7)} />

      <g className="sv-float" style={time(5, -2)}>
        <path d="M368 28h96a16 16 0 0 1 16 16v26a16 16 0 0 1-16 16h-66l-20 18V86h-10a16 16 0 0 1-16-16V44a16 16 0 0 1 16-16z" fill={fill("red")} />
        <path d={heart} transform="translate(382 58) scale(1.15)" fill={WHITE} />
        <rect x={404} y={47} width={56} height={8} rx={4} fill={WHITE} />
        <rect x={404} y={62} width={36} height={6} rx={3} fill={WHITE} fillOpacity={0.6} />
      </g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${502 + i * 15} ${92 - (i % 2) * 16})`}>
          <path d={heart} fill={[RED, YELLOW, BLUE_LIGHT][i]} className="sv-rise" style={time(3.6, i * 1.2)} />
        </g>
      ))}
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

/** For services created in the CMS, which have no drawing: their icon, in orbit. */
function IconScene({ Icon }: { Icon: LucideIcon }) {
  return (
    <>
      <g fill="none" stroke={BLUE}>
        <circle cx={280} cy={220} r={190} strokeOpacity={0.18} />
        <circle cx={280} cy={220} r={146} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="3 13" strokeLinecap="round" className="sv-spin" style={{ ...time(60), transformOrigin: "280px 220px" }} />
      </g>
      <g className="sv-spin" style={{ ...time(16), transformOrigin: "280px 220px" }}>
        <circle cx={280} cy={30} r={8} fill={RED} />
        <circle cx={280} cy={366} r={6} fill={YELLOW} />
      </g>
      <g className="sv-float" style={time(5)}>
        <rect x={200} y={140} width={160} height={160} rx={40} fill={fill("blue")} stroke={BLUE_LIGHT} strokeWidth={2} />
        <Icon x={236} y={176} width={88} height={88} color={WHITE} strokeWidth={1.6} />
      </g>
    </>
  );
}

/** Decorative: the page's text already says what the picture shows. */
export default function ServiceIllustration({
  slug,
  Icon,
  className,
}: {
  slug: string;
  Icon: LucideIcon;
  className?: string;
}) {
  const Drawing = hasServiceIllustration(slug) ? ILLUSTRATIONS[slug] : null;
  return (
    <svg viewBox="0 0 560 440" className={`sv-art block h-auto w-full overflow-visible ${className ?? ""}`} aria-hidden="true" focusable="false">
      <Defs />
      <circle cx={280} cy={220} r={300} fill={fill("glow")} />
      {Drawing ? <Drawing /> : <IconScene Icon={Icon} />}
    </svg>
  );
}

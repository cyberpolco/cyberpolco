import Image from "next/image";
import type { ClientLogo } from "@/lib/db/client-logos";

export default function ClientLogos({ logos }: { logos: ClientLogo[] }) {
  // The track is doubled so the -50% → 0% marquee loops seamlessly; the
  // second copy is hidden from assistive tech so names aren't read twice.
  const track = [...logos, ...logos];

  return (
    <div className="logo-marquee mx-auto max-w-2xl">
      <div className="logo-marquee-track">
        {track.map((client, i) => {
          const duplicate = i >= logos.length;
          const card = (
            <>
              <div className="flex h-28 w-full items-center justify-center rounded-2xl bg-white p-3 shadow-sm">
                <Image
                  src={client.logo}
                  alt={duplicate ? "" : client.name}
                  width={200}
                  height={96}
                  className="h-24 w-auto object-contain"
                />
              </div>
              <p className="text-center text-sm font-medium text-white/80">{client.name}</p>
            </>
          );
          const className = "flex w-[230px] flex-none flex-col items-center gap-3";
          return client.website ? (
            <a
              key={`${client.id}-${i}`}
              href={client.website}
              target="_blank"
              rel="noopener noreferrer"
              aria-hidden={duplicate || undefined}
              tabIndex={duplicate ? -1 : undefined}
              className={`${className} transition-opacity hover:opacity-90`}
            >
              {card}
            </a>
          ) : (
            <div key={`${client.id}-${i}`} aria-hidden={duplicate || undefined} className={className}>
              {card}
            </div>
          );
        })}
      </div>
    </div>
  );
}

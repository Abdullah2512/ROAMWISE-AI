import React from "react";

interface DestinationArtworkProps {
  slug: string;
  /** Optional tour photo URL from the API; falls back to the bundled photo. */
  src?: string;
  label?: string;
  alt?: string;
  className?: string;
}

const DESTINATION_PHOTOS: Record<string, string> = {
  hunza: "/images/destinations/hunza.jpg",
  skardu: "/images/destinations/skardu.jpg",
  islamabad: "/images/destinations/islamabad.jpg",
  lahore: "/images/destinations/lahore.jpg",
  karachi: "/images/destinations/karachi.jpg",
  swat: "/images/destinations/swat.jpg",
  naran: "/images/destinations/naran.jpg",
  kaghan: "/images/destinations/naran.jpg",
  chitral: "/images/destinations/chitral.jpg",
  murree: "/images/destinations/murree.jpg",
};

export function DestinationArtwork({
  slug,
  src,
  label,
  alt,
  className = "",
}: DestinationArtworkProps) {
  const photoSrc = src || DESTINATION_PHOTOS[slug] || DESTINATION_PHOTOS.hunza;

  return (
    <div
      className={`relative overflow-hidden select-none bg-[#17252a] ${className}`}
    >
      {/* Real local destination photograph */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photoSrc}
        alt={alt || label || `${slug} destination view`}
        loading="lazy"
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />

      {/* Subtle gradient scrim for crisp badge/text legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-black/20"
      />

      {label && (
        <span className="absolute bottom-3 left-4 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-white/90 drop-shadow-xs">
          {label}
        </span>
      )}
    </div>
  );
}

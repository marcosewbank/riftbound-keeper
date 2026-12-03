"use client";

import { useState } from "react";
import Image from "next/image";

export function CardImage({
  src,
  alt,
  sizes,
  preload = false,
  landscape = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  preload?: boolean;
  landscape?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={landscape ? "art landscape" : "art"}>
      {!src || failed ? (
        <div className="art-fallback" aria-hidden="true">
          {(alt || "?").slice(0, 1)}
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          preload={preload}
          onError={() => setFailed(true)}
          style={{ objectFit: "cover" }}
        />
      )}
    </div>
  );
}

import type { MetaDescriptor } from "react-router";

// Facts about FarmSlicer that more than one page uses.

export const SITE = {
  name: "FarmSlicer",
  /** The production origin, without a trailing slash. */
  url: "https://farmslicer.com",
  tagline: "Slice and run a 3D print farm from the browser.",
  description:
    "FarmSlicer is an open-source, self-hosted slicer and print-farm manager: OrcaSlicer's engine on your server or in your browser, sending to Bambu Lab, Klipper, OctoPrint, Prusa, and Elegoo printers.",
  repo: "https://github.com/cinderblock/FarmSlicer",
  image: "ghcr.io/cinderblock/farmslicer",
  demo: "https://demo.farmslicer.com",
  /** Flip when demo.farmslicer.com is up: until then the page says it's coming. */
  demoLive: false,
  license: "AGPL-3.0-or-later",
} as const;

/**
 * A page's title, description, canonical link, and social cards (Open Graph
 * and Twitter, with public/og.png).
 */
export function pageMeta({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  /** The page's path, starting with "/". */
  path: string;
}): MetaDescriptor[] {
  const url = `${SITE.url}${path}`;
  const image = `${SITE.url}/og.png`;
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: SITE.name },
    { property: "og:url", content: url },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:image", content: image },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
  ];
}

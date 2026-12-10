/**
 * Generate a deterministic, high-contrast SVG gradient artwork as a data URI
 * so curated tracks and tracks without remote covers always display rich album art.
 */
export function createArtworkDataUri(title: string, subtitle: string, hueSeed: number): string {
  const h1 = ((hueSeed % 360) + 360) % 360;
  const h2 = (h1 + 48) % 360;
  const h3 = (h1 + 112) % 360;

  const safeTitle = escapeXml(title.slice(0, 12));
  const safeSub = escapeXml(subtitle.slice(0, 16));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="hsl(${h1}, 62%, 22%)"/>
      <stop offset="55%" stop-color="hsl(${h2}, 58%, 28%)"/>
      <stop offset="100%" stop-color="hsl(${h3}, 64%, 20%)"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <circle cx="388" cy="128" r="144" fill="hsl(${h2}, 75%, 60%)" fill-opacity="0.16"/>
  <circle cx="118" cy="400" r="176" fill="hsl(${h3}, 75%, 58%)" fill-opacity="0.14"/>
  <circle cx="256" cy="236" r="98" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="2"/>
  <circle cx="256" cy="236" r="56" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="2"/>
  <text x="256" y="250" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="36" font-weight="700">${safeTitle}</text>
  <text x="256" y="294" text-anchor="middle" fill="#e2e8f0" fill-opacity="0.82" font-family="sans-serif" font-size="20">${safeSub}</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

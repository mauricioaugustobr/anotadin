// ---------------------------------------------------------------------------
// Converte links comuns em endereços de incorporação (iframe)
// ---------------------------------------------------------------------------

export interface EmbedInfo {
  src: string;
  provider: string;
  /** Altura fixa em px; sem ela usa proporção 16:9. */
  height?: number;
}

export function toEmbed(raw: string): EmbedInfo | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^www\.|^m\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com') {
    const id =
      host === 'youtu.be'
        ? parts[0]
        : url.searchParams.get('v') ?? (['shorts', 'embed', 'live'].includes(parts[0]) ? parts[1] : null);
    if (id) return { src: `https://www.youtube-nocookie.com/embed/${id}`, provider: 'YouTube' };
  }
  if (host === 'vimeo.com' && /^\d+$/.test(parts[0] ?? '')) {
    return { src: `https://player.vimeo.com/video/${parts[0]}`, provider: 'Vimeo' };
  }
  if (host === 'open.spotify.com' && parts.length >= 2) {
    const p = parts[0].startsWith('intl-') ? parts.slice(1) : parts;
    const tall = p[0] !== 'track' && p[0] !== 'episode';
    return { src: `https://open.spotify.com/embed/${p[0]}/${p[1]}`, provider: 'Spotify', height: tall ? 380 : 152 };
  }
  if ((host === 'google.com' || host.startsWith('google.') || host === 'maps.google.com') && url.pathname.startsWith('/maps')) {
    const place = parts[1] === 'place' && parts[2] ? decodeURIComponent(parts[2]).replace(/\+/g, ' ') : null;
    const at = url.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const q = url.searchParams.get('q') ?? place ?? (at ? `${at[1]},${at[2]}` : null);
    if (q) return { src: `https://maps.google.com/maps?q=${encodeURIComponent(q)}&output=embed`, provider: 'Google Maps', height: 360 };
  }
  if (host === 'figma.com') {
    return { src: `https://www.figma.com/embed?embed_host=anotadin&url=${encodeURIComponent(url.href)}`, provider: 'Figma', height: 450 };
  }
  if ((host === 'twitter.com' || host === 'x.com') && parts[1] === 'status' && parts[2]) {
    return { src: `https://platform.twitter.com/embed/Tweet.html?id=${parts[2]}`, provider: 'X / Twitter', height: 560 };
  }
  if (host === 'codepen.io' && parts[1] === 'pen' && parts[2]) {
    return { src: `https://codepen.io/${parts[0]}/embed/${parts[2]}?default-tab=result`, provider: 'CodePen', height: 400 };
  }
  if (host === 'loom.com' && parts[0] === 'share' && parts[1]) {
    return { src: `https://www.loom.com/embed/${parts[1]}`, provider: 'Loom' };
  }
  return null;
}

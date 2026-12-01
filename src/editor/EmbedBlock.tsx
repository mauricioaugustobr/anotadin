// ---------------------------------------------------------------------------
// Bloco de incorporação: cole um link e ele vira player, mapa ou protótipo
// ---------------------------------------------------------------------------

import { useState } from 'react';
import { ExternalLink, Link2 } from 'lucide-react';
import { useAppStore } from '@/store/appStore';
import { toEmbed } from '@/lib/embeds';
import type { Block } from '@/types';

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function EmbedBlock({ block }: { block: Block }) {
  const [draft, setDraft] = useState('');
  const url = block.embedUrl ?? '';

  if (!url) {
    const save = () => {
      const v = draft.trim();
      if (v) useAppStore.getState().updateBlock(block.id, { embedUrl: /^https?:\/\//.test(v) ? v : `https://${v}` }, 'structural');
    };
    return (
      <div className="embed-empty">
        <Link2 size={16} />
        <input
          className="embed-input"
          placeholder="Cole um link do YouTube, Vimeo, Spotify, Google Maps, Figma, X, CodePen ou Loom"
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            }
          }}
        />
        <button className="embed-save" onClick={save}>Incorporar</button>
      </div>
    );
  }

  const info = toEmbed(url);
  return (
    <div className="embed-wrap">
      {info ? (
        <div className="embed-frame" style={info.height ? { height: info.height } : { aspectRatio: '16 / 9' }}>
          <iframe
            src={info.src}
            title={info.provider}
            loading="lazy"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : (
        <div className="embed-fallback">Esse site não permite incorporação. Abra pelo link abaixo.</div>
      )}
      <div className="embed-foot">
        <a href={url} target="_blank" rel="noreferrer noopener">
          <ExternalLink size={12} /> {info?.provider ?? hostOf(url)}
        </a>
        <button onClick={() => useAppStore.getState().updateBlock(block.id, { embedUrl: '' }, 'structural')}>Trocar link</button>
      </div>
    </div>
  );
}

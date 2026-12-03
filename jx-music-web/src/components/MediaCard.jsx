import React from 'react';
import { Play, Pause } from 'lucide-react';

export function MediaCard({ item, isPlayingCurrent, onPlay, onOpen }) {
  const isArtist = item.type === 'artist';
  const isPlayable = Boolean(item.videoId);

  const handleClick = () => {
    if (isPlayable && !item.browseId) {
      onPlay?.(item);
    } else if (item.browseId || item.playlistId) {
      onOpen?.(item);
    } else if (isPlayable) {
      onPlay?.(item);
    }
  };

  return (
    <div className="liquid-card jx-media-card" onClick={handleClick}>
      <div className={`jx-thumb-box ${isArtist ? 'round' : ''}`}>
        <img
          src={item.thumbnail || '/jx-logo.png'}
          alt={item.title}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = '/jx-logo.png';
          }}
        />
        {(isPlayable || item.browseId || item.playlistId) && (
          <button
            className={`jx-play-fab ${isPlayingCurrent ? 'visible' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              if (isPlayable) onPlay?.(item);
              else onOpen?.(item);
            }}
            title={isPlayable ? 'Play' : 'Open'}
          >
            {isPlayingCurrent ? <Pause size={18} fill="#000" /> : <Play size={18} fill="#000" />}
          </button>
        )}
      </div>

      <div style={{ minWidth: 0 }}>
        <div
          className="truncate"
          style={{
            fontWeight: 700,
            fontSize: '0.94rem',
            color: isPlayingCurrent ? 'var(--jx-accent)' : '#fff',
          }}
        >
          {item.title}
        </div>
        <div
          className="truncate"
          style={{ fontSize: '0.8rem', color: 'var(--jx-text-muted)', marginTop: 2 }}
        >
          {item.artist || item.views || item.year || item.type}
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import {
  Play,
  Pause,
  Heart,
  ListPlus,
  Download,
  Dna,
  PlusSquare,
  Trash2,
} from 'lucide-react';
import { api } from '../utils/api';

export function TrackRow({
  track,
  index,
  isCurrent,
  isPlaying,
  isLiked,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onOpenDna,
  onRemove,
}) {
  return (
    <div
      className={`jx-track-row ${isCurrent ? 'playing' : ''}`}
      onClick={() => onPlay(track)}
    >
      <div
        style={{
          width: 24,
          textAlign: 'center',
          fontSize: '0.84rem',
          fontWeight: 700,
          color: isCurrent ? 'var(--jx-accent)' : 'var(--jx-text-dim)',
        }}
      >
        {isCurrent && isPlaying ? <Pause size={15} /> : index != null ? index + 1 : <Play size={14} />}
      </div>

      <img
        src={track.thumbnail || '/jx-logo.png'}
        alt={track.title}
        style={{
          width: 48,
          height: 48,
          borderRadius: 12,
          objectFit: 'cover',
          background: 'var(--jx-surface-high)',
        }}
        onError={(e) => {
          e.currentTarget.src = '/jx-logo.png';
        }}
      />

      <div style={{ minWidth: 0 }}>
        <div
          className="truncate"
          style={{
            fontWeight: 700,
            fontSize: '0.93rem',
            color: isCurrent ? 'var(--jx-accent)' : '#fff',
          }}
        >
          {track.title}
        </div>
        <div className="truncate" style={{ fontSize: '0.8rem', color: 'var(--jx-text-muted)' }}>
          {track.artist || 'Unknown Artist'}
          {track.album?.name ? ` • ${track.album.name}` : ''}
        </div>
      </div>

      <div
        style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        onClick={(e) => e.stopPropagation()}
      >
        {onToggleLike && (
          <button
            className={`jx-icon-btn ${isLiked ? 'active-tint' : ''}`}
            style={{ width: 32, height: 32 }}
            onClick={() => onToggleLike(track)}
            title="Like song"
          >
            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
          </button>
        )}
        {onAddToQueue && (
          <button
            className="jx-icon-btn"
            style={{ width: 32, height: 32 }}
            onClick={() => onAddToQueue(track)}
            title="Add to queue"
          >
            <ListPlus size={14} />
          </button>
        )}
        {onAddToPlaylist && (
          <button
            className="jx-icon-btn"
            style={{ width: 32, height: 32 }}
            onClick={() => onAddToPlaylist(track)}
            title="Add to playlist"
          >
            <PlusSquare size={14} />
          </button>
        )}
        {onOpenDna && track.videoId && (
          <button
            className="jx-icon-btn"
            style={{ width: 32, height: 32 }}
            onClick={() => onOpenDna(track)}
            title="Music DNA"
          >
            <Dna size={14} />
          </button>
        )}
        {track.videoId && (
          <a
            href={api.downloadUrl(track.videoId, track.title)}
            className="jx-icon-btn"
            style={{ width: 32, height: 32, textDecoration: 'none' }}
            title="Download track"
          >
            <Download size={14} />
          </a>
        )}
        {onRemove && (
          <button
            className="jx-icon-btn"
            style={{ width: 32, height: 32 }}
            onClick={() => onRemove(track)}
            title="Remove"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      <div
        style={{
          fontSize: '0.8rem',
          color: 'var(--jx-text-dim)',
          minWidth: 42,
          textAlign: 'right',
        }}
      >
        {track.durationText || ''}
      </div>
    </div>
  );
}

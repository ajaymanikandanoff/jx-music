import React, { useEffect, useState } from 'react';
import { Compass, Play } from 'lucide-react';
import { api } from '../utils/api';
import { MediaCard } from './MediaCard';
import { TrackRow } from './TrackRow';

export function ExploreView({
  player,
  library,
  onOpenDetail,
  onToggleLike,
  onAddToPlaylist,
  onOpenDna,
}) {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .getExplore()
      .then((res) => setSections(res.sections || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const likedIds = new Set((library.liked || []).map((t) => t.videoId || t.id));

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
        <div
          style={{
            width: 46,
            height: 46,
            borderRadius: 16,
            background: 'var(--jx-accent-dim)',
            color: 'var(--jx-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Compass size={24} />
        </div>
        <div>
          <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.7rem', fontWeight: 800 }}>
            Charts & Explore
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--jx-text-muted)' }}>
            New releases, trending tracks, and global charts
          </p>
        </div>
      </div>

      {loading && <p style={{ color: 'var(--jx-text-muted)' }}>Loading charts & explore...</p>}
      {error && <p style={{ color: '#ff7b7b' }}>{error}</p>}

      {!loading &&
        sections.map((section, idx) => {
          const songs = section.items.filter((i) => i.videoId);
          return (
            <section key={`${section.title}-${idx}`} className="jx-section">
              <div className="jx-section-header">
                <h2 className="jx-section-title">{section.title}</h2>
                {songs.length > 1 && (
                  <button
                    className="btn-ghost"
                    style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                    onClick={() => player.playTrack(songs[0], songs)}
                  >
                    <Play size={14} /> Play all
                  </button>
                )}
              </div>

              {songs.length === section.items.length && songs.length > 0 ? (
                <div className="liquid-card" style={{ padding: 8 }}>
                  {songs.map((track, tIdx) => (
                    <TrackRow
                      key={`${track.id}-${tIdx}`}
                      track={track}
                      index={tIdx}
                      isCurrent={
                        (player.currentTrack?.videoId || player.currentTrack?.id) ===
                        (track.videoId || track.id)
                      }
                      isPlaying={player.isPlaying}
                      isLiked={likedIds.has(track.videoId || track.id)}
                      onPlay={(t) => player.playTrack(t, songs)}
                      onToggleLike={onToggleLike}
                      onAddToQueue={player.addToQueue}
                      onAddToPlaylist={onAddToPlaylist}
                      onOpenDna={onOpenDna}
                    />
                  ))}
                </div>
              ) : (
                <div className="jx-grid">
                  {section.items.map((item, iIdx) => (
                    <MediaCard
                      key={`${item.id}-${iIdx}`}
                      item={item}
                      isPlayingCurrent={
                        player.isPlaying &&
                        (player.currentTrack?.videoId || player.currentTrack?.id) ===
                          (item.videoId || item.id)
                      }
                      onPlay={(t) => player.playTrack(t, songs.length ? songs : [t])}
                      onOpen={onOpenDetail}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
    </div>
  );
}

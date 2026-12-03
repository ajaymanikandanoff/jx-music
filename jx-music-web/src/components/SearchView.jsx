import React, { useEffect, useState } from 'react';
import { Play, Search as SearchIcon } from 'lucide-react';
import { api } from '../utils/api';
import { MediaCard } from './MediaCard';
import { TrackRow } from './TrackRow';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'videos', label: 'Videos' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'playlists', label: 'Playlists' },
];

const QUICK_SEARCHES = [
  'Anirudh Ravichander',
  'A.R. Rahman',
  'The Weeknd',
  'Daft Punk',
  'Tamil Hits',
  'Lo-fi Beats',
];

export function SearchView({
  query,
  onSelectQuery,
  player,
  library,
  onOpenDetail,
  onToggleLike,
  onAddToPlaylist,
  onOpenDna,
}) {
  const [filter, setFilter] = useState('all');
  const [results, setResults] = useState({ topResult: null, sections: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!query?.trim()) {
      setResults({ topResult: null, sections: [] });
      return;
    }
    setLoading(true);
    setError(null);
    api
      .search(query, filter)
      .then((res) => setResults(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [query, filter]);

  const likedIds = new Set((library.liked || []).map((t) => t.videoId || t.id));

  if (!query?.trim()) {
    return (
      <div style={{ paddingTop: 24 }}>
        <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.7rem', fontWeight: 800, marginBottom: 8 }}>
          Search YouTube Music
        </h1>
        <p style={{ color: 'var(--jx-text-muted)', marginBottom: 20 }}>
          Type in the top search bar or pick a quick search below:
        </p>
        <div className="jx-chips-row">
          {QUICK_SEARCHES.map((q) => (
            <button key={q} className="jx-chip" onClick={() => onSelectQuery(q)}>
              <SearchIcon size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />
              {q}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', fontWeight: 800 }}>
          Results for “{query}”
        </h1>
      </div>

      <div className="jx-chips-row">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className={`jx-chip ${filter === f.id ? 'active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <p style={{ color: 'var(--jx-text-muted)' }}>Searching...</p>}
      {error && <p style={{ color: '#ff7b7b' }}>{error}</p>}

      {!loading && results.topResult && (
        <section className="jx-section">
          <h2 className="jx-section-title" style={{ marginBottom: 12 }}>
            Top Result
          </h2>
          <div
            className="liquid-card"
            style={{
              padding: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              maxWidth: 520,
              cursor: 'pointer',
            }}
            onClick={() =>
              results.topResult.videoId
                ? player.playTrack(results.topResult)
                : onOpenDetail(results.topResult)
            }
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
              <img
                src={results.topResult.thumbnail || '/jx-logo.png'}
                alt={results.topResult.title}
                style={{ width: 76, height: 76, borderRadius: 16, objectFit: 'cover' }}
              />
              <div style={{ minWidth: 0 }}>
                <div className="truncate" style={{ fontWeight: 800, fontSize: '1.15rem' }}>
                  {results.topResult.title}
                </div>
                <div className="truncate" style={{ color: 'var(--jx-text-muted)', fontSize: '0.88rem', marginTop: 3 }}>
                  {results.topResult.artist || results.topResult.type}
                </div>
              </div>
            </div>
            <button className="btn-primary">
              <Play size={16} fill="#000" /> Play
            </button>
          </div>
        </section>
      )}

      {!loading &&
        results.sections.map((section, idx) => {
          const tracks = section.items.filter((i) => i.videoId);
          const allPlayable = tracks.length > 0 && tracks.length === section.items.length;

          return (
            <section key={`${section.title}-${idx}`} className="jx-section">
              <div className="jx-section-header">
                <h2 className="jx-section-title">{section.title}</h2>
                {tracks.length > 1 && (
                  <button
                    className="btn-ghost"
                    style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                    onClick={() => player.playTrack(tracks[0], tracks)}
                  >
                    <Play size={14} /> Play all
                  </button>
                )}
              </div>

              {allPlayable ? (
                <div className="liquid-card" style={{ padding: 8 }}>
                  {tracks.map((track, tIdx) => (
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
                      onPlay={(t) => player.playTrack(t, tracks)}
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
                      onPlay={(t) => player.playTrack(t, tracks.length ? tracks : [t])}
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

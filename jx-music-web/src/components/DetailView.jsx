import React, { useEffect, useState } from 'react';
import { Play, Shuffle } from 'lucide-react';
import { api } from '../utils/api';
import { MediaCard } from './MediaCard';
import { TrackRow } from './TrackRow';

export function DetailView({
  target,
  player,
  library,
  onOpenDetail,
  onToggleLike,
  onAddToPlaylist,
  onOpenDna,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!target) return;
    setLoading(true);
    setError(null);
    const id = target.browseId || target.playlistId || target.id;
    let req;
    if (target.type === 'artist' || (id && id.startsWith('UC'))) {
      req = api.getArtist(id);
    } else if (target.type === 'album' || (id && id.startsWith('MPREb_'))) {
      req = api.getAlbum(id);
    } else {
      req = api.getPlaylist(target.playlistId || id);
    }

    req
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [target]);

  const likedIds = new Set((library.liked || []).map((t) => t.videoId || t.id));

  if (loading) return <p style={{ color: 'var(--jx-text-muted)' }}>Loading...</p>;
  if (error) return <p style={{ color: '#ff7b7b' }}>{error}</p>;
  if (!data) return null;

  const isArtist = Boolean(data.sections);
  const tracks = data.tracks || [];

  const handleShufflePlay = (list) => {
    if (!list.length) return;
    const shuffled = [...list].sort(() => Math.random() - 0.5);
    player.playTrack(shuffled[0], shuffled);
  };

  return (
    <div>
      <div
        className="liquid-card"
        style={{
          padding: 24,
          marginBottom: 24,
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 22,
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--jx-accent) 14%, transparent) 0%, rgba(16,22,2,0.88) 65%)',
        }}
      >
        <img
          src={data.thumbnail || target.thumbnail || '/jx-logo.png'}
          alt={data.title || data.name}
          style={{
            width: 170,
            height: 170,
            borderRadius: isArtist ? 999 : 22,
            objectFit: 'cover',
            boxShadow: '0 14px 36px rgba(0,0,0,0.55)',
          }}
        />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              color: 'var(--jx-accent)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
            }}
          >
            {isArtist ? 'Artist' : target.type || 'Collection'}
          </div>
          <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '2rem', fontWeight: 800, marginTop: 4 }}>
            {data.title || data.name}
          </h1>
          {(data.subtitle || data.subscribers) && (
            <p style={{ color: 'var(--jx-text-muted)', marginTop: 4 }}>
              {data.subtitle || data.subscribers}
            </p>
          )}
          {data.description && (
            <p
              style={{
                color: 'var(--jx-text-dim)',
                fontSize: '0.84rem',
                marginTop: 8,
                maxWidth: 680,
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {data.description}
            </p>
          )}

          {tracks.length > 0 && (
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn-primary" onClick={() => player.playTrack(tracks[0], tracks)}>
                <Play size={16} fill="#000" /> Play All
              </button>
              <button className="btn-ghost" onClick={() => handleShufflePlay(tracks)}>
                <Shuffle size={15} /> Shuffle
              </button>
            </div>
          )}
        </div>
      </div>

      {tracks.length > 0 && (
        <div className="liquid-card" style={{ padding: 8 }}>
          {tracks.map((track, idx) => (
            <TrackRow
              key={`${track.id}-${idx}`}
              track={track}
              index={idx}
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
      )}

      {isArtist &&
        data.sections.map((section, idx) => {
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
                      isPlayingCurrent={false}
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

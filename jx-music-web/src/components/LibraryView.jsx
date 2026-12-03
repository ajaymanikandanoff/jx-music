import React, { useState, useRef } from 'react';
import {
  Heart,
  Clock,
  ListMusic,
  FolderOpen,
  Plus,
  Play,
  Trash2,
  Download,
  Upload,
} from 'lucide-react';
import { TrackRow } from './TrackRow';

export function LibraryView({
  initialSubTab = 'playlists',
  library,
  player,
  onToggleLike,
  onCreatePlaylist,
  onDeletePlaylist,
  onRemoveFromPlaylist,
  onAddToPlaylist,
  onOpenDna,
  onImportLibrary,
  localTracks,
  onAddLocalFiles,
}) {
  const [subTab, setSubTab] = useState(initialSubTab);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const fileInputRef = useRef(null);
  const importInputRef = useRef(null);

  const liked = library.liked || [];
  const history = library.history || [];
  const playlists = library.playlists || [];
  const likedIds = new Set(liked.map((t) => t.videoId || t.id));

  const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jx-music-library-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 18,
        }}
      >
        <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', fontWeight: 800 }}>
          Music Library
        </h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-ghost" onClick={handleExport}>
            <Download size={15} /> Backup JSON
          </button>
          <button className="btn-ghost" onClick={() => importInputRef.current?.click()}>
            <Upload size={15} /> Restore Backup
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((txt) => {
                try {
                  onImportLibrary(JSON.parse(txt));
                } catch {
                  alert('Invalid backup JSON file');
                }
              });
            }}
          />
        </div>
      </div>

      <div className="jx-chips-row">
        {[
          { id: 'playlists', label: `Playlists (${playlists.length})`, icon: ListMusic },
          { id: 'liked', label: `Liked (${liked.length})`, icon: Heart },
          { id: 'history', label: `History (${history.length})`, icon: Clock },
          { id: 'local', label: `Laptop Files (${localTracks.length})`, icon: FolderOpen },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={`jx-chip ${subTab === t.id ? 'active' : ''}`}
              onClick={() => {
                setSubTab(t.id);
                setSelectedPlaylistId(null);
              }}
            >
              <Icon size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Playlists View */}
      {subTab === 'playlists' && !activePlaylist && (
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newPlaylistName.trim()) return;
              onCreatePlaylist(newPlaylistName.trim());
              setNewPlaylistName('');
            }}
            style={{ display: 'flex', gap: 10, marginBottom: 20, maxWidth: 460 }}
          >
            <input
              className="jx-search-input"
              style={{ paddingLeft: 18 }}
              placeholder="New playlist name..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
            />
            <button type="submit" className="btn-primary">
              <Plus size={16} /> Create
            </button>
          </form>

          <div className="jx-grid">
            {playlists.map((pl) => (
              <div
                key={pl.id}
                className="liquid-card jx-media-card"
                onClick={() => setSelectedPlaylistId(pl.id)}
              >
                <div className="jx-thumb-box">
                  <img src={pl.songs?.[0]?.thumbnail || '/jx-logo.png'} alt={pl.name} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="truncate" style={{ fontWeight: 700 }}>{pl.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--jx-text-muted)' }}>
                      {pl.songs?.length || 0} songs
                    </div>
                  </div>
                  <button
                    className="jx-icon-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeletePlaylist(pl.id);
                    }}
                    title="Delete playlist"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'playlists' && activePlaylist && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div>
              <button
                className="btn-ghost"
                style={{ marginBottom: 10, padding: '5px 12px', fontSize: '0.8rem' }}
                onClick={() => setSelectedPlaylistId(null)}
              >
                ← All Playlists
              </button>
              <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', fontWeight: 800 }}>
                {activePlaylist.name}
              </h2>
            </div>
            {activePlaylist.songs?.length > 0 && (
              <button
                className="btn-primary"
                onClick={() => player.playTrack(activePlaylist.songs[0], activePlaylist.songs)}
              >
                <Play size={16} fill="#000" /> Play All
              </button>
            )}
          </div>

          <div className="liquid-card" style={{ padding: 8 }}>
            {activePlaylist.songs?.length ? (
              activePlaylist.songs.map((track, idx) => (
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
                  onPlay={(t) => player.playTrack(t, activePlaylist.songs)}
                  onToggleLike={onToggleLike}
                  onAddToQueue={player.addToQueue}
                  onOpenDna={onOpenDna}
                  onRemove={() => onRemoveFromPlaylist(activePlaylist.id, track.videoId || track.id)}
                />
              ))
            ) : (
              <p style={{ padding: 24, color: 'var(--jx-text-muted)', textAlign: 'center' }}>
                This playlist is empty. Click the + button on any song to add it here!
              </p>
            )}
          </div>
        </div>
      )}

      {/* Liked Songs */}
      {subTab === 'liked' && (
        <div>
          {liked.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <button className="btn-primary" onClick={() => player.playTrack(liked[0], liked)}>
                <Play size={16} fill="#000" /> Play Liked Songs
              </button>
            </div>
          )}
          <div className="liquid-card" style={{ padding: 8 }}>
            {liked.length ? (
              liked.map((track, idx) => (
                <TrackRow
                  key={`${track.id}-${idx}`}
                  track={track}
                  index={idx}
                  isCurrent={
                    (player.currentTrack?.videoId || player.currentTrack?.id) ===
                    (track.videoId || track.id)
                  }
                  isPlaying={player.isPlaying}
                  isLiked={true}
                  onPlay={(t) => player.playTrack(t, liked)}
                  onToggleLike={onToggleLike}
                  onAddToQueue={player.addToQueue}
                  onAddToPlaylist={onAddToPlaylist}
                  onOpenDna={onOpenDna}
                />
              ))
            ) : (
              <p style={{ padding: 24, color: 'var(--jx-text-muted)', textAlign: 'center' }}>
                No liked songs yet. Tap the heart icon on any track!
              </p>
            )}
          </div>
        </div>
      )}

      {/* History */}
      {subTab === 'history' && (
        <div className="liquid-card" style={{ padding: 8 }}>
          {history.length ? (
            history.map((track, idx) => (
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
                onPlay={(t) => player.playTrack(t, history)}
                onToggleLike={onToggleLike}
                onAddToQueue={player.addToQueue}
                onAddToPlaylist={onAddToPlaylist}
                onOpenDna={onOpenDna}
              />
            ))
          ) : (
            <p style={{ padding: 24, color: 'var(--jx-text-muted)', textAlign: 'center' }}>
              Your listening history will appear here automatically.
            </p>
          )}
        </div>
      )}

      {/* Local Laptop Files */}
      {subTab === 'local' && (
        <div>
          <div
            className="liquid-card"
            style={{
              padding: 28,
              textAlign: 'center',
              marginBottom: 18,
              borderStyle: 'dashed',
              borderColor: 'color-mix(in srgb, var(--jx-accent) 38%, transparent)',
              cursor: 'pointer',
            }}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.length) onAddLocalFiles(e.dataTransfer.files);
            }}
          >
            <FolderOpen size={34} style={{ color: 'var(--jx-accent)', marginBottom: 8 }} />
            <h3 style={{ fontWeight: 700, marginBottom: 4 }}>Play Local Audio Files from Laptop</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--jx-text-muted)' }}>
              Click to select or drag & drop MP3, FLAC, WAV, M4A, or OGG files (EQ & Visualizer supported!)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files?.length) onAddLocalFiles(e.target.files);
              }}
            />
          </div>

          {localTracks.length > 0 && (
            <div className="liquid-card" style={{ padding: 8 }}>
              {localTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  isCurrent={player.currentTrack?.id === track.id}
                  isPlaying={player.isPlaying}
                  onPlay={(t) => player.playTrack(t, localTracks)}
                  onAddToQueue={player.addToQueue}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

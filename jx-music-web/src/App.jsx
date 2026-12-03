import React, { useEffect, useState, useCallback } from 'react';
import { api } from './utils/api';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { ExploreView } from './components/ExploreView';
import { SearchView } from './components/SearchView';
import { DetailView } from './components/DetailView';
import { LibraryView } from './components/LibraryView';
import { MusicFlowView } from './components/MusicFlowView';
import { SettingsView } from './components/SettingsView';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingOverlay } from './components/NowPlayingOverlay';
import {
  EqualizerModal,
  MusicDnaModal,
  AddToPlaylistModal,
  AboutModal,
} from './components/Modals';

export function App() {
  const [navStack, setNavStack] = useState([{ tab: 'home', detail: null, subTab: 'playlists' }]);
  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [library, setLibrary] = useState({
    liked: [],
    history: [],
    playlists: [],
    settings: {
      playerStyle: 'apple-glass',
      audioQuality: 'high',
      autoRadio: true,
      accentColor: '#CCFF00',
      eqPreset: 'Flat',
      eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      playbackRate: 1.0,
    },
  });
  const [localTracks, setLocalTracks] = useState([]);
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [dnaTrack, setDnaTrack] = useState(null);
  const [playlistModalTrack, setPlaylistModalTrack] = useState(null);
  const [installPromptEvent, setInstallPromptEvent] = useState(null);

  const currentNav = navStack[navStack.length - 1];

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  // Load persistent library from localStorage + backend
  useEffect(() => {
    try {
      const cached = localStorage.getItem('jx_music_library_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          setLibrary((prev) => ({
            ...prev,
            ...parsed,
            settings: { ...prev.settings, ...(parsed.settings || {}) },
          }));
        }
      }
    } catch {}
    api
      .getLibrary()
      .then((lib) => {
        if (!lib) return;
        setLibrary((prev) => {
          const merged =
            (prev.liked?.length || prev.history?.length || prev.playlists?.length > 1) &&
            !lib.liked?.length &&
            !lib.history?.length
              ? prev
              : lib;
          try {
            localStorage.setItem('jx_music_library_v1', JSON.stringify(merged));
          } catch {}
          return merged;
        });
      })
      .catch(() => {});
  }, []);

  // Apply dynamic Neon accent CSS variables
  useEffect(() => {
    const accent = library.settings?.accentColor || '#CCFF00';
    document.documentElement.style.setProperty('--jx-accent', accent);
  }, [library.settings?.accentColor]);

  const persistLibrary = useCallback((updater) => {
    setLibrary((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem('jx_music_library_v1', JSON.stringify(next));
      } catch {}
      api.saveLibrary(next).catch(() => {});
      return next;
    });
  }, []);

  const recordHistory = useCallback(
    (track) => {
      if (!track || track.localUrl) return;
      persistLibrary((prev) => {
        const key = track.videoId || track.id;
        const filtered = (prev.history || []).filter((t) => (t.videoId || t.id) !== key);
        return {
          ...prev,
          history: [track, ...filtered].slice(0, 80),
        };
      });
    },
    [persistLibrary]
  );

  const player = useAudioPlayer({
    settings: library.settings,
    onRecordHistory: recordHistory,
  });

  // Spacebar shortcut for play/pause (outside inputs)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.code === 'Space' &&
        !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)
      ) {
        if (player.currentTrack) {
          e.preventDefault();
          player.togglePlay();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [player]);

  const navigate = (tab, extra = {}) => {
    setNavStack((prev) => [...prev, { tab, detail: null, subTab: 'playlists', ...extra }]);
  };

  const handleOpenDetail = (item) => {
    if (item?.type === 'mood') {
      setSearchQuery(item.title);
      setSubmittedQuery(`${item.title} music`);
      navigate('search');
      return;
    }
    setNavStack((prev) => [...prev, { tab: 'detail', detail: item }]);
  };

  const handleBack = () => {
    setNavStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const toggleLike = (track) => {
    if (!track) return;
    const key = track.videoId || track.id;
    persistLibrary((prev) => {
      const exists = (prev.liked || []).some((t) => (t.videoId || t.id) === key);
      return {
        ...prev,
        liked: exists
          ? prev.liked.filter((t) => (t.videoId || t.id) !== key)
          : [track, ...(prev.liked || [])],
      };
    });
  };

  const createPlaylist = (name, firstTrack = null) => {
    const id = `pl-${Date.now()}`;
    persistLibrary((prev) => ({
      ...prev,
      playlists: [
        ...(prev.playlists || []),
        {
          id,
          name,
          songs: firstTrack ? [firstTrack] : [],
          createdAt: Date.now(),
        },
      ],
    }));
  };

  const deletePlaylist = (id) => {
    persistLibrary((prev) => ({
      ...prev,
      playlists: (prev.playlists || []).filter((p) => p.id !== id),
    }));
  };

  const addTrackToPlaylist = (playlistId, track) => {
    const key = track.videoId || track.id;
    persistLibrary((prev) => ({
      ...prev,
      playlists: (prev.playlists || []).map((pl) => {
        if (pl.id !== playlistId) return pl;
        if ((pl.songs || []).some((s) => (s.videoId || s.id) === key)) return pl;
        return { ...pl, songs: [...(pl.songs || []), track] };
      }),
    }));
  };

  const removeFromPlaylist = (playlistId, trackKey) => {
    persistLibrary((prev) => ({
      ...prev,
      playlists: (prev.playlists || []).map((pl) => {
        if (pl.id !== playlistId) return pl;
        return {
          ...pl,
          songs: (pl.songs || []).filter((s) => (s.videoId || s.id) !== trackKey),
        };
      }),
    }));
  };

  const updateSettings = (patch) => {
    persistLibrary((prev) => ({
      ...prev,
      settings: { ...(prev.settings || {}), ...patch },
    }));
  };

  const handleAddLocalFiles = (fileList) => {
    const added = Array.from(fileList)
      .filter((f) => f.type.startsWith('audio/') || /\.(mp3|flac|wav|m4a|ogg|aac)$/i.test(f.name))
      .map((file, idx) => ({
        id: `local-${Date.now()}-${idx}-${file.name}`,
        title: file.name.replace(/\.[^.]+$/, ''),
        artist: 'Local Laptop Audio',
        thumbnail: '/jx-logo.png',
        localUrl: URL.createObjectURL(file),
        type: 'song',
      }));
    if (added.length) {
      setLocalTracks((prev) => [...added, ...prev]);
    }
  };

  const isCurrentLiked = player.currentTrack
    ? (library.liked || []).some(
        (t) => (t.videoId || t.id) === (player.currentTrack.videoId || player.currentTrack.id)
      )
    : false;

  return (
    <div className="jx-app-shell">
      <Sidebar
        activeTab={currentNav.tab === 'library' && currentNav.subTab === 'liked' ? 'liked' : currentNav.tab}
        onNavigate={(tab) => {
          if (tab === 'liked') navigate('library', { subTab: 'liked' });
          else navigate(tab);
        }}
        playlists={library.playlists}
        likedCount={library.liked?.length || 0}
        onOpenPlaylist={() => navigate('library', { subTab: 'playlists' })}
        onOpenEq={() => setEqOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
      />

      <main className="jx-main">
        <TopBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onSubmitSearch={(q) => {
            setSubmittedQuery(q);
            navigate('search');
          }}
          canGoBack={navStack.length > 1}
          onBack={handleBack}
          onOpenEq={() => setEqOpen(true)}
          onOpenHistory={() => navigate('library', { subTab: 'history' })}
          onOpenFlow={() => navigate('flow')}
          sleepRemainingSec={player.sleepRemainingSec}
          canInstallApp={Boolean(installPromptEvent)}
          onInstallApp={async () => {
            if (!installPromptEvent) return;
            installPromptEvent.prompt();
            await installPromptEvent.userChoice.catch(() => {});
            setInstallPromptEvent(null);
          }}
        />

        <div className="jx-content">
          {currentNav.tab === 'home' && (
            <HomeView
              player={player}
              library={library}
              onOpenDetail={handleOpenDetail}
              onOpenFlow={() => navigate('flow')}
              onToggleLike={toggleLike}
              onAddToPlaylist={(t) => setPlaylistModalTrack(t)}
              onOpenDna={(t) => setDnaTrack(t)}
            />
          )}

          {currentNav.tab === 'explore' && (
            <ExploreView
              player={player}
              library={library}
              onOpenDetail={handleOpenDetail}
              onToggleLike={toggleLike}
              onAddToPlaylist={(t) => setPlaylistModalTrack(t)}
              onOpenDna={(t) => setDnaTrack(t)}
            />
          )}

          {currentNav.tab === 'search' && (
            <SearchView
              query={submittedQuery}
              onSelectQuery={(q) => {
                setSearchQuery(q);
                setSubmittedQuery(q);
              }}
              player={player}
              library={library}
              onOpenDetail={handleOpenDetail}
              onToggleLike={toggleLike}
              onAddToPlaylist={(t) => setPlaylistModalTrack(t)}
              onOpenDna={(t) => setDnaTrack(t)}
            />
          )}

          {currentNav.tab === 'detail' && (
            <DetailView
              target={currentNav.detail}
              player={player}
              library={library}
              onOpenDetail={handleOpenDetail}
              onToggleLike={toggleLike}
              onAddToPlaylist={(t) => setPlaylistModalTrack(t)}
              onOpenDna={(t) => setDnaTrack(t)}
            />
          )}

          {currentNav.tab === 'library' && (
            <LibraryView
              key={currentNav.subTab || 'playlists'}
              initialSubTab={currentNav.subTab || 'playlists'}
              library={library}
              player={player}
              onToggleLike={toggleLike}
              onCreatePlaylist={(name) => createPlaylist(name)}
              onDeletePlaylist={deletePlaylist}
              onRemoveFromPlaylist={removeFromPlaylist}
              onAddToPlaylist={(t) => setPlaylistModalTrack(t)}
              onOpenDna={(t) => setDnaTrack(t)}
              onImportLibrary={(imported) => persistLibrary(imported)}
              localTracks={localTracks}
              onAddLocalFiles={handleAddLocalFiles}
            />
          )}

          {currentNav.tab === 'flow' && (
            <MusicFlowView
              player={player}
              library={library}
              onToggleLike={toggleLike}
              onAddToPlaylist={(t) => setPlaylistModalTrack(t)}
            />
          )}

          {currentNav.tab === 'settings' && (
            <SettingsView settings={library.settings || {}} onUpdateSettings={updateSettings} />
          )}
        </div>
      </main>

      <MiniPlayer
        player={player}
        isLiked={isCurrentLiked}
        onToggleLike={toggleLike}
        onExpand={() => setPlayerExpanded(true)}
      />

      {playerExpanded && (
        <NowPlayingOverlay
          player={player}
          settings={library.settings || {}}
          isLiked={isCurrentLiked}
          onToggleLike={toggleLike}
          onClose={() => setPlayerExpanded(false)}
          onOpenEq={() => setEqOpen(true)}
        />
      )}

      {eqOpen && (
        <EqualizerModal
          settings={library.settings || {}}
          onUpdateSettings={updateSettings}
          player={player}
          onClose={() => setEqOpen(false)}
        />
      )}

      {dnaTrack && <MusicDnaModal track={dnaTrack} onClose={() => setDnaTrack(null)} />}

      {playlistModalTrack && (
        <AddToPlaylistModal
          track={playlistModalTrack}
          playlists={library.playlists || []}
          onSelect={addTrackToPlaylist}
          onCreateAndAdd={(name, tr) => createPlaylist(name, tr)}
          onClose={() => setPlaylistModalTrack(null)}
        />
      )}

      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}
    </div>
  );
}

export default App;

import express from 'express';
import cors from 'cors';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { Innertube, UniversalCache } from 'youtubei.js';
import { resolveAudioStream, clearStreamCache } from './innertubeStream.js';
import { normalizeItem, normalizeShelf, extractBestThumb, extractText } from './ytmNormalizer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
let DATA_DIR =
  process.env.JX_DATA_DIR ||
  (process.env.VERCEL ? '/tmp/jx-music-data' : path.join(ROOT_DIR, 'data'));
let LIBRARY_FILE = path.join(DATA_DIR, 'library.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const app = express();
const DEFAULT_PORT = Number(process.env.PORT || 4310);

app.use(cors());
app.use(express.json({ limit: '10mb' }));

let yt = null;
let ytInitPromise = null;

async function getYT() {
  if (yt) return yt;
  if (!ytInitPromise) {
    ytInitPromise = Innertube.create({
      cache: new UniversalCache(false),
      generate_session_locally: true,
    }).then((instance) => {
      yt = instance;
      return yt;
    });
  }
  return ytInitPromise;
}

// Persistent Library JSON store
const DEFAULT_LIBRARY = {
  liked: [],
  history: [],
  playlists: [
    {
      id: 'jx-favorites',
      name: 'JX Neon Favorites',
      description: 'Your handpicked neon tracks',
      songs: [],
      createdAt: Date.now(),
    },
  ],
  settings: {
    playerStyle: 'apple-glass', // 'apple-glass' | 'neon-material'
    audioQuality: 'high', // 'high' | 'medium' | 'low'
    autoRadio: true,
    accentColor: '#CCFF00',
    eqPreset: 'Flat',
    eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    playbackRate: 1.0,
    crossfade: false,
  },
};

async function readLibrary() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(LIBRARY_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_LIBRARY,
      ...parsed,
      settings: { ...DEFAULT_LIBRARY.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_LIBRARY);
  }
}

async function writeLibrary(data) {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(LIBRARY_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    // Serverless environments may have read-only root; client localStorage still persists
    console.warn('Library file write skipped:', err.message);
  }
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'JX Music Web', version: '1.0.0' });
});

// Home Feed (with optional mood filter)
app.get('/api/home', async (req, res) => {
  try {
    const instance = await getYT();
    const mood = (req.query.mood || '').trim();

    if (mood) {
      // Query mood-specific music results so mood chips feel live & responsive
      const [songsRes, playlistsRes] = await Promise.all([
        instance.music.search(`${mood} songs`, { type: 'song' }),
        instance.music.search(`${mood} playlist`, { type: 'playlist' }),
      ]);
      const sections = [];
      for (const shelf of songsRes?.contents || []) {
        const norm = normalizeShelf(shelf);
        if (norm) {
          norm.title = `${mood} — Top Tracks`;
          sections.push(norm);
        }
      }
      for (const shelf of playlistsRes?.contents || []) {
        const norm = normalizeShelf(shelf);
        if (norm) {
          norm.title = `${mood} — Mixes & Playlists`;
          sections.push(norm);
        }
      }
      return res.json({ mood, chips: [], sections });
    }

    const home = await instance.music.getHomeFeed();
    const chips = (home?.header?.chips || []).map((c) => ({
      text: extractText(c.text || c.title),
      isSelected: Boolean(c.is_selected),
    })).filter((c) => c.text);

    const sections = (home?.sections || []).map(normalizeShelf).filter(Boolean);

    if (sections.length < 4 && home?.has_continuation) {
      try {
        const cont = await home.getContinuation();
        for (const s of cont?.sections || []) {
          const norm = normalizeShelf(s);
          if (norm) sections.push(norm);
        }
      } catch {
        // ignore continuation errors
      }
    }

    if (sections.length < 4) {
      try {
        const explore = await instance.music.getExplore();
        for (const s of explore?.sections || []) {
          const norm = normalizeShelf(s);
          if (norm && norm.title !== 'Moods & genres') {
            sections.push(norm);
          }
        }
      } catch {
        // ignore
      }
    }

    res.json({ mood: '', chips, sections });
  } catch (err) {
    console.error('Home feed error:', err);
    res.status(500).json({ error: err.message || 'Failed to load home feed' });
  }
});

// Explore / Charts / New Releases
app.get('/api/explore', async (req, res) => {
  try {
    const instance = await getYT();
    const explore = await instance.music.getExplore();
    const sections = (explore?.sections || []).map(normalizeShelf).filter(Boolean);

    // Also pull Trending / Top Songs via search if explore has few playable tracks
    if (sections.length < 2) {
      const top = await instance.music.search('Global Top 100 songs', { type: 'song' });
      for (const shelf of top?.contents || []) {
        const norm = normalizeShelf(shelf);
        if (norm) sections.push(norm);
      }
    }

    res.json({ sections });
  } catch (err) {
    console.error('Explore error:', err);
    res.status(500).json({ error: err.message || 'Failed to load explore' });
  }
});

// Search
app.get('/api/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const filter = (req.query.filter || 'all').toLowerCase();
    if (!q) return res.json({ sections: [], topResult: null });

    const instance = await getYT();
    const typeMap = {
      all: undefined,
      songs: 'song',
      videos: 'video',
      albums: 'album',
      artists: 'artist',
      playlists: 'playlist',
    };

    const searchRes = await instance.music.search(q, typeMap[filter] ? { type: typeMap[filter] } : undefined);
    const sections = [];
    let topResult = null;

    if (searchRes?.results) {
      for (const shelf of searchRes.results) {
        if (shelf.type === 'MusicCardShelf' && shelf.title) {
          topResult = normalizeItem({
            title: shelf.title,
            subtitle: shelf.subtitle,
            thumbnails: shelf.thumbnail?.contents || shelf.thumbnail,
            video_id: shelf.on_tap?.payload?.videoId,
            browse_id: shelf.on_tap?.payload?.browseId,
          });
        } else {
          const norm = normalizeShelf(shelf);
          if (norm) sections.push(norm);
        }
      }
    }

    if (!sections.length && Array.isArray(searchRes?.contents)) {
      for (const shelf of searchRes.contents) {
        const norm = normalizeShelf(shelf);
        if (norm) sections.push(norm);
      }
    }

    // Direct items fallback
    if (!sections.length && Array.isArray(searchRes?.songs?.contents)) {
      const items = searchRes.songs.contents.map(normalizeItem).filter(Boolean);
      if (items.length) sections.push({ title: 'Songs', type: 'shelf', items });
    }

    res.json({ topResult, sections });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: err.message || 'Search failed' });
  }
});

// Search Suggestions
app.get('/api/suggestions', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ suggestions: [] });
    const instance = await getYT();
    const raw = await instance.music.getSearchSuggestions(q);
    const suggestions = [];
    for (const section of raw || []) {
      for (const item of section?.contents || []) {
        const text = extractText(item?.suggestion || item?.title || item);
        if (text) suggestions.push(text);
      }
    }
    res.json({ suggestions: [...new Set(suggestions)].slice(0, 8) });
  } catch {
    res.json({ suggestions: [] });
  }
});

// Album Details
app.get('/api/album/:browseId', async (req, res) => {
  try {
    const instance = await getYT();
    const album = await instance.music.getAlbum(req.params.browseId);
    const header = album?.header || {};
    const tracks = (album?.contents || []).map((t, idx) => {
      const norm = normalizeItem(t);
      if (!norm) return null;
      if (!norm.thumbnail) norm.thumbnail = extractBestThumb(header);
      if (!norm.artist && header.author) norm.artist = extractText(header.author);
      norm.trackNumber = idx + 1;
      norm.album = { name: extractText(header.title), id: req.params.browseId };
      return norm;
    }).filter(Boolean);

    res.json({
      id: req.params.browseId,
      title: extractText(header.title),
      subtitle: extractText(header.subtitle),
      description: extractText(header.description),
      thumbnail: extractBestThumb(header, 720),
      tracks,
    });
  } catch (err) {
    console.error('Album error:', err);
    res.status(500).json({ error: err.message || 'Failed to load album' });
  }
});

// Artist Details
app.get('/api/artist/:browseId', async (req, res) => {
  try {
    const instance = await getYT();
    const artist = await instance.music.getArtist(req.params.browseId);
    const header = artist?.header || {};
    const sections = (artist?.sections || []).map(normalizeShelf).filter(Boolean);

    res.json({
      id: req.params.browseId,
      name: extractText(header.title),
      description: extractText(header.description),
      subscribers: extractText(header.subscribers) || extractText(header.subscription_button?.text),
      thumbnail: extractBestThumb(header, 720),
      sections,
    });
  } catch (err) {
    console.error('Artist error:', err);
    res.status(500).json({ error: err.message || 'Failed to load artist' });
  }
});

// Playlist Details
app.get('/api/playlist/:id', async (req, res) => {
  try {
    const instance = await getYT();
    const pid = req.params.id.startsWith('VL') ? req.params.id.slice(2) : req.params.id;
    const playlist = await instance.music.getPlaylist(pid);
    const header = playlist?.header || {};
    const tracks = (playlist?.items || playlist?.contents || [])
      .map(normalizeItem)
      .filter((t) => t && t.videoId);

    res.json({
      id: pid,
      title: extractText(header.title),
      subtitle: extractText(header.subtitle),
      description: extractText(header.description),
      thumbnail: extractBestThumb(header, 720) || tracks[0]?.thumbnail || '',
      tracks,
    });
  } catch (err) {
    console.error('Playlist error:', err);
    res.status(500).json({ error: err.message || 'Failed to load playlist' });
  }
});

// Up Next / Radio Queue (JX Brain)
app.get('/api/upnext/:videoId', async (req, res) => {
  try {
    const instance = await getYT();
    const upNext = await instance.music.getUpNext(req.params.videoId);
    const tracks = (upNext?.contents || [])
      .map(normalizeItem)
      .filter((t) => t && t.videoId && t.videoId !== req.params.videoId);
    res.json({ tracks });
  } catch (err) {
    console.error('UpNext error:', err);
    res.json({ tracks: [] });
  }
});

// Audio Stream Proxy (with HTTP Range support for instant seeking + zero CORS issues)
app.get('/api/stream', async (req, res) => {
  const videoId = req.query.videoId;
  const quality = req.query.quality || 'high';
  if (!videoId) return res.status(400).json({ error: 'Missing videoId' });

  try {
    const instance = await getYT();
    let streamInfo = await resolveAudioStream(videoId, quality, instance);

    const fetchHeaders = { ...streamInfo.mediaHeaders };
    if (req.headers.range) {
      fetchHeaders['Range'] = req.headers.range;
    }

    let upstream = await fetch(streamInfo.url, { headers: fetchHeaders });

    // Retry once with cleared cache if URL expired or returned 403
    if (upstream.status === 403 || upstream.status === 410) {
      clearStreamCache(videoId);
      streamInfo = await resolveAudioStream(videoId, quality, instance);
      const retryHeaders = { ...streamInfo.mediaHeaders };
      if (req.headers.range) retryHeaders['Range'] = req.headers.range;
      upstream = await fetch(streamInfo.url, { headers: retryHeaders });
    }

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send('Upstream audio stream unavailable');
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || streamInfo.mimeType || 'audio/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-JX-Client', streamInfo.clientUsed);

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);

    await pipeUpstreamBody(upstream, req, res);
  } catch (err) {
    console.error('Stream proxy error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || 'Stream failed' });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

async function pipeUpstreamBody(upstream, req, res) {
  if (!upstream.body) {
    if (!res.writableEnded) res.end();
    return;
  }
  const reader = upstream.body.getReader();
  const abortReader = () => {
    reader.cancel().catch(() => { });
  };
  req.on('close', abortReader);

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (res.writableEnded || res.destroyed) break;
      const canWrite = res.write(Buffer.from(value));
      if (!canWrite) {
        await new Promise((resolve) => res.once('drain', resolve));
      }
    }
    if (!res.writableEnded) res.end();
  } finally {
    req.off('close', abortReader);
  }
}

// Resolve ffmpeg binary (prefers bundled ffmpeg-static, falls back to system PATH)
let cachedFfmpegPath;
async function getFfmpegPath() {
  if (cachedFfmpegPath !== undefined) return cachedFfmpegPath;
  try {
    const mod = await import('ffmpeg-static');
    if (mod?.default) {
      await fs.access(mod.default);
      cachedFfmpegPath = mod.default;
      return cachedFfmpegPath;
    }
  } catch {
    // optional dependency absent on serverless
  }
  cachedFfmpegPath = process.env.FFMPEG_PATH || null;
  return cachedFfmpegPath;
}

function transcodeUpstreamAudio(upstream, req, res, ffmpegPath, format) {
  return new Promise((resolve, reject) => {
    const args =
      format === 'mp3'
        ? ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-vn', '-c:a', 'libmp3lame', '-b:a', '320k', '-id3v2_version', '3', '-f', 'mp3', 'pipe:1']
        : ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-vn', '-c:a', 'aac', '-b:a', '256k', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1'];

    const ff = spawn(ffmpegPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let stderr = '';
    let aborted = false;
    ff.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    const cleanup = () => {
      aborted = true;
      if (!ff.killed) ff.kill('SIGKILL');
    };
    req.on('close', cleanup);

    ff.on('error', (err) => {
      req.off('close', cleanup);
      if (!aborted) reject(err);
      else resolve();
    });

    ff.on('close', (code) => {
      req.off('close', cleanup);
      if (aborted) {
        if (!res.writableEnded) res.end();
        resolve();
        return;
      }
      if (code !== 0 && !res.writableEnded) {
        reject(new Error(stderr.trim() || `ffmpeg exited with code ${code}`));
      } else {
        if (!res.writableEnded) res.end();
        resolve();
      }
    });

    ff.stdout.pipe(res, { end: false });

    if (upstream.body) {
      const nodeIn = Readable.fromWeb(upstream.body);
      nodeIn.on('error', () => cleanup());
      ff.stdin.on('error', () => {});
      nodeIn.pipe(ff.stdin);
    } else {
      ff.stdin.end();
    }
  });
}

// Download Track to Laptop (supports ?format=mp3 or ?format=m4a)
app.get('/api/download', async (req, res) => {
  const videoId = req.query.videoId;
  const format = String(req.query.format || 'm4a').toLowerCase() === 'mp3' ? 'mp3' : 'm4a';
  const title = (req.query.title || 'track').replace(/[<>:"/\\|?*]+/g, '').trim() || 'track';
  if (!videoId) return res.status(400).json({ error: 'Missing videoId' });

  try {
    const instance = await getYT();
    const streamInfo = await resolveAudioStream(videoId, 'high', instance, {
      preferredContainer: format === 'm4a' ? 'm4a' : 'any',
    });
    const upstream = await fetch(streamInfo.url, { headers: streamInfo.mediaHeaders });
    if (!upstream.ok) return res.status(502).send('Failed to download track');

    const isAlreadyM4a = streamInfo.mimeType.includes('audio/mp4');
    if (format === 'm4a' && isAlreadyM4a) {
      res.setHeader('Content-Type', 'audio/mp4');
      res.setHeader('Content-Disposition', `attachment; filename="${title}.m4a"`);
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      await pipeUpstreamBody(upstream, req, res);
      return;
    }

    const ffmpegPath = await getFfmpegPath();
    if (!ffmpegPath) {
      if (format === 'm4a') {
        const ext = streamInfo.mimeType.includes('webm') ? 'webm' : 'm4a';
        res.setHeader('Content-Type', streamInfo.mimeType || 'audio/mp4');
        res.setHeader('Content-Disposition', `attachment; filename="${title}.${ext}"`);
        await pipeUpstreamBody(upstream, req, res);
        return;
      }
      return res.status(501).json({
        error: 'MP3 conversion requires local server or desktop app with ffmpeg installed.',
      });
    }

    res.setHeader('Content-Type', format === 'mp3' ? 'audio/mpeg' : 'audio/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${title}.${format}"`);
    await transcodeUpstreamAudio(upstream, req, res, ffmpegPath, format);
  } catch (err) {
    console.error('Download error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

// Lyrics Helper (LRCLIB + YouTube Music fallback)
function cleanMetadataQuery(str = '') {
  return str
    .replace(/\(official[^)]*\)/gi, '')
    .replace(/\[official[^]*?\]/gi, '')
    .replace(/\(lyrics[^)]*\)/gi, '')
    .replace(/\(audio[^)]*\)/gi, '')
    .replace(/\(feat\.?[^)]*\)/gi, '')
    .replace(/feat\.?\s+.*$/i, '')
    .replace(/ft\.?\s+.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseLrc(lrcText) {
  if (!lrcText) return [];
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;
  for (const rawLine of lrcText.split('\n')) {
    const match = rawLine.match(regex);
    if (match) {
      const min = Number(match[1]);
      const sec = Number(match[2]);
      const msRaw = match[3] ? match[3].padEnd(3, '0').slice(0, 3) : '0';
      const timeMs = min * 60000 + sec * 1000 + Number(msRaw);
      const text = match[4].trim();
      lines.push({ timeMs, text: text || '♪' });
    }
  }
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

app.get('/api/lyrics', async (req, res) => {
  const title = cleanMetadataQuery(req.query.title || '');
  const artist = cleanMetadataQuery((req.query.artist || '').split(',')[0]);
  const duration = Number(req.query.duration || 0);
  const videoId = req.query.videoId || '';

  try {
    const strategies = [
      new URLSearchParams({ track_name: title, artist_name: artist }),
      new URLSearchParams({ track_name: title }),
      new URLSearchParams({ q: `${artist} ${title}`.trim() }),
    ];

    for (const params of strategies) {
      if (!params.get('track_name') && !params.get('q')) continue;
      const lrclibRes = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
        headers: { 'User-Agent': 'JX-Music-Web/1.0' },
      });
      if (!lrclibRes.ok) continue;
      const candidates = await lrclibRes.json();
      if (!Array.isArray(candidates) || !candidates.length) continue;

      const withLyrics = candidates.filter((c) => c.syncedLyrics || c.plainLyrics);
      if (!withLyrics.length) continue;

      withLyrics.sort((a, b) => {
        const aSynced = a.syncedLyrics ? 1 : 0;
        const bSynced = b.syncedLyrics ? 1 : 0;
        if (aSynced !== bSynced) return bSynced - aSynced;
        if (duration > 0) {
          return Math.abs((a.duration || 0) - duration) - Math.abs((b.duration || 0) - duration);
        }
        return 0;
      });

      const best = withLyrics[0];
      return res.json({
        source: 'LRCLIB',
        synced: Boolean(best.syncedLyrics),
        lines: best.syncedLyrics ? parseLrc(best.syncedLyrics) : [],
        plain: best.plainLyrics || '',
      });
    }

    // Fallback to YouTube Music lyrics
    if (videoId) {
      const instance = await getYT();
      const ytLyrics = await instance.music.getLyrics(videoId);
      const plain = extractText(ytLyrics?.description);
      if (plain) {
        return res.json({
          source: 'YouTube Music',
          synced: false,
          lines: [],
          plain,
        });
      }
    }

    res.json({ source: null, synced: false, lines: [], plain: '' });
  } catch (err) {
    console.error('Lyrics error:', err);
    res.json({ source: null, synced: false, lines: [], plain: '' });
  }
});

// Music DNA (Artist & Song backstory via InnerTube + Wikipedia)
app.get('/api/dna', async (req, res) => {
  const title = cleanMetadataQuery(req.query.title || '');
  const artist = cleanMetadataQuery((req.query.artist || '').split(',')[0]);
  const videoId = req.query.videoId || '';
  const artistId = req.query.artistId || '';

  const dna = {
    title: req.query.title || title,
    artist: req.query.artist || artist,
    artistAvatar: null,
    artistListeners: null,
    artistBio: null,
    songStory: null,
    songStoryTitle: null,
    description: null,
  };

  try {
    const instance = await getYT();

    const tasks = [];
    if (artistId) {
      tasks.push(
        instance.music.getArtist(artistId).then((a) => {
          dna.artistAvatar = extractBestThumb(a?.header, 400) || null;
          dna.artistListeners = extractText(a?.header?.subscribers) || null;
          dna.artistBio = extractText(a?.header?.description) || null;
        }).catch(() => { })
      );
    }

    if (videoId) {
      tasks.push(
        instance.getBasicInfo(videoId).then((info) => {
          dna.description = info?.basic_info?.short_description || null;
        }).catch(() => { })
      );
    }

    // Wikipedia summary lookup for song or artist
    const wikiQuery = `${title} ${artist} song`.trim();
    tasks.push(
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(wikiQuery)}&format=json&origin=*`
      )
        .then((r) => r.json())
        .then(async (searchJson) => {
          const first = searchJson?.query?.search?.[0];
          if (!first?.title) return;
          const sumRes = await fetch(
            `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(first.title)}`
          );
          if (!sumRes.ok) return;
          const sum = await sumRes.json();
          if (sum?.extract) {
            dna.songStoryTitle = sum.title;
            dna.songStory = sum.extract;
          }
        })
        .catch(() => { })
    );

    await Promise.all(tasks);
    res.json(dna);
  } catch (err) {
    console.error('DNA error:', err);
    res.json(dna);
  }
});

// Persistent Library API
app.get('/api/library', async (req, res) => {
  const lib = await readLibrary();
  res.json(lib);
});

app.post('/api/library', async (req, res) => {
  try {
    const current = await readLibrary();
    const updated = {
      ...current,
      ...req.body,
      settings: {
        ...current.settings,
        ...(req.body?.settings || {}),
      },
    };
    await writeLibrary(updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve production Vite build when dist/ exists
app.use(express.static(DIST_DIR));
app.get('*', async (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  try {
    await fs.access(path.join(DIST_DIR, 'index.html'));
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  } catch {
    res.status(404).send('Run Vite dev server or build frontend first.');
  }
});

export function startServer({ port = DEFAULT_PORT, host, dataDir } = {}) {
  if (dataDir) {
    DATA_DIR = dataDir;
    LIBRARY_FILE = path.join(DATA_DIR, 'library.json');
  }
  const listenHost =
    host ||
    process.env.HOST ||
    (process.env.PORT || process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
  return new Promise((resolve, reject) => {
    const server = app.listen(port, listenHost, () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      console.log(`JX Music server listening on http://${listenHost}:${actualPort}`);
      resolve({ server, port: actualPort });
    });
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && port !== 0) {
        const fallback = app.listen(0, listenHost, () => {
          const addr = fallback.address();
          const actualPort = typeof addr === 'object' && addr ? addr.port : 0;
          console.log(`JX Music server listening on http://${listenHost}:${actualPort}`);
          resolve({ server: fallback, port: actualPort });
        });
        fallback.on('error', reject);
      } else {
        reject(err);
      }
    });
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun && !process.env.VERCEL) {
  startServer();
}

export default app;

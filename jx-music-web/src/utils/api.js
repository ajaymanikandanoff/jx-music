const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json.error) msg = json.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  getHome: (mood = '') => request(`/home${mood ? `?mood=${encodeURIComponent(mood)}` : ''}`),
  getExplore: () => request('/explore'),
  search: (q, filter = 'all') =>
    request(`/search?q=${encodeURIComponent(q)}&filter=${encodeURIComponent(filter)}`),
  getSuggestions: (q) => request(`/suggestions?q=${encodeURIComponent(q)}`),
  getAlbum: (id) => request(`/album/${encodeURIComponent(id)}`),
  getArtist: (id) => request(`/artist/${encodeURIComponent(id)}`),
  getPlaylist: (id) => request(`/playlist/${encodeURIComponent(id)}`),
  getUpNext: (videoId) => request(`/upnext/${encodeURIComponent(videoId)}`),
  getLyrics: ({ title, artist, album, duration, videoId }) => {
    const params = new URLSearchParams({
      title: title || '',
      artist: artist || '',
      album: album || '',
      duration: String(duration || 0),
      videoId: videoId || '',
    });
    return request(`/lyrics?${params.toString()}`);
  },
  getDna: ({ title, artist, videoId, artistId }) => {
    const params = new URLSearchParams({
      title: title || '',
      artist: artist || '',
      videoId: videoId || '',
      artistId: artistId || '',
    });
    return request(`/dna?${params.toString()}`);
  },
  getLibrary: () => request('/library'),
  saveLibrary: (payload) =>
    request('/library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  streamUrl: (videoId, quality = 'high') =>
    `${API_BASE}/stream?videoId=${encodeURIComponent(videoId)}&quality=${encodeURIComponent(quality)}`,
  downloadUrl: (videoId, title = 'track', format = 'm4a') =>
    `${API_BASE}/download?videoId=${encodeURIComponent(videoId)}&title=${encodeURIComponent(title)}&format=${encodeURIComponent(format)}`,
};

export function formatTime(sec) {
  if (!sec || Number.isNaN(sec) || !Number.isFinite(sec)) return '0:00';
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

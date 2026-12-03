// Normalizes YouTubei.js Music responses into uniform JSON structures for JX Music Web

export function upgradeThumb(url, size = 544) {
  if (!url) return '';
  if (url.startsWith('//')) url = 'https:' + url;
  // Upgrade lh3.googleusercontent.com / ytimg thumbnails to crisp size
  if (url.includes('googleusercontent.com')) {
    return url.replace(/=w\d+-h\d+[^&?]*/, `=w${size}-h${size}-l90-rj`);
  }
  return url;
}

export function extractBestThumb(item, size = 544) {
  const thumbs =
    item?.thumbnails ||
    item?.thumbnail?.contents ||
    item?.thumbnail ||
    [];
  if (Array.isArray(thumbs) && thumbs.length > 0) {
    const sorted = [...thumbs].sort((a, b) => (b.width || 0) - (a.width || 0));
    return upgradeThumb(sorted[0]?.url || '', size);
  }
  if (typeof thumbs === 'string') return upgradeThumb(thumbs, size);
  return '';
}

export function extractText(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val.toString === 'function' && val.toString() !== '[object Object]') {
    return val.toString();
  }
  if (typeof val.text === 'string') return val.text;
  if (Array.isArray(val.runs)) return val.runs.map((r) => r.text).join('');
  return '';
}

export function parseDurationText(text) {
  if (!text || typeof text !== 'string') return 0;
  const parts = text.trim().split(':').map(Number);
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

export function normalizeItem(item) {
  if (!item) return null;

  const itemType = (item.item_type || item.type || '').toLowerCase();
  const videoId =
    item.id && (itemType === 'song' || itemType === 'video' || itemType === 'endpoint' || !item.browse_id)
      ? item.video_id || item.id
      : item.video_id || null;

  const browseId =
    item.browse_id ||
    item.endpoint?.payload?.browseId ||
    (itemType === 'album' || itemType === 'artist' || itemType === 'playlist' ? item.id : null);

  const playlistId =
    item.playlist_id ||
    item.endpoint?.payload?.playlistId ||
    (browseId && browseId.startsWith('VL') ? browseId.slice(2) : null);

  const title = extractText(item.title) || extractText(item.name) || 'Unknown';
  const artists = Array.isArray(item.artists)
    ? item.artists.map((a) => ({
        name: extractText(a.name || a),
        id: a.channel_id || a.browse_id || a.endpoint?.payload?.browseId || null,
      }))
    : item.author
      ? [
          {
            name: extractText(item.author.name || item.author),
            id: item.author.channel_id || item.author.browse_id || null,
          },
        ]
      : [];

  const artistText =
    artists.map((a) => a.name).filter(Boolean).join(', ') ||
    extractText(item.subtitle) ||
    extractText(item.flex_columns?.[1]?.title) ||
    '';

  const durationText =
    item.duration?.text ||
    (typeof item.duration === 'string' ? item.duration : '') ||
    '';
  const durationSeconds =
    item.duration?.seconds ||
    (typeof item.duration === 'number' ? item.duration : 0) ||
    parseDurationText(durationText);

  const album = item.album
    ? {
        name: extractText(item.album.name || item.album),
        id: item.album.id || item.album.browse_id || null,
      }
    : null;

  const thumbnail = extractBestThumb(item);

  let normalizedType = 'song';
  if (browseId === 'FEmusic_moods_and_genres_category') normalizedType = 'mood';
  else if (itemType === 'video') normalizedType = 'video';
  else if (itemType === 'album' || (browseId && browseId.startsWith('MPREb_'))) normalizedType = 'album';
  else if (itemType === 'artist' || (browseId && browseId.startsWith('UC'))) normalizedType = 'artist';
  else if (
    itemType === 'playlist' ||
    (browseId && (browseId.startsWith('VL') || browseId.startsWith('RD')))
  ) {
    normalizedType = 'playlist';
  } else if (!videoId && browseId) {
    normalizedType = 'playlist';
  }

  return {
    id: videoId || browseId || playlistId || title,
    videoId: normalizedType === 'song' || normalizedType === 'video' ? videoId : null,
    browseId: browseId || null,
    playlistId: playlistId || null,
    type: normalizedType,
    title,
    artist: artistText,
    artists,
    album,
    duration: durationSeconds,
    durationText:
      durationText ||
      (durationSeconds > 0
        ? `${Math.floor(durationSeconds / 60)}:${String(durationSeconds % 60).padStart(2, '0')}`
        : ''),
    thumbnail,
    isExplicit: Boolean(item.is_explicit),
    views: extractText(item.views) || extractText(item.subscribers) || '',
    year: item.year ? String(item.year) : '',
  };
}

export function normalizeShelf(shelf) {
  if (!shelf) return null;
  const title =
    extractText(shelf.header?.title) ||
    extractText(shelf.title) ||
    '';
  const rawItems = shelf.contents || shelf.items || [];
  const items = rawItems
    .map(normalizeItem)
    .filter((i) => i && (i.videoId || i.browseId || i.playlistId));

  if (!items.length) return null;
  return {
    title: title || 'Recommended',
    type: shelf.type || 'shelf',
    items,
  };
}

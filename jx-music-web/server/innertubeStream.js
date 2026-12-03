// Direct InnerTube stream resolution modeled on JX Music's YTPlayerUtils & YouTubeClient
// Prioritizes clients that return direct playable audio URLs without SABR/cipher locks.

const VISITOR_CACHE = {
  value: null,
  fetchedAt: 0,
};

const STREAM_CACHE = new Map();
const STREAM_TTL_MS = 25 * 60 * 1000; // 25 minutes

const CLIENTS = [
  {
    name: 'VISIONOS',
    clientName: 'VISIONOS',
    clientVersion: '0.1',
    clientId: '101',
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    osName: 'visionOS',
    osVersion: '1.3.21O771',
    deviceMake: 'Apple',
    deviceModel: 'RealityDevice14,1',
    sendOrigin: false,
  },
  {
    name: 'ANDROID_VR_1_65_10',
    clientName: 'ANDROID_VR',
    clientVersion: '1.65.10',
    clientId: '28',
    userAgent:
      'com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    osName: 'Android',
    osVersion: '12L',
    deviceMake: 'Oculus',
    deviceModel: 'Quest 3',
    androidSdkVersion: '32',
    sendOrigin: false,
  },
  {
    name: 'IOS',
    clientName: 'IOS',
    clientVersion: '21.03.1',
    clientId: '5',
    userAgent:
      'com.google.ios.youtube/21.03.1 (iPhone16,2; U; CPU iOS 18_2 like Mac OS X;)',
    osName: 'iOS',
    osVersion: '18.2.22C152',
    deviceMake: 'Apple',
    deviceModel: 'iPhone16,2',
    sendOrigin: false,
  },
  {
    name: 'IPADOS',
    clientName: 'IOS',
    clientVersion: '21.03.3',
    clientId: '5',
    userAgent:
      'com.google.ios.youtube/21.03.3 (iPad7,6; U; CPU iPadOS 17_7_10 like Mac OS X; en-US)',
    osName: 'iPadOS',
    osVersion: '17.7.10.21H450',
    deviceMake: 'Apple',
    deviceModel: 'iPad7,6',
    sendOrigin: false,
  },
  {
    name: 'ANDROID_NO_SDK',
    clientName: 'ANDROID',
    clientVersion: '21.03.38',
    clientId: '3',
    userAgent: 'com.google.android.youtube/21.03.38 (Linux; U; Android 14) gzip',
    osName: 'Android',
    osVersion: '14',
    androidSdkVersion: '34',
    sendOrigin: false,
  },
  {
    name: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
    clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
    clientVersion: '2.0',
    clientId: '85',
    userAgent:
      'Mozilla/5.0 (PlayStation; PlayStation 4/12.02) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.4 Safari/605.1.15',
    sendOrigin: false,
  },
];

export async function getVisitorData() {
  const now = Date.now();
  if (VISITOR_CACHE.value && now - VISITOR_CACHE.fetchedAt < 30 * 60 * 1000) {
    return VISITOR_CACHE.value;
  }

  try {
    const res = await fetch('https://music.youtube.com/youtubei/v1/visitor_id?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0',
        Origin: 'https://music.youtube.com',
        Referer: 'https://music.youtube.com/',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB_REMIX',
            clientVersion: '1.20260213.01.00',
            gl: 'US',
            hl: 'en',
          },
        },
      }),
    });
    if (res.ok) {
      const json = await res.json();
      const vd = json?.responseContext?.visitorData;
      if (vd) {
        VISITOR_CACHE.value = vd;
        VISITOR_CACHE.fetchedAt = now;
        return vd;
      }
    }
  } catch {
    // ignore and fallback
  }

  try {
    const htmlRes = await fetch('https://music.youtube.com/', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
      },
    });
    const text = await htmlRes.text();
    const match = text.match(/"VISITOR_DATA":"([^"]+)"/);
    if (match?.[1]) {
      VISITOR_CACHE.value = match[1];
      VISITOR_CACHE.fetchedAt = now;
      return match[1];
    }
  } catch {
    // ignore
  }

  return VISITOR_CACHE.value;
}

function pickBestAudioFormat(formats = [], quality = 'high', preferredContainer = 'any') {
  const audioFormats = formats.filter(
    (f) => f.url && typeof f.mimeType === 'string' && f.mimeType.startsWith('audio/')
  );
  if (!audioFormats.length) return null;

  const pool =
    preferredContainer === 'm4a'
      ? audioFormats.filter((f) => f.mimeType.includes('audio/mp4'))
      : audioFormats;
  const candidates = pool.length ? pool : audioFormats;

  // Prefer mp4/m4a for widest HTML5 <audio> + Web Audio seeking compatibility, or opus/webm
  const sorted = [...candidates].sort((a, b) => {
    const aMp4 = a.mimeType.includes('audio/mp4') ? 1 : 0;
    const bMp4 = b.mimeType.includes('audio/mp4') ? 1 : 0;
    if (quality === 'low') {
      return (a.bitrate || 0) - (b.bitrate || 0);
    }
    if (quality === 'medium') {
      const target = 128000;
      return Math.abs((a.bitrate || 0) - target) - Math.abs((b.bitrate || 0) - target);
    }
    // high: prefer higher bitrate, tie-break slightly in favor of audio/mp4 or opus
    const diff = (b.bitrate || 0) - (a.bitrate || 0);
    if (Math.abs(diff) > 25000) return diff;
    return bMp4 - aMp4;
  });

  return sorted[0];
}

async function validateStreamUrl(url, headers) {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        ...headers,
        Range: 'bytes=0-1023',
      },
    });
    return res.status === 200 || res.status === 206;
  } catch {
    return false;
  }
}

async function resolveWithClient(videoId, client, visitorData, quality, preferredContainer = 'any') {
  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': client.userAgent,
    'X-YouTube-Client-Name': client.clientId,
    'X-YouTube-Client-Version': client.clientVersion,
    'X-Goog-Api-Format-Version': '1',
  };
  if (visitorData) {
    headers['X-Goog-Visitor-Id'] = visitorData;
  }
  if (client.sendOrigin) {
    headers['Origin'] = 'https://music.youtube.com';
    headers['Referer'] = 'https://music.youtube.com/';
  }

  const body = {
    context: {
      client: {
        clientName: client.clientName,
        clientVersion: client.clientVersion,
        osName: client.osName,
        osVersion: client.osVersion,
        deviceMake: client.deviceMake,
        deviceModel: client.deviceModel,
        ...(client.androidSdkVersion ? { androidSdkVersion: Number(client.androidSdkVersion) } : {}),
        gl: 'US',
        hl: 'en',
        ...(visitorData ? { visitorData } : {}),
      },
    },
    videoId,
    contentCheckOk: true,
    racyCheckOk: true,
  };

  const endpoint =
    client.clientName === 'WEB_REMIX'
      ? 'https://music.youtube.com/youtubei/v1/player?prettyPrint=false'
      : 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) return null;
  const data = await res.json();
  if (data?.playabilityStatus?.status !== 'OK') {
    return null;
  }

  const allFormats = [
    ...(data?.streamingData?.adaptiveFormats || []),
    ...(data?.streamingData?.formats || []),
  ];

  const chosen = pickBestAudioFormat(allFormats, quality, preferredContainer);
  if (!chosen?.url) return null;

  const mediaHeaders = {
    'User-Agent': client.userAgent,
  };
  if (client.sendOrigin) {
    mediaHeaders['Origin'] = 'https://music.youtube.com';
    mediaHeaders['Referer'] = 'https://music.youtube.com/';
  }

  const valid = await validateStreamUrl(chosen.url, mediaHeaders);
  if (!valid) return null;

  return {
    url: chosen.url,
    mimeType: chosen.mimeType.split(';')[0],
    bitrate: chosen.bitrate || 0,
    contentLength: chosen.contentLength ? Number(chosen.contentLength) : null,
    clientUsed: client.name,
    mediaHeaders,
    videoDetails: data?.videoDetails || null,
  };
}

export async function resolveAudioStream(
  videoId,
  quality = 'high',
  ytInstance = null,
  { preferredContainer = 'any' } = {}
) {
  const cacheKey = `${videoId}:${quality}:${preferredContainer}`;
  const cached = STREAM_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < STREAM_TTL_MS) {
    return cached.data;
  }

  const visitorData = await getVisitorData();

  for (const client of CLIENTS) {
    try {
      const result = await resolveWithClient(videoId, client, visitorData, quality, preferredContainer);
      if (result) {
        STREAM_CACHE.set(cacheKey, { data: result, cachedAt: Date.now() });
        return result;
      }
    } catch {
      // Try next client
    }
  }

  // Fallback via youtubei.js decipherer if direct clients failed
  if (ytInstance) {
    try {
      const info = await ytInstance.getBasicInfo(videoId);
      const format = info.chooseFormat({ type: 'audio', quality: 'best' });
      const decipheredUrl = format?.decipher(ytInstance.session.player);
      if (decipheredUrl) {
        const result = {
          url: decipheredUrl,
          mimeType: (format.mime_type || 'audio/mp4').split(';')[0],
          bitrate: format.bitrate || 0,
          contentLength: format.content_length ? Number(format.content_length) : null,
          clientUsed: 'YOUTUBEI_DECIPHER',
          mediaHeaders: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
          },
          videoDetails: null,
        };
        STREAM_CACHE.set(cacheKey, { data: result, cachedAt: Date.now() });
        return result;
      }
    } catch {
      // ignore
    }
  }

  throw new Error('Could not resolve playable audio stream for ' + videoId);
}

export function clearStreamCache(videoId) {
  for (const key of STREAM_CACHE.keys()) {
    if (key.startsWith(`${videoId}:`)) {
      STREAM_CACHE.delete(key);
    }
  }
}

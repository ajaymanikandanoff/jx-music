/**
 * JX Music — Official Release Download Links Configuration
 * ---------------------------------------------------------
 * Paste your Google Drive or TeraBox share URLs below after uploading
 * the APK and EXE files. Leave "" if a mirror isn't uploaded yet.
 */
window.JX_RELEASES = {
  versionTag: 'v1.1.1 / v1.0.0',
  releaseDate: 'December 2026',
  webPlayerUrl: 'https://jx-music-web.vercel.app',
  githubRepoUrl: 'https://github.com/ajaymanikandanoff/jx-music',

  downloads: [
    {
      id: 'android-apk',
      platform: 'Android',
      badge: 'MOBILE APK',
      title: 'JX Music for Android',
      fileName: 'JX-Music.apk',
      version: 'v1.1.1',
      size: '199 MB',
      requirement: 'Android 8.0+ (Universal arm64 / armeabi-v7a)',
      highlights: [
        'Ad-free YouTube Music streaming & offline downloads',
        'Apple Glass & Material You dynamic themes',
        'Word-by-word synced lyrics, Music DNA & Music Flow',
        'Android Auto, Listen Together & 10-Band Equalizer',
      ],
      driveUrl: 'https://drive.usercontent.google.com/download?id=1LwZdtAtlHaQIjpzEMzXfJhkj3agQ0P7S&export=download&confirm=t',
      teraboxUrl: '',
    },
    {
      id: 'windows-setup',
      platform: 'Windows',
      badge: 'RECOMMENDED PC',
      title: 'JX Music Installer',
      fileName: 'JX Music Setup.exe',
      version: 'v1.0.0',
      size: '90.6 MB',
      requirement: 'Windows 10 / 11 (64-bit)',
      highlights: [
        'Full Windows installer with Desktop & Start Menu shortcuts',
        'Standalone desktop player with built-in streaming backend',
        'Web Audio 10-band EQ, visualizer & local audio file playback',
        'LRCLIB synced lyrics, Music DNA & persistent library',
      ],
      driveUrl: 'https://drive.usercontent.google.com/download?id=1cx5osgmWQNj_QthR9hPfFfKyBc6QprNk&export=download&confirm=t',
      teraboxUrl: '',
    },
    {
      id: 'windows-portable',
      platform: 'Windows Portable',
      badge: 'NO INSTALL',
      title: 'JX Music Portable',
      fileName: 'JX Music.exe',
      version: 'v1.0.0',
      size: '90.3 MB',
      requirement: 'Windows 10 / 11 (64-bit) • Run from USB or folder',
      highlights: [
        'Single-file portable executable — zero installation required',
        'Identical Neon Edition features & InnerTube audio engine',
        'Supports MP3, FLAC, WAV, M4A, OGG local laptop files',
        'Export / import JSON library backups anytime',
      ],
      driveUrl: 'https://drive.usercontent.google.com/download?id=1WYsu1w9VcIx6S86aHZgsyBff5iDK_kb8&export=download&confirm=t',
      teraboxUrl: '',
    },
  ],
};

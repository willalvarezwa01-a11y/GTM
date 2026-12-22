import type { CustomSong } from './audio';

const rawRadioTracks = import.meta.glob(
  '/canciones-radio/**/*.{mp3,MP3,wav,WAV,ogg,OGG,m4a,M4A,aac,AAC,flac,FLAC,webm,WEBM}',
  {
    eager: true,
    query: '?url',
    import: 'default',
  }
) as Record<string, string>;

function formatTrackName(filePath: string): string {
  const filename = filePath.split('/').pop() || 'Canción';
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  return withoutExt.replace(/_/g, ' ').trim() || 'Canción';
}

export function getBundledRadioSongs(): CustomSong[] {
  return Object.entries(rawRadioTracks)
    .sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' }))
    .map(([filePath, url]) => ({
      name: formatTrackName(filePath),
      url,
    }));
}

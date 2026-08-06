import { parseIsoDuration } from './youtubeMeta';

const API_BASE = 'https://www.googleapis.com/youtube/v3';

export class YoutubeApiError extends Error {
  readonly code?: number;

  constructor(message: string, code?: number) {
    super(message);
    this.name = 'YoutubeApiError';
    this.code = code;
  }
}

function getApiKey(): string {
  const key = import.meta.env.VITE_YOUTUBE_API_KEY as string | undefined;
  if (!key?.trim()) {
    throw new YoutubeApiError(
      'YouTube API 키가 없어요. .env에 VITE_YOUTUBE_API_KEY를 넣어 주세요.',
    );
  }
  return key.trim();
}

export function hasYoutubeApiKey(): boolean {
  return Boolean((import.meta.env.VITE_YOUTUBE_API_KEY as string | undefined)?.trim());
}

async function youtubeFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${API_BASE}/${path}`);
  url.searchParams.set('key', getApiKey());
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  const data = (await res.json()) as {
    error?: { code?: number; message?: string };
  } & T;

  if (!res.ok || data.error) {
    throw new YoutubeApiError(
      data.error?.message ?? `YouTube API 오류 (${res.status})`,
      data.error?.code ?? res.status,
    );
  }
  return data;
}

export interface ChannelSearchItem {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  customUrl?: string;
  subscriberCount: number;
  viewCount: number;
  videoCount: number;
  country?: string;
}

export interface ChannelDetail {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  customUrl?: string;
  country?: string;
  subscriberCount: number;
  viewCount: number;
  videoCount: number;
  uploadsPlaylistId: string;
  publishedAt?: string;
}

export interface ChannelVideo {
  id: string;
  title: string;
  publishedAt: string;
  viewCount: number;
  durationSeconds: number;
  categoryId?: string;
}

interface SearchListResponse {
  items?: Array<{
    id?: { channelId?: string };
    snippet?: {
      title?: string;
      description?: string;
      thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
    };
  }>;
}

interface ChannelListResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      description?: string;
      customUrl?: string;
      country?: string;
      publishedAt?: string;
      thumbnails?: { medium?: { url?: string }; high?: { url?: string }; default?: { url?: string } };
    };
    statistics?: {
      subscriberCount?: string;
      viewCount?: string;
      videoCount?: string;
      hiddenSubscriberCount?: boolean;
    };
    contentDetails?: {
      relatedPlaylists?: { uploads?: string };
    };
  }>;
}

interface PlaylistItemsResponse {
  items?: Array<{
    contentDetails?: { videoId?: string };
    snippet?: { resourceId?: { videoId?: string } };
  }>;
}

interface VideosListResponse {
  items?: Array<{
    id?: string;
    snippet?: { title?: string; publishedAt?: string; categoryId?: string };
    contentDetails?: { duration?: string };
    statistics?: { viewCount?: string };
  }>;
}

export function parseChannelQuery(raw: string): {
  type: 'handle' | 'channelId' | 'search';
  value: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { type: 'search', value: '' };

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProtocol);
    if (url.hostname.includes('youtube.com') || url.hostname === 'youtu.be') {
      const handleMatch = url.pathname.match(/\/@([^/]+)/);
      if (handleMatch) return { type: 'handle', value: handleMatch[1] };

      const channelMatch = url.pathname.match(/\/channel\/(UC[\w-]+)/);
      if (channelMatch) return { type: 'channelId', value: channelMatch[1] };

      const userMatch = url.pathname.match(/\/(?:c|user)\/([^/]+)/);
      if (userMatch) return { type: 'search', value: decodeURIComponent(userMatch[1]) };
    }
  } catch {
    // not a URL
  }

  if (/^UC[\w-]{20,}$/.test(trimmed)) {
    return { type: 'channelId', value: trimmed };
  }

  if (trimmed.startsWith('@') || /^[A-Za-z0-9._-]{3,}$/.test(trimmed)) {
    const handle = trimmed.replace(/^@/, '');
    // bare handle-like tokens try forHandle first via caller
    return { type: 'handle', value: handle };
  }

  return { type: 'search', value: trimmed };
}

async function getChannelsByIds(ids: string[]): Promise<ChannelDetail[]> {
  if (ids.length === 0) return [];
  const data = await youtubeFetch<ChannelListResponse>('channels', {
    part: 'snippet,statistics,contentDetails',
    id: ids.join(','),
  });

  const channels: ChannelDetail[] = [];
  for (const item of data.items ?? []) {
    const uploads = item.contentDetails?.relatedPlaylists?.uploads;
    if (!item.id || !uploads) continue;
    channels.push({
      id: item.id,
      title: item.snippet?.title ?? '이름 없음',
      description: item.snippet?.description ?? '',
      thumbnailUrl:
        item.snippet?.thumbnails?.medium?.url ??
        item.snippet?.thumbnails?.high?.url ??
        item.snippet?.thumbnails?.default?.url ??
        '',
      customUrl: item.snippet?.customUrl,
      country: item.snippet?.country,
      subscriberCount: item.statistics?.hiddenSubscriberCount
        ? 0
        : Number(item.statistics?.subscriberCount ?? 0),
      viewCount: Number(item.statistics?.viewCount ?? 0),
      videoCount: Number(item.statistics?.videoCount ?? 0),
      uploadsPlaylistId: uploads,
      publishedAt: item.snippet?.publishedAt,
    });
  }
  return channels;
}

export async function resolveChannel(query: string): Promise<ChannelDetail> {
  const parsed = parseChannelQuery(query);
  if (!parsed.value) {
    throw new YoutubeApiError('채널 이름, @핸들 또는 URL을 입력해 주세요.');
  }

  if (parsed.type === 'channelId') {
    const channels = await getChannelsByIds([parsed.value]);
    if (!channels[0]) throw new YoutubeApiError('채널을 찾을 수 없어요.');
    return channels[0];
  }

  if (parsed.type === 'handle') {
    try {
      const byHandle = await youtubeFetch<ChannelListResponse>('channels', {
        part: 'snippet,statistics,contentDetails',
        forHandle: parsed.value,
      });
      const id = byHandle.items?.[0]?.id;
      if (id) {
        const channels = await getChannelsByIds([id]);
        if (channels[0]) return channels[0];
      }
    } catch {
      // fall through to search
    }
  }

  const search = await youtubeFetch<SearchListResponse>('search', {
    part: 'snippet',
    type: 'channel',
    maxResults: '5',
    q: parsed.value,
  });

  const ids = (search.items ?? [])
    .map((item) => item.id?.channelId)
    .filter((id): id is string => Boolean(id));

  const channels = await getChannelsByIds(ids);
  if (!channels[0]) throw new YoutubeApiError('검색 결과가 없어요. 다른 키워드로 시도해 보세요.');
  return channels[0];
}

export async function searchChannels(query: string, maxResults = 8): Promise<ChannelSearchItem[]> {
  const parsed = parseChannelQuery(query);
  if (!parsed.value) return [];

  // @핸들 / 채널 ID / URL은 후보 1개로 바로 확정
  if (parsed.type === 'channelId' || parsed.type === 'handle') {
    try {
      const channel = await resolveChannel(query);
      return [
        {
          id: channel.id,
          title: channel.title,
          description: channel.description,
          thumbnailUrl: channel.thumbnailUrl,
          customUrl: channel.customUrl,
          subscriberCount: channel.subscriberCount,
          viewCount: channel.viewCount,
          videoCount: channel.videoCount,
          country: channel.country,
        },
      ];
    } catch {
      // 핸들 실패 시 일반 검색으로 폴백
    }
  }

  const search = await youtubeFetch<SearchListResponse>('search', {
    part: 'snippet',
    type: 'channel',
    maxResults: String(Math.min(maxResults, 10)),
    q: parsed.value,
  });

  const ids = (search.items ?? [])
    .map((item) => item.id?.channelId)
    .filter((id): id is string => Boolean(id));

  const details = await getChannelsByIds(ids);
  return details
    .map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      thumbnailUrl: c.thumbnailUrl,
      customUrl: c.customUrl,
      subscriberCount: c.subscriberCount,
      viewCount: c.viewCount,
      videoCount: c.videoCount,
      country: c.country,
    }))
    .sort((a, b) => b.subscriberCount - a.subscriberCount);
}

export async function getChannelById(channelId: string): Promise<ChannelDetail> {
  const channels = await getChannelsByIds([channelId]);
  if (!channels[0]) throw new YoutubeApiError('채널을 찾을 수 없어요.');
  return channels[0];
}

export async function fetchRecentVideos(
  uploadsPlaylistId: string,
  maxResults = 30,
): Promise<ChannelVideo[]> {
  const playlist = await youtubeFetch<PlaylistItemsResponse>('playlistItems', {
    part: 'contentDetails,snippet',
    playlistId: uploadsPlaylistId,
    maxResults: String(Math.min(maxResults, 50)),
  });

  const videoIds = (playlist.items ?? [])
    .map((item) => item.contentDetails?.videoId ?? item.snippet?.resourceId?.videoId)
    .filter((id): id is string => Boolean(id));

  if (videoIds.length === 0) return [];

  const videos = await youtubeFetch<VideosListResponse>('videos', {
    part: 'snippet,contentDetails,statistics',
    id: videoIds.join(','),
  });

  return (videos.items ?? []).map((item) => ({
    id: item.id ?? '',
    title: item.snippet?.title ?? '',
    publishedAt: item.snippet?.publishedAt ?? '',
    viewCount: Number(item.statistics?.viewCount ?? 0),
    durationSeconds: parseIsoDuration(item.contentDetails?.duration),
    categoryId: item.snippet?.categoryId,
  }));
}

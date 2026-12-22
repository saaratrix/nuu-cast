import { AnimeModel } from './anime-model.js';
import { EventHandler } from './event-handler.js';
import { AnimeApi } from './api/anime-api.js';
import type { AniListAnime } from './api/ani-list/ani-list-types';
import type { AnimeCard } from './components/anime-card';
import './components/anime-card.js';

export interface AnimeItemParts {
  visualTitle: string;
  rating: string;
  airing: string;
  imageUrl: string;
  siteUrl: string;
  hasEnglishTitle: boolean;
  /** Generated from getSynopsisHTML(), might not exist so load on demand. */
  synopsisHTML?: string
}

/**
 * media:updated - When the media property is updated.
 */
export type AnimeItemEvents = 'anime:modelUpdated' | 'media:updated';

export interface MediaFiles {
  main: string;
  related: string[];
}

export interface AnimeItem<T = unknown> {
  id: number,
  data: T;
  title: string;
  titleEscaped: string;
  type: 'anime';
  apiType: 'mal' | 'anilist',
  parts: AnimeItemParts;
  cardElement: AnimeCard<T>;
  eventHandler: EventHandler<AnimeItemEvents>
  model?: AnimeModel;
  media?: MediaFiles[];
}

// export type ItemsKey = MALAnime['type'];
// export interface AnimeAppState {
//   animes: Map<number, MALAnime>;
//   animeModels: Map<number, AnimeModel>;
//   itemsByMalId: Map<number, AnimeItem>;
//   items: Partial<Record<ItemsKey, AnimeItem[]>>;
//   activeMalId: number | undefined;
// }

export type ItemsKey = AniListAnime['format'];
export interface AnimeAppState {
  animeModels: Map<number, AnimeModel>;
  itemsById: Map<number, AnimeItem<AniListAnime>>;
  items: Partial<Record<ItemsKey, AnimeItem<AniListAnime>[]>>;
  activeAnimeId: number | undefined;
}

// export const jikan = new JikanAPI();
// jikan.settings.setBaseURLAbsolute('/anime/');

export const animeApi = new AnimeApi();

export const appState: AnimeAppState = {
  animeModels: new Map(),
  itemsById: new Map(),
  items: {},
  activeAnimeId: undefined,
}

export function changeItem(id: AnimeAppState['activeAnimeId']): void {
  const before = appState.activeAnimeId;
  if (before === id) {
    return;
  }

  appState.activeAnimeId = id;
  document.dispatchEvent(new CustomEvent('anime:itemChanged', { detail: id }));
}

export const addItem = (type: ItemsKey, item: AnimeItem<AniListAnime>) => {
  appState.itemsById.set(item.id, item);

  if (!appState.items[type]) {
    appState.items[type] = [];
  }

  appState.items[type].push(item);
}

export const getCurrentAnimeItem = (): AnimeItem<AniListAnime> | null => {
  const id = appState.activeAnimeId;
  if (id === undefined) {
    return null;
  }

  const item = appState.itemsById.get(id);
  return item ? item : null;
}

export const updateMediaFiles = (animeItem: AnimeItem): void  => {
  // Eg anime-page's updateMediaSection listens to this.
  animeItem.eventHandler.dispatchEvent('media:updated');
}
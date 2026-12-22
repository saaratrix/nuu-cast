import { AnimeItem, appState, MediaFiles } from '../app-state.js';
import { nuucastBaseUrl } from '../constants.js';
import type { ProgressStatus } from '../nui/progress-status/progress-status';
import type { MediaItemViewer } from './media-item-viewer';
import './media-item-viewer.js';

const languages = new Set(['en', 'sv', 'fi']);

export async function updateMediaSection(item: AnimeItem, itemContainer: HTMLElement) {
  const section = itemContainer.querySelector<HTMLElement>('.media')!;
  const videosElement = section.querySelector<HTMLElement>('.media-videos')!;
  const spinner = section.querySelector<ProgressStatus>('progress-status');
  spinner?.setAttribute('active', '');

  const mediaItems = await fetchMediaItems(item, 'asc').then();

  spinner?.removeAttribute('active');
  // As the fetch can take a little while, maybe id changed.
  if (appState.activeAnimeId !== item.id) {
    return;
  }

  videosElement.innerHTML = '';
  const fragment = document.createDocumentFragment();
  const listElement = document.createElement('li');
  listElement.className = 'media-list';

  for (const media of mediaItems) {
    const main = media.main;
    const listItemElement = document.createElement('ul');
    listItemElement.className = 'media-link';
    listItemElement.innerHTML = `<a href="${nuucastBaseUrl}/${encodeURI(main)}">${main}</a>`;
    listItemElement.addEventListener('click', (event: PointerEvent) => onMediaItemClicked(event, media), false);
    listElement.appendChild(listItemElement);
  }

  fragment.appendChild(listElement);
  videosElement.appendChild(fragment);
}

async function fetchMediaItems(item: AnimeItem, sortBy: 'asc' | 'desc' | undefined): Promise<MediaFiles[]> {
  if (item.media) {
    return item.media;
  }

  const response = await fetch(`/media/files/${item.title}`, {
    method: 'GET',
    headers: {
      "Content-Type": 'application/json',
    }
  });
  if (!response.ok) {
    console.log(`Failed to fetch media files for ${item.title}`);
    return [];
  }
  let files: string[] = await response.json();

  const map = new Map<string, MediaFiles>();
  for (const file of files) {
    const parts = file.split('.');
    if (parts.length < 2) {
      continue;
    }

    const ext = parts.pop();
    const lastPart = parts[parts.length - 1]!;
    if (languages.has(lastPart)) {
      parts.pop();
    }
    const stemKey = parts.join('.');

    let mediaFile = map.get(stemKey);
    if (!mediaFile) {
      mediaFile = {
        main: '',
        related: [],
      };
      map.set(stemKey, mediaFile);
    }

    if (ext === 'mp4' || ext === 'webm') {
      mediaFile.main = file;
    } else {
      mediaFile.related.push(file);
    }
  }

  const mediaFiles = Array.from(map.values());

  // a -> z
  if (sortBy === 'asc') {
    mediaFiles.sort((a, d) => a.main.localeCompare(d.main));
    // z -> a
  } else if (sortBy === 'desc') {
    mediaFiles.sort((a, d) => d.main.localeCompare(a.main));
  }

  item.media = mediaFiles;
  return item.media;
}

function onMediaItemClicked(event: PointerEvent, mediaItem: MediaFiles) {
  // Eg middle mouse button we want to go to the link.
  if (event.button !== 0) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const viewer = document.createElement('media-item-viewer') as MediaItemViewer;
  viewer.mediaItem = mediaItem;
  viewer.addEventListener('close', () => {
    viewer.remove();
  });

  document.body.appendChild(viewer);
}
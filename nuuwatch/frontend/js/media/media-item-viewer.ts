import { getCurrentAnimeItem, type MediaFiles } from '../app-state.js';
import { nuucastBaseUrl } from '../constants.js';
import type { MediaViewer } from '../nui/media-viewer/media-viewer';
import { createSubtitleItem } from '../nui/video-player/subtitles-utility.js';
import { VideoPlayerSubtitles } from '../nui/video-player/video-player-subtitles.js';
import '../nui/media-viewer/media-viewer.js';

export class MediaItemViewer extends HTMLElement {
  shadow: ShadowRoot;

  public mediaItem?: MediaFiles;
  public mediaViewer?: MediaViewer;

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });

    this.shadow.innerHTML = `
      <style>
        #fullscreen-container {
            --padding-width: 5vw;
            --padding-height: 5vh;
        
            position: fixed;
            padding: var(--padding-height) var(--padding-width);
            width: 100%;
            height: 100%;
            top: 0;
            left: 0;
            background-color: rgba(0, 0, 0, 0.7);
            z-index: var(--z-index-fullscreen);
        }
        
        #content {
            box-sizing: border-box;
            /* To make <media-viewer> fit in the box. */
            display: flex;
            flex-direction: column;

            background-color: var(--color-bg-secondary);
            width: calc(100% - 2 * var(--padding-width));
            height: calc(100% - 2 * var(--padding-height));
            padding: 1rem;
            border-radius: 1rem;
        }
        
        #header {
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .title {
            margin: 0;
            font-size: 1.25em;
        }
        
        .close {
            font-size: 2em;
            cursor: pointer;
        }
        .close:hover {
            color: var(--color-text-secondary);
        }
        .close:active {
            color: var(--color-text-muted);
        }
        
        media-viewer {
            display: block;
            height: 100%;
            max-height: 100%;
            min-height: 0;
        }
      </style>
      <div id="fullscreen-container">        
        <div id="content">
            <div id="header">
                <p class="title"></p>
                <span class="close">✖</span>
            </div>
        </div>
      </div>
    `;
  }

  private _header: HTMLElement | null = null;
  public get header(): HTMLElement {
    return this._header ||= this.shadow.getElementById('header') as HTMLElement;
  }

  private _content: HTMLElement | null = null;
  public get content(): HTMLElement {
    return this._content ||= this.shadow.getElementById('content') as HTMLElement;
  }

  connectedCallback() {
    const fullscreenContainer = this.shadow.getElementById('fullscreen-container') as HTMLElement;
    fullscreenContainer.addEventListener('click', (e) => {
      if (e.target === fullscreenContainer) {
        this.dispatchEvent(new CustomEvent('close'));
      }
    });

    const closeButton = this.header.querySelector('.close')!;
    closeButton.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('close'));
    }, false);

    this.renderMediaViewer();
    window.addEventListener('keyup', this.onKeyUp, false);
  }

  disconnectedCallback() {
    window.removeEventListener('keyup', this.onKeyUp, false);
  }

  private onKeyUp = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !document.fullscreenEnabled) {
      this.dispatchEvent(new CustomEvent('close'));
    }
  }

  private renderMediaViewer(): void {
    if (!this.mediaItem) {
      throw new Error('renderMediaViewer(): Missing media item');
    }

    this.renderHeader();

    const streamHref = `${nuucastBaseUrl}/stream/${this.mediaItem.main}`;
    const mediaViewer = document.createElement('media-viewer') as MediaViewer;
    mediaViewer.setAttribute('auto-height', 'true');
    mediaViewer.setAttribute('src', streamHref);
    if (this.mediaItem.related.length > 0) {
      const subtitles = this.mediaItem.related.map(r => {
        const href = `${nuucastBaseUrl}/file/${r}`;
        return createSubtitleItem(href)
      });

      mediaViewer.setAttribute('subtitles', subtitles.join(VideoPlayerSubtitles.csvDelimiter));
      setTimeout(() => {
        if (this.isConnected) {
          void mediaViewer.changeSubtitles(0);
        }
      });
    }

    this.mediaViewer = mediaViewer;
    this.content.appendChild(mediaViewer);
  }

  private renderHeader() {
    const title = this.mediaItem?.main.split('/').join(' ') ?? '';
    const titleElement = this.header.querySelector('.title')!;
    titleElement.textContent = title;
  }
}

customElements.define('media-item-viewer', MediaItemViewer);
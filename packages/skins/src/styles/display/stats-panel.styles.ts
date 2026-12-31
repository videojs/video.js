import { styles } from 'vjsc/styles';

export default styles({
  file: 'display.css',
  prefix: 'media-stats-panel',
  rules: {
    root: {
      utilities: [
        // Sits over the video in the top corner, like a native player's stats overlay, above the controls.
        'grid grid-cols-[max-content_minmax(0,1fr)_auto] content-start gap-x-3 gap-y-0.5',
        'absolute start-(--media-stats-panel-gutter) top-(--media-stats-panel-gutter) z-30 overflow-auto',
        'max-h-[calc(100%-var(--media-stats-panel-gutter)*2)] max-w-[min(--spacing(112),calc(100%-var(--media-stats-panel-gutter)*2))]',
        // Where it opens as a popover anchored to the player, the same corner and limits, measured from the player.
        'm-0 border-0 media-anchored:fixed media-anchored:inset-auto',
        'media-anchored:start-[calc(anchor(start)+var(--media-stats-panel-gutter))] media-anchored:top-[calc(anchor(top)+var(--media-stats-panel-gutter))]',
        'media-anchored:max-h-[calc(anchor-size(height)-var(--media-stats-panel-gutter)*2)]',
        'media-anchored:max-w-[min(--spacing(112),calc(anchor-size(width)-var(--media-stats-panel-gutter)*2))]',
        // Concentric with the player's corner, less the gutter; the popup radius where the player is square, as in
        // fullscreen.
        'rounded-[max(calc(var(--media-video-border-radius)-var(--media-stats-panel-gutter)),var(--media-popup-radius))]',
        'p-3 pe-11 font-media text-media-sm leading-snug',
        'text-media-popover-foreground surface-media after:surface-media-inset',
        'not-data-open:hidden',
      ],
      variants: {
        // The same gutter the controls keep from the player's edge.
        default: [
          '[--media-stats-panel-gutter:--spacing(2)] media-2xl:[--media-stats-panel-gutter:--spacing(3)]',
          // Dark glass rather than the light popover surface, so small figures stay legible over bright frames.
          'bg-media-backdrop/60 media-high-contrast:bg-media-background',
        ],
        neutral: ['[--media-stats-panel-gutter:--spacing(2)]', 'bg-media-popover', 'after:hidden'],
      },
    },
    // One figure: a label, its value, and a graph or a copy button. Items lay out in the panel's grid.
    item: {
      utilities: 'contents',
    },
    // The media's own diagnostics, listed after the figures above as more items.
    diagnostics: {
      utilities: 'contents',
    },
    label: {
      utilities: 'col-start-1 text-end font-semibold',
    },
    value: {
      // Long values cut off rather than widen the panel.
      utilities: 'min-w-0 truncate tabular-nums',
    },
    url: {
      // The source URL is the longest value by far, so it takes the width the other figures set rather than adding to
      // it, though always enough to recognize it; its copy button copies it whole.
      utilities: '[contain:inline-size] min-w-[min(--spacing(48),40cqi)]',
    },
    graph: {
      // A faint track, so a flat line still reads as a graph.
      utilities: 'block h-[1.25em] w-[5em] self-center bg-[color-mix(in_oklab,currentColor_12%,transparent)]',
    },
    copy: {
      // Takes the graph's place in rows with something to copy.
      utilities: [
        'self-center justify-self-start',
        'cursor-pointer rounded-sm border-0 bg-[color-mix(in_oklab,currentColor_12%,transparent)] px-1.5 [font:inherit] text-[0.85em] leading-normal text-inherit',
        'focus-ring-media focus-visible:outline-media-ring focus-visible:outline-offset-2 hover:bg-[color-mix(in_oklab,currentColor_20%,transparent)] data-copied:bg-[color-mix(in_oklab,currentColor_20%,transparent)]',
      ],
    },
    close: {
      utilities: 'absolute end-1 top-1',
    },
  },
});

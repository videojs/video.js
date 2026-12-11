import { styles } from 'vjsc/styles';

export default styles({
  file: 'display.css',
  prefix: 'media-stats-panel',
  rules: {
    root: {
      utilities: [
        'grid grid-cols-[max-content_minmax(0,1fr)_auto] content-start gap-x-3 gap-y-0.5',
        'absolute start-2 top-2 z-30 max-h-[calc(100%-var(--media-spacing)*4)] max-w-[min(--spacing(112),calc(100%-var(--media-spacing)*4))] overflow-auto',
        // Where it opens as a popover anchored to the player, the same corner and limits, measured from the player.
        'm-0 border-0 media-anchored:fixed media-anchored:inset-auto',
        'media-anchored:start-[calc(anchor(start)+var(--media-spacing)*2)] media-anchored:top-[calc(anchor(top)+var(--media-spacing)*2)]',
        'media-anchored:max-h-[calc(anchor-size(height)-var(--media-spacing)*4)] media-anchored:max-w-[min(--spacing(112),calc(anchor-size(width)-var(--media-spacing)*4))]',
        'rounded-none bg-media-popover p-3 pe-11 text-[calc(var(--media-spacing)*3)] leading-snug text-media-popover-foreground not-data-open:hidden',
        'media-high-contrast:border media-high-contrast:border-solid media-high-contrast:border-current forced-colors:border forced-colors:border-solid forced-colors:border-[CanvasText]',
      ],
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
      utilities: '[contain:inline-size] min-w-[min(--spacing(48),40vw)]',
    },
    graph: {
      // A faint track, so a flat line still reads as a graph.
      utilities: 'block h-[1.25em] w-[5em] self-center bg-[color-mix(in_oklab,currentColor_12%,transparent)]',
    },
    copy: {
      // Takes the graph's place in rows with something to copy.
      utilities: [
        'self-center justify-self-start',
        'cursor-pointer rounded-none border-0 bg-[color-mix(in_oklab,currentColor_12%,transparent)] px-1.5 [font:inherit] text-[0.85em] leading-normal text-inherit',
        'hover:bg-[color-mix(in_oklab,currentColor_20%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-media-ring',
      ],
    },
    close: {
      utilities: 'absolute end-1 top-1',
    },
  },
});

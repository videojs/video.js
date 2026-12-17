import { styles } from 'vjsc/styles';

export default styles({
  file: 'context-menu.css',
  prefix: 'media-context-menu',
  rules: {
    popup: {
      utilities: [
        // Neutral's context menu surface rather than Compat's settings menu: the dark translucent tokens, hairline,
        // blur, wide shadow, and corner radius.
        '[--media-popover:var(--media-context-menu)] [--media-popover-foreground:var(--media-context-menu-foreground)]',
        '[--media-surface-border:var(--media-context-menu-border)] [--media-muted:var(--media-context-menu-border)]',
        '[--media-backdrop-filter-surface:var(--media-context-menu-backdrop)]',
        '[--media-shadow-surface:var(--media-context-menu-shadow)]',
        'rounded-[calc(var(--media-spacing)*2.5)]!',
        // Highlight with the accent color like Neutral, or a neutral tint without one.
        '[--media-accent:var(--media-accent-color,var(--media-context-menu-highlight))]',
        '[--media-accent-foreground:var(--media-accent-text-color,var(--media-context-menu-foreground))]',
        '[--media-button-highlight:var(--media-accent)]',
        'supports-[color:contrast-color(red)]:[--media-accent-foreground:var(--media-accent-text-color,contrast-color(var(--media-accent-color,var(--media-context-menu-solid))))]',
        // A softer, slightly longer exit than other popups, so it reads as a transition rather than a cut.
        'data-ending-style:duration-media-slow data-ending-style:ease-in-out',
        // Scale in from the pointer rather than from a trigger side.
        'origin-(--media-context-menu-transform-origin)',
        'min-w-52',
        // Opens over the whole viewport, so it may grow past the settings menu's height cap before scrolling.
        'max-h-(--media-menu-available-height)!',
      ],
    },
    content: {
      utilities: [
        'not-data-submenu:gap-0!',
        'not-data-submenu:max-h-[calc(var(--media-menu-available-height)-(--spacing(2)))]!',
      ],
    },
    // Denser than the settings menu, closer to a native context menu.
    item: {
      utilities: [
        'group/context-menu-item justify-start! gap-2! rounded-md! py-1! focus-visible:outline-offset-2!',
        'data-highlighted:highlight-media',
        'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
      ],
    },
    icon: {
      utilities: [
        'size-media-icon shrink-0 text-(--media-context-menu-muted-foreground)',
        'group-data-highlighted/context-menu-item:text-current',
      ],
    },
    checkIcon: {
      utilities: 'size-media-icon shrink-0',
    },
    // A Show controls item the skin hides until playback starts reads as mixed, with a dash in place of the check.
    mixedIndicator: {
      utilities: 'group-aria-[checked=mixed]/context-menu-item:opacity-100',
    },
    checkedIcon: {
      utilities: 'group-aria-[checked=mixed]/context-menu-item:hidden',
    },
    mixedIcon: {
      utilities: 'not-group-aria-[checked=mixed]/context-menu-item:hidden',
    },
    playLabel: {
      utilities: 'not-group-data-paused/context-menu-item:hidden',
    },
    pauseLabel: {
      utilities: 'group-data-paused/context-menu-item:hidden',
    },
    // The feedback item is a link that reads like the other items.
    linkItem: {
      utilities: 'text-inherit no-underline',
    },
    about: {
      utilities: 'text-media-sm text-inherit no-underline',
    },
    version: {
      utilities: [
        "ms-auto ps-4 tabular-nums text-(--media-context-menu-muted-foreground) before:content-['v']",
        'group-data-highlighted/context-menu-item:text-current',
      ],
    },
  },
});

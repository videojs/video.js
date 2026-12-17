import { styles } from 'vjsc/styles';

export default styles({
  file: 'context-menu.css',
  prefix: 'media-context-menu',
  rules: {
    popup: {
      utilities: [
        // Remap the shared popup and menu tokens so the surface, text, and hairlines follow the page's color scheme.
        '[--media-popover:var(--media-context-menu)]',
        '[--media-popover-foreground:var(--media-context-menu-foreground)]',
        '[--media-muted-foreground:var(--media-context-menu-muted-foreground)]',
        // Highlight with the accent color like the other menus, or a neutral tint without one. The highlighted text
        // contrasts with the accent where the browser can work that out, and otherwise keeps the menu's own color.
        '[--media-accent:var(--media-accent-color,var(--media-context-menu-highlight))]',
        '[--media-accent-foreground:var(--media-accent-text-color,var(--media-context-menu-foreground))]',
        'supports-[color:contrast-color(red)]:[--media-accent-foreground:var(--media-accent-text-color,contrast-color(var(--media-accent-color,var(--media-context-menu-solid))))]',
        '[--media-border:var(--media-context-menu-border)]',
        '[--media-backdrop-filter-surface:var(--media-context-menu-backdrop)]',
        '[--media-shadow-surface:var(--media-context-menu-shadow)]',
        // Neutral's flat edge: no inner highlight, which reads as a stray light line on the dark surface.
        'after:hidden!',
        // A softer, slightly longer exit than other popups, so the fade and shrink back toward the pointer reads as a
        // transition rather than a cut. Reduced motion collapses it through the duration token.
        'data-ending-style:duration-media-slow data-ending-style:ease-in-out',
        // Scale in from the pointer rather than from a trigger side.
        'origin-(--media-context-menu-transform-origin)',
        'min-w-52',
        // Opens over the whole viewport, so it may grow past the settings menu's height cap before scrolling.
        'max-h-(--media-menu-available-height)!',
      ],
    },
    separator: {
      utilities: 'shadow-none!',
    },
    content: {
      utilities: [
        'not-data-submenu:gap-0!',
        'not-data-submenu:max-h-[calc(var(--media-menu-available-height)-(--spacing(2)))]!',
      ],
    },
    // Denser than the settings menu, closer to a native context menu.
    item: {
      utilities: 'justify-start! gap-2! py-1!',
    },
    icon: {
      utilities: [
        'size-media-icon shrink-0 text-media-muted-foreground',
        'group-media-highlighted/menu-item:text-inherit group-media-highlighted/menu-checkbox-item:text-inherit',
      ],
    },
    // A Show controls item the skin hides until playback starts reads as mixed, with a dash in place of the check.
    mixedIndicator: {
      utilities: 'group-aria-[checked=mixed]/menu-checkbox-item:opacity-100',
    },
    checkedIcon: {
      utilities: 'group-aria-[checked=mixed]/menu-checkbox-item:hidden',
    },
    mixedIcon: {
      utilities: 'not-group-aria-[checked=mixed]/menu-checkbox-item:hidden',
    },
    playLabel: {
      utilities: 'not-group-data-paused/menu-item:hidden',
    },
    pauseLabel: {
      utilities: 'group-data-paused/menu-item:hidden',
    },
    // The feedback item is a link that reads like the other items.
    linkItem: {
      utilities: 'text-inherit no-underline',
    },
    about: {
      utilities: 'text-media-sm text-inherit no-underline',
    },
    version: {
      utilities:
        "ms-auto ps-4 tabular-nums text-media-muted-foreground before:content-['v'] group-media-highlighted/menu-item:text-inherit",
    },
  },
});

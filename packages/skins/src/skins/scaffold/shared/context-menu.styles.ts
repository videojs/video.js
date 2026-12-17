import { styles } from 'vjsc/styles';

export default styles({
  file: 'context-menu.css',
  prefix: 'media-context-menu',
  rules: {
    popup: {
      utilities: [
        // Scale in from the pointer rather than from a trigger side.
        'origin-(--media-context-menu-transform-origin)',
        'min-w-48',
        // Opens over the whole viewport, so it may grow past the settings menu's height cap before scrolling.
        'max-h-(--media-menu-available-height)!',
      ],
    },
    content: {
      utilities: 'not-data-submenu:max-h-[calc(var(--media-menu-available-height)-(--spacing(2)))]!',
    },
    item: {
      utilities: [
        'group/context-menu-item justify-start! gap-3!',
        'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
      ],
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
      utilities: "ms-auto ps-4 tabular-nums opacity-70 before:content-['v']",
    },
  },
});

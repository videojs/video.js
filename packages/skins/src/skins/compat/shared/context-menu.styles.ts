import { styles } from 'vjsc/styles';

export default styles({
  file: 'context-menu.css',
  prefix: 'media-context-menu',
  rules: {
    popup: {
      utilities: [
        // A softer, slightly longer exit than other popups, so it reads as a transition rather than a cut.
        'data-ending-style:duration-media-slow data-ending-style:ease-in-out',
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
    playLabel: {
      utilities: 'group-data-active/context-menu-item:hidden',
    },
    pauseLabel: {
      utilities: 'not-group-data-active/context-menu-item:hidden',
    },
    about: {
      utilities: 'text-media-sm',
    },
    version: {
      utilities: "ms-auto ps-4 tabular-nums opacity-70 before:content-['v']",
    },
  },
});

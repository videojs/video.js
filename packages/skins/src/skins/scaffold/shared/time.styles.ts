import { styles } from 'vjsc/styles';

export default styles({
  file: 'time.css',
  prefix: 'media-time',
  rules: {
    group: {
      utilities: 'flex h-4 shrink-0 items-center rtl:flex-row-reverse gap-1 px-1 leading-none tabular-nums',
    },
    currentValue: {
      utilities: 'hidden media-xs:inline data-unavailable:opacity-50',
    },
    toggle: {
      utilities: [
        'border-0 bg-transparent p-0 text-inherit font-[inherit] [font-size:inherit] [font-weight:inherit] leading-[inherit] tracking-[inherit] text-shadow-[inherit] tabular-nums',
        'cursor-pointer rounded-none media-xs:hidden outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-media-ring',
        'data-disabled:cursor-not-allowed data-disabled:opacity-40 forced-colors:data-disabled:text-[GrayText] forced-colors:data-disabled:opacity-100',
      ],
    },
    durationValue: {
      utilities: 'hidden opacity-70 media-xs:inline data-unavailable:opacity-50',
    },
    separator: {
      utilities: 'hidden opacity-70 media-xs:inline data-unavailable:opacity-50',
    },
  },
});

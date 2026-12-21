import { styles } from 'vjsc/styles';

export default styles({
  file: 'audio/play-button.css',
  prefix: 'audio-play-button',
  rules: {
    root: {
      utilities: 'relative inline-flex',
    },
    bufferingIndicator: {
      // The audio controls surface is translucent, so hide the play button's icon rather than painting over it.
      utilities: [
        'z-20 rounded-media-control text-inherit! before:hidden',
        'data-visible:[&~*_.media-button-icon]:invisible',
      ],
    },
  },
});

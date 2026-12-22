import { styles } from 'vjsc/styles';

export default styles({
  file: 'audio/play-button.css',
  prefix: 'audio-play-button',
  rules: {
    root: {
      utilities: 'group/audio-play relative inline-flex',
    },
    bufferingIndicator: {
      utilities: 'z-20 rounded-media-control text-inherit! before:hidden',
    },
    icon: {
      // The audio controls surface is translucent, so hide the icon under the spinner rather than painting over it.
      utilities: 'group-has-data-visible/audio-play:invisible',
    },
  },
});

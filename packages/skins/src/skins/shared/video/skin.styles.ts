import { styles } from 'vjsc/styles';

import { childEmbedFill, slottedEmbedFill } from '../../../styles/layout/container.styles';

export default styles({
  file: 'video/skin.css',
  prefix: 'video-skin',
  rules: {
    root: {
      // The skin root shares the container's scope root, so its rules must also match `:scope`.
      scopeRoot: true,
      // Hide the cursor while the controls are idle, but not while the viewer has turned them off, as a native player does.
      utilities: ['pointer-fine:not-data-controls-visible:not-data-controls-disabled:cursor-none', ...childEmbedFill],
      variants: {
        'shadow-dom': slottedEmbedFill,
      },
    },
  },
});

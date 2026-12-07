import { describe, it } from 'vite-plus/test';

import { OpenMoqVideo } from '../openmoq-video';

describe('OpenMoqVideo', () => {
  it('takes a source and rejects src', () => {
    <OpenMoqVideo source={{ url: 'https://relay.example.com/moq', namespace: 'live/room' }} />;

    // @ts-expect-error A relay URL names no broadcast; it goes in `source`, beside its namespace.
    <OpenMoqVideo src="https://relay.example.com/moq" />;
  });
});

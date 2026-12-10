// <OpenMoqVideo> on a MoQ relay, by default the local `examples/node-relay` of moq-playa.
// http://localhost:5173/openmoq-video-react/
//
// Query params prefill the form, and `ns` connects at once:
//   url=<relay URL>   Defaults to https://127.0.0.1:4433/moq.
//   ns=<namespace>    Defaults to `demo`, the namespace node-relay serves.
//   v=<draft>         MOQT draft version. Defaults to 18, which node-relay needs.
//   hash=<hex>        SHA-256 of a self-signed relay certificate, as printed by node-relay's `gen-cert`.
import '@app/styles.css';
import '@videojs/react/live-video/skin.css';
import { LiveVideoPlayer, LiveVideoSkin } from '@videojs/react/live-video';
import { OpenMoqVideo, type OpenMoqSource } from '@videojs/react/media/openmoq-video';
import { type FormEvent, useState } from 'react';
import { createRoot } from 'react-dom/client';

type Draft = NonNullable<OpenMoqSource['draftVersion']>;
type Fields = typeof DEFAULTS;

const DEFAULTS = { url: 'https://127.0.0.1:4433/moq', ns: 'demo', v: '18', hash: '' };
const DRAFTS: readonly Draft[] = [14, 16, 18, 22];

const params = new URLSearchParams(location.search);
const initial: Fields = {
  url: params.get('url') ?? DEFAULTS.url,
  ns: params.get('ns') ?? DEFAULTS.ns,
  v: params.get('v') ?? DEFAULTS.v,
  hash: params.get('hash') ?? DEFAULTS.hash,
};

if (!findDraft(initial.v)) {
  console.warn(`Unsupported draft "${initial.v}", using ${DEFAULTS.v}.`);
  initial.v = DEFAULTS.v;
}

function hexToBuffer(hex: string): ArrayBuffer {
  const bytes = hex.replace(/[^0-9a-f]/gi, '').match(/../g) ?? [];

  return new Uint8Array(bytes.map((byte) => Number.parseInt(byte, 16))).buffer;
}

function findDraft(value: string): Draft | undefined {
  return DRAFTS.find((draft) => `${draft}` === value);
}

function toSource({ url, ns, v, hash }: Fields): OpenMoqSource {
  const draftVersion = findDraft(v);

  return {
    url: url.trim(),
    namespace: ns.trim(),
    ...(draftVersion && { draftVersion }),
    ...(hash.trim() && { certHash: hexToBuffer(hash) }),
  };
}

function App() {
  const [fields, setFields] = useState(initial);
  const [source, setSource] = useState<OpenMoqSource | null>(() => (params.has('ns') ? toSource(initial) : null));
  const [status, setStatus] = useState('Not connected.');
  const report = (event: Event) => setStatus(event.type);

  const connect = (event: FormEvent) => {
    event.preventDefault();
    setSource(toSource(fields));
  };

  const disconnect = () => {
    setSource(null);
    setStatus('Not connected.');
  };

  const input = (name: keyof Fields, label: string, size: number, autoComplete?: string) => (
    <label className="flex flex-col">
      {label}
      <input
        name={name}
        className="rounded border px-2 py-1"
        size={size}
        required={name !== 'hash'}
        autoComplete={autoComplete}
        value={fields[name]}
        onChange={(event) => setFields({ ...fields, [name]: event.target.value })}
      />
    </label>
  );

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 p-4">
      <form id="connect" className="flex flex-wrap items-end gap-2 text-sm" onSubmit={connect}>
        {input('url', 'Relay URL', 28)}
        {input('ns', 'Namespace', 16)}
        <label className="flex flex-col">
          Draft
          <select
            name="v"
            className="rounded border px-2 py-1"
            value={fields.v}
            onChange={(event) => setFields({ ...fields, v: event.target.value })}
          >
            {DRAFTS.map((draft) => (
              <option key={draft}>{draft}</option>
            ))}
          </select>
        </label>
        {input('hash', 'Cert hash (hex)', 28, 'off')}
        <button className="rounded bg-zinc-900 px-3 py-1 text-white">Connect</button>
        <button type="button" id="disconnect" className="rounded border px-3 py-1" onClick={disconnect}>
          Disconnect
        </button>
      </form>
      <p id="status" className="font-mono text-xs">
        {status}
      </p>
      <LiveVideoPlayer>
        <LiveVideoSkin className="sandbox-video-frame w-full">
          <OpenMoqVideo
            source={source}
            onEmptied={report}
            onLoadStart={report}
            onLoadedMetadata={report}
            onPlay={report}
            onPlaying={report}
            onPause={report}
            onEnded={report}
            onError={report}
          />
        </LiveVideoSkin>
      </LiveVideoPlayer>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);

import '@videojs/html/video/player';
import '@videojs/html/ui/container';
import '@videojs/html/ui/dialog';
import '@videojs/html/ui/dialog-backdrop';
import '@videojs/html/ui/dialog-popup';
import '@videojs/html/ui/dialog-title';
import '@videojs/html/ui/dialog-close';
import { Dialog, Popover } from '@videojs/react';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

function Settings() {
  const [backdrop, setBackdrop] = useState(false);

  return (
    <Dialog.Root
      onOpenChangeComplete={(open) => {
        if (!open) setBackdrop(false);
      }}
    >
      <Dialog.Trigger>Settings</Dialog.Trigger>
      {backdrop && <Dialog.Backdrop className="settings-backdrop" />}
      <Dialog.Popup className="settings-popup">
        <Popover.Root defaultOpen boundary="viewport">
          <Popover.Trigger>Options</Popover.Trigger>
          <Popover.Popup>
            <button type="button" onClick={() => setBackdrop(!backdrop)}>
              {backdrop ? 'Remove backdrop' : 'Add backdrop'}
            </button>
            <Dialog.Close>Done</Dialog.Close>
          </Popover.Popup>
        </Popover.Root>
      </Dialog.Popup>
    </Dialog.Root>
  );
}

createRoot(document.body.appendChild(document.createElement('div'))).render(<Settings />);

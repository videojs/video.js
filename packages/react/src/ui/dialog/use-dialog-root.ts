'use client';

import {
  DialogCore,
  DialogDataAttrs,
  type DialogInput,
  type DialogProps,
  type DialogState,
  type StateAttrMap,
} from '@videojs/core';
import { createDialog, createTransition } from '@videojs/core/dom';
import { useSnapshot } from '@videojs/store/react';
import { useEffect, useLayoutEffect, useState } from 'react';

import { useOptionalContainer } from '../../player/context';
import { useInstance } from '../../utils/use-instance';
import { useLatestRef } from '../../utils/use-latest-ref';
import { useSafeId } from '../../utils/use-safe-id';
import type { DialogContextValue } from './context';

export interface UseDialogRootOptions extends DialogProps {
  onOpenChange?: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  coreFactory?: () => DialogCore;
  stateAttrMap?: StateAttrMap<DialogState>;
  idPrefix?: string;
}

export function useDialogRoot({
  open: controlledOpen,
  defaultOpen = DialogCore.defaultProps.defaultOpen,
  closeOnEscape = DialogCore.defaultProps.closeOnEscape,
  onOpenChange: onOpenChangeProp,
  onOpenChangeComplete: onOpenChangeCompleteProp,
  coreFactory = createDialogCore,
  stateAttrMap = DialogDataAttrs,
  idPrefix = 'dialog',
}: UseDialogRootOptions): DialogContextValue {
  const [core] = useState(coreFactory);
  const interactionRoot = useOptionalContainer();

  const isControlled = controlledOpen !== undefined;
  const onOpenChangeRef = useLatestRef(onOpenChangeProp);
  const onOpenChangeCompleteRef = useLatestRef(onOpenChangeCompleteProp);
  const closeOnEscapeRef = useLatestRef(closeOnEscape);

  const dialog = useInstance(() => {
    const instance = createDialog({
      transition: createTransition(),
      onOpenChange: (nextOpen: boolean) => onOpenChangeRef.current?.(nextOpen),
      onOpenChangeComplete: (nextOpen: boolean) => onOpenChangeCompleteRef.current?.(nextOpen),
      closeOnEscape: () => closeOnEscapeRef.current,
    });

    if (!isControlled && defaultOpen) instance.open();

    return instance;
  });

  const popupId = useSafeId(`${idPrefix}-popup`);
  const titleId = useSafeId(`${idPrefix}-title`);
  const descriptionId = useSafeId(`${idPrefix}-desc`);

  useEffect(() => {
    if (controlledOpen === undefined) return;

    const { active: inputOpen } = dialog.input.current;
    if (controlledOpen === inputOpen) return;

    if (controlledOpen) dialog.open();
    else dialog.close();
  }, [controlledOpen, dialog]);

  useLayoutEffect(() => {
    dialog.setInteractionRoot(interactionRoot);
  }, [dialog, interactionRoot]);

  const input = useSnapshot(dialog.input);
  const modality = useSnapshot(dialog.modality);

  const state = syncDialogState(
    core,
    { open: controlledOpen, defaultOpen, closeOnEscape },
    input,
    modality.documentModal,
    titleId,
    descriptionId
  );

  return {
    core,
    dialog,
    state,
    stateAttrMap,
    popupId,
  };
}

/** Syncs every core input in one plain call so React Compiler caches the state on those inputs, not the core. */
function syncDialogState(
  core: DialogCore,
  props: DialogProps,
  input: DialogInput,
  documentModal: boolean,
  titleId: string | undefined,
  descriptionId: string | undefined
): DialogState {
  core.setProps(props);
  core.setInput(input);
  core.setDocumentModal(documentModal);
  core.setTitleId(titleId);
  core.setDescriptionId(descriptionId);

  return core.getState();
}

function createDialogCore(): DialogCore {
  return new DialogCore();
}

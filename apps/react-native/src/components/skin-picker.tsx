import type { ReactNode } from 'react';

import { usePlayerOptions, useSetPlayerOptions } from '../player-options/context';
import { SKINS } from '../player-options/skins';
import { OptionRow } from './option-row';
import { Section } from './section';

export function SkinPicker(): ReactNode {
  const { skinId } = usePlayerOptions();
  const { setSkin } = useSetPlayerOptions();

  return (
    <Section title="Skin">
      {SKINS.map((skin, index) => (
        <OptionRow
          key={skin.id}
          title={skin.label}
          subtitle={skin.description}
          selected={skin.id === skinId}
          onPress={() => setSkin(skin.id)}
          divider={index > 0}
        />
      ))}
    </Section>
  );
}

import { getInstallationPreset, getInstallationRenderer, rendererAllowsSkin, type Skin } from '@videojs/installation';
import { useEffect } from 'react';

import CardRadioGroup, { type CardRadioOption } from '@/components/CardRadioGroup';
import { skin } from '@/stores/installation';

import SkinPreview from './SkinPreview';
import { useSelection } from './useSelection';

function option(value: Skin, label: string, description: string): CardRadioOption<Skin> {
  return { value, label, description, media: <SkinPreview skin={value} className="size-6" /> };
}

const VIDEO_SKINS: CardRadioOption<Skin>[] = [
  option('video', 'Default', 'Complete controls with a modern, frosted look'),
  option('neutral-video', 'Neutral', 'The same controls with clean, solid surfaces'),
  option('compat-video', 'Compat', 'Basic controls for the widest browser support'),
  option('scaffold-video', 'Scaffold', 'A wireframe starting point for your own skin'),
  option('none', 'No skin', 'Bring your own UI built from the components'),
];

const AUDIO_SKINS: CardRadioOption<Skin>[] = [
  option('audio', 'Default', 'Complete controls with a modern, frosted look'),
  option('neutral-audio', 'Neutral', 'The same controls with clean, solid surfaces'),
  option('compat-audio', 'Compat', 'Basic controls for the widest browser support'),
  option('scaffold-audio', 'Scaffold', 'A wireframe starting point for your own skin'),
  option('none', 'No skin', 'Bring your own UI built from the components'),
];

interface Props {
  includeNoSkin?: boolean;
}

export default function SkinPicker({ includeNoSkin = true }: Props) {
  const $skin = useSelection('skin');
  const $useCase = useSelection('useCase');
  const $media = useSelection('media');

  const allOptions = getInstallationPreset($useCase).mediaType === 'audio' ? AUDIO_SKINS : VIDEO_SKINS;
  const skinAllowed = rendererAllowsSkin($media);
  const options = (includeNoSkin ? allOptions : allOptions.filter(({ value }) => value !== 'none')).map((option) => ({
    ...option,
    disabled: !skinAllowed && option.value !== 'none',
  }));
  const firstSkin = options[0]!.value;

  useEffect(() => {
    if (!includeNoSkin && $skin === 'none') skin.set(firstSkin);
  }, [$skin, firstSkin, includeNoSkin]);

  return (
    <>
      <CardRadioGroup
        value={$skin}
        onChange={(value) => skin.set(value)}
        options={options}
        aria-label="Select skin"
        minColumnWidth="12rem"
      />
      {!skinAllowed && (
        <p className="text-p4 dark:text-muted mt-3">
          {getInstallationRenderer($media).label} plays without a skin, because its terms don't allow covering its
          player.
        </p>
      )}
    </>
  );
}

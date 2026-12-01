import { installationMethodsForFramework, sourceFrameworkFor, type InstallationFramework } from '@videojs/installation';
import { navigate } from 'astro:transitions/client';

import Html5Logo from '@/assets/logos/brands/html5.svg?react';
import ReactLogo from '@/assets/logos/brands/react.svg?react';
import SvelteLogo from '@/assets/logos/brands/svelte.svg?react';
import VueLogo from '@/assets/logos/brands/vue.svg?react';
import CardRadioGroup, { type CardRadioOption } from '@/components/CardRadioGroup';
import { selectRegistryFramework } from '@/stores/registry';
import { FRAMEWORK_LABELS, FRAMEWORK_STABILITY, FRAMEWORK_STABILITY_LABELS } from '@/types/docs';
import { DOCS_FRAMEWORK_NAVIGATION_INFO, savePageScrollForNavigation } from '@/utils/docs/navigation';
import { resolveInstallationFrameworkNavigation } from '@/utils/installation/framework-navigation';
import {
  getInstallationRoutePath,
  isStaticInstallationRouteSegment,
  STATIC_INSTALLATION_ROUTES,
  type InstallationRouteSegment,
  type StaticInstallationRouteSegment,
} from '@/utils/installation/routes';

import { useRegistryFramework } from './useRegistryFramework';
import { withSelectionMarker } from './withSelectionMarker';

type PickerFramework = InstallationFramework | StaticInstallationRouteSegment;

/** Framework entry points. The selected framework determines which installation methods the next section offers. */
const OPTIONS: CardRadioOption<InstallationFramework>[] = [
  {
    value: 'react',
    label: 'React',
    description: 'Components and hooks for React 19',
    media: <ReactLogo className="size-7" />,
  },
  {
    value: 'html',
    label: 'HTML',
    description: 'Custom elements for any stack',
    media: <Html5Logo className="size-7" />,
  },
  {
    value: 'vue',
    label: 'Vue',
    description: 'Vue 3 using HTML custom elements',
    media: <VueLogo className="size-7" />,
  },
  {
    value: 'svelte',
    label: 'Svelte',
    description: 'Svelte 5 using HTML custom elements',
    media: <SvelteLogo className="size-7" />,
  },
];

const reactNativeStability = FRAMEWORK_STABILITY[STATIC_INSTALLATION_ROUTES['react-native'].framework];

/** Frameworks with a hand-written installation guide. Their cards link to that guide and offer no further choices. */
const STATIC_OPTIONS: CardRadioOption<StaticInstallationRouteSegment>[] = [
  {
    value: 'react-native',
    label: FRAMEWORK_LABELS[STATIC_INSTALLATION_ROUTES['react-native'].framework],
    description: 'Native player for iOS and Android',
    // No stability entry means the framework's docs are complete, so the card carries no badge.
    badge: reactNativeStability && FRAMEWORK_STABILITY_LABELS[reactNativeStability],
    media: <ReactLogo className="size-7" />,
  },
];

interface Props {
  currentFramework: PickerFramework;
  route: InstallationRouteSegment | StaticInstallationRouteSegment;
}

function JSPickerClient({ currentFramework, route }: Props) {
  const selectedRegistryFramework = useRegistryFramework(
    isStaticInstallationRouteSegment(currentFramework) ? 'react' : sourceFrameworkFor(currentFramework)
  );
  const displayedFramework: PickerFramework = route === 'shadcn' ? selectedRegistryFramework : currentFramework;
  // The Shadcn guide switches its source framework in place, so it only offers the frameworks the registry has.
  const options: CardRadioOption<PickerFramework>[] =
    route === 'shadcn'
      ? OPTIONS.filter(({ value }) => installationMethodsForFramework(value).includes('shadcn'))
      : [...OPTIONS, ...STATIC_OPTIONS];

  const handleChange = (next: PickerFramework) => {
    if (next === displayedFramework) return;

    if (isStaticInstallationRouteSegment(next) || isStaticInstallationRouteSegment(route)) {
      void navigate(getInstallationRoutePath(next), { history: 'push', info: DOCS_FRAMEWORK_NAVIGATION_INFO });
      return;
    }

    if (route === 'shadcn') {
      selectRegistryFramework(sourceFrameworkFor(next));
      return;
    }

    const { target, history } = resolveInstallationFrameworkNavigation(new URL(window.location.href), next);

    savePageScrollForNavigation(target);
    void navigate(target, { history, info: DOCS_FRAMEWORK_NAVIGATION_INFO });
  };

  return (
    <CardRadioGroup
      value={displayedFramework}
      onChange={handleChange}
      options={options}
      aria-label="Select framework"
    />
  );
}

export default withSelectionMarker(JSPickerClient);

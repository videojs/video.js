import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether the iOS "Reduce Transparency" setting is on. Always `false` on Android, which has no equivalent. */
export function useReduceTransparency(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;

    void AccessibilityInfo.isReduceTransparencyEnabled().then((value) => {
      if (active) setEnabled(value);
    });

    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setEnabled);

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return enabled;
}

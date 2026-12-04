import { defineComponent } from 'vjsc/components';

import type { MenuActionItemProps } from './action-item';
import type { MenuItemIndicatorProps, MenuItemProps, MenuPopupProps, MenuProps, MenuTriggerProps } from './core';
import { MenuDataAttrs } from './data';

export default defineComponent({
  name: 'Menu',
  root: 'Root',
  parts: {
    Root: defineComponent<MenuProps>(),
    Trigger: defineComponent<MenuTriggerProps>(),
    Popup: defineComponent<MenuPopupProps>(),
    Content: defineComponent(),
    Group: defineComponent(),
    GroupLabel: defineComponent(),
    Item: defineComponent<MenuItemProps>(),
    ItemIndicator: defineComponent<MenuItemIndicatorProps>(),
    RadioGroup: defineComponent(),
    RadioItem: defineComponent<MenuItemProps>(),
    Separator: defineComponent(),
    CheckboxItem: defineComponent<MenuItemProps>(),
    ActionItem: defineComponent<MenuActionItemProps>(),
  },
  dataAttrs: MenuDataAttrs,
});

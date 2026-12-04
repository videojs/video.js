import { defineComponent } from 'vjsc/components';

import type { MenuActionItemProps } from '../menu/action-item';
import type { MenuItemIndicatorProps, MenuItemProps, MenuPopupProps } from '../menu/core';
import { MenuDataAttrs } from '../menu/data';
import type { ContextMenuProps } from './core';

export default defineComponent({
  name: 'ContextMenu',
  root: 'Root',
  parts: {
    Root: defineComponent<ContextMenuProps>(),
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

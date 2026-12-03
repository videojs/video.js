import { defineComponent } from 'vjsc/components';

import type { MenuItemIndicatorProps, MenuItemProps, MenuLinkItemProps, MenuPopupProps } from '../menu/core';
import { MenuDataAttrs } from '../menu/data';
import type { ContextMenuActionItemProps } from './action-item';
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
    ActionItem: defineComponent<ContextMenuActionItemProps>(),
    LinkItem: defineComponent<MenuLinkItemProps>(),
    Version: defineComponent(),
  },
  dataAttrs: MenuDataAttrs,
});

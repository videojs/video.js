// Registers the container and all live video UI custom
// elements without creating a skin element. Use this entry when building an
// ejected (light DOM) player layout for live HLS / DASH streams.

import { I18nProviderElement } from '../../i18n/provider-element';
import { safeDefine } from '../../registration/safe-define';
import {
  defineContextMenu,
  defineControls,
  defineErrorDialog,
  defineInputIndicators,
  defineMenu,
  defineSliders,
  defineTime,
  defineTooltip,
} from '../../registration/ui-compounds';
import { AirPlayButtonElement } from '../../ui/airplay-button/element';
import { BufferingIndicatorElement } from '../../ui/buffering-indicator/element';
import { CaptionsButtonElement } from '../../ui/captions-button/element';
import { CaptionsRadioGroupElement } from '../../ui/captions-radio-group/element';
import { CastButtonElement } from '../../ui/cast-button/element';
import { ContainerElement } from '../../ui/container/element';
import { FullscreenButtonElement } from '../../ui/fullscreen-button/element';
import { GestureElement } from '../../ui/gesture/element';
import { HotkeyElement } from '../../ui/hotkey/element';
import { LiveButtonElement } from '../../ui/live-button/element';
import { LoopButtonElement } from '../../ui/loop-button/element';
import { MuteButtonElement } from '../../ui/mute-button/element';
import { PiPButtonElement } from '../../ui/pip-button/element';
import { PlayButtonElement } from '../../ui/play-button/element';
import { PopoverElement } from '../../ui/popover/element';
import { PosterElement } from '../../ui/poster/element';
import { ShowControlsButtonElement } from '../../ui/show-controls-button/element';
import { StatsButtonElement } from '../../ui/stats-button/element';
import { StatsPanelElement } from '../../ui/stats-panel/element';
import { StatsCopyElement } from '../../ui/stats/copy';
import { StatsDiagnosticsElement } from '../../ui/stats/diagnostics';
import { StatsGraphElement } from '../../ui/stats/graph';
import { StatsItemElement } from '../../ui/stats/item';
import { StatsLabelElement } from '../../ui/stats/label';
import { StatsValueElement } from '../../ui/stats/value';
import { TextElement } from '../../ui/text/element';
import { VideoJsVersionElement } from '../../ui/videojs-version/element';
// ── Registration (providers / parents first) ────────────────────────────

safeDefine(ContainerElement);
safeDefine(I18nProviderElement);

// Compound groups.
defineControls();
defineErrorDialog();
defineInputIndicators();
defineSliders();
defineTime();
defineMenu();
defineContextMenu();
defineTooltip();

// Standalone elements.
safeDefine(AirPlayButtonElement);
safeDefine(BufferingIndicatorElement);
safeDefine(CaptionsButtonElement);
safeDefine(CaptionsRadioGroupElement);
safeDefine(CastButtonElement);
safeDefine(FullscreenButtonElement);
safeDefine(GestureElement);
safeDefine(HotkeyElement);
safeDefine(LiveButtonElement);
safeDefine(MuteButtonElement);
safeDefine(PiPButtonElement);
safeDefine(PlayButtonElement);
safeDefine(PopoverElement);
safeDefine(PosterElement);
safeDefine(TextElement);
safeDefine(ShowControlsButtonElement);
safeDefine(StatsButtonElement);
safeDefine(StatsPanelElement);
safeDefine(StatsItemElement);
safeDefine(StatsLabelElement);
safeDefine(StatsValueElement);
safeDefine(StatsGraphElement);
safeDefine(StatsCopyElement);
safeDefine(StatsDiagnosticsElement);
safeDefine(LoopButtonElement);
safeDefine(VideoJsVersionElement);

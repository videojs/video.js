import { isCaptionOrSubtitleTrack } from '@videojs/utils/dom';

/** Whether any captions or subtitles track is available to show. */
export function hasCaptionTracks(textTrack: { textTrackList?: readonly { kind: string }[] | undefined }): boolean {
  return (textTrack.textTrackList ?? []).some(isCaptionOrSubtitleTrack);
}

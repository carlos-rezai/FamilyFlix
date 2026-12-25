/** How long a **Backdrop clip** runs, in seconds. */
export const CLIP_SECONDS = 10;

/** How much of a clip's end fades into its start, so that it loops. */
export const CLIP_FADE_SECONDS = 1;

/** The widest a clip is written; a narrower video keeps its own width. */
const CLIP_WIDTH = 1280;

const CLIP_FRAMES_PER_SECOND = 24;

/**
 * The filter graph: the picture read once and split, the clip starting one
 * fade in and ending on the fade it skipped, so its last picture is the one
 * just before its first. The format is set again after the fade: `xfade`
 * answers 4:4:4, which a hardware decoder can't read.
 */
const CLIP_GRAPH = [
  `[0:V:0]fps=${CLIP_FRAMES_PER_SECOND},scale='min(${CLIP_WIDTH},iw)':-2,format=yuv420p,setsar=1,split[a][b]`,
  `[a]trim=start=${CLIP_FADE_SECONDS},setpts=PTS-STARTPTS[body]`,
  `[b]trim=end=${CLIP_FADE_SECONDS},setpts=PTS-STARTPTS[head]`,
  `[body][head]xfade=transition=fade:duration=${CLIP_FADE_SECONDS}:offset=${CLIP_SECONDS - CLIP_FADE_SECONDS},format=yuv420p[v]`,
].join(';');

/**
 * The argv one **Backdrop clip** is cut with, `atSeconds` into `file`, beside
 * `frameArgs`: input seeking, no audio and no subtitles, and always the
 * software encoder on two threads, which leaves the hardware one to a film
 * being played. The MP4 is fragmented because an ordinary one is finished by
 * seeking back, which stdout cannot do.
 */
export function clipArgs(file: string, atSeconds: number): string[] {
  return [
    '-hide_banner',
    '-loglevel',
    'error',
    '-ss',
    String(atSeconds),
    '-t',
    String(CLIP_SECONDS + CLIP_FADE_SECONDS),
    '-i',
    file,
    '-an',
    '-sn',
    '-filter_complex',
    CLIP_GRAPH,
    '-map',
    '[v]',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '26',
    '-threads',
    '2',
    '-movflags',
    'frag_keyframe+empty_moov+default_base_moof',
    '-f',
    'mp4',
    'pipe:1',
  ];
}

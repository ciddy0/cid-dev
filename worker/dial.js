export const RETRY = 30;
export const MUTE = 8;
export const QUIET = 30;
const OPEN = 1;

// Whether to ring a feed up. Some of Metro's servers pick up and then never say a word, so one
// that hasn't spoken MUTE seconds after the dial, or not for QUIET since it last did, is redialled.
export function due({ socket, tried, heard }, now) {
  if (!(socket?.readyState <= OPEN)) return now - tried >= RETRY;
  return heard ? now - heard >= QUIET : now - tried >= MUTE;
}

export const AGAIN = 3;
export const MUTE = 8;
export const QUIET = 30;
export const RETRY = 30;
export const MANY = 16;
const OPEN = 1;

// Whether to ring a feed up. About half of Metro's servers pick up and then never say a word, so
// until a call (`socket`) talks there is another every AGAIN seconds, and each is given MUTE.
// After MANY with no luck they slow down to one every RETRY.
export function due({ socket, tried, calls, heard }, now) {
  if (socket?.readyState <= OPEN && now - heard < QUIET) return false;
  return now - tried >= (calls < MANY ? AGAIN : RETRY);
}

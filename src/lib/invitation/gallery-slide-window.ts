/**
 * Indexes to mount for a slideshow. The current slide plus one neighbour on
 * each side, wrapping around. Distant slides stay unmounted so a long gallery
 * does not download every image and video.
 */
export function gallerySlideWindow(length: number, index: number, radius = 1): number[] {
  if (length <= 0) return [];
  const span = Math.max(0, Math.floor(radius));
  const current = ((Math.floor(index) % length) + length) % length;
  const keep = new Set<number>();
  for (let delta = -span; delta <= span; delta++) {
    keep.add((current + delta + length) % length);
  }
  return [...keep].sort((a, b) => a - b);
}

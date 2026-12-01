export const VIDEO_EXTENSIONS = /\.(mp4|webm|mov|avi|mkv|m4v|ogg)(\?.*)?$/i;

export type PostMediaItem = string;

/**
 * Collects every media URL a post exposes, regardless of where the backend
 * stored it (posts.media_urls, posts.images, posts.videos, or the entity
 * album referenced via posts.entityData.media_urls).
 *
 * Deduplicates entries and preserves order. Non-string entries are skipped.
 */
export function getPostMedia(post: any): PostMediaItem[] {
  if (!post || typeof post !== 'object') return [];

  const seen = new Set<string>();
  const result: PostMediaItem[] = [];

  const push = (item: any) => {
    if (typeof item !== 'string' || !item) return;
    if (seen.has(item)) return;
    seen.add(item);
    result.push(item);
  };

  // Prefer the entity album (projects/activities/resources) when present.
  const entityMedia = post?.entityData?.media_urls;
  if (Array.isArray(entityMedia)) {
    for (const item of entityMedia) push(item);
  }

  // Fall back to the post's own media fields for standalone posts.
  for (const list of [post.media_urls, post.images, post.videos, post.media]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) push(item);
  }

  return result;
}

export function getPostCoverImage(post: any): string {
  if (!post) return '';
  const cover = post?.entityData?.cover_image_url;
  if (typeof cover === 'string' && cover) return cover;
  const media = getPostMedia(post);
  return media[0] || '';
}

export function isVideoUrl(url: any): boolean {
  return typeof url === 'string' && VIDEO_EXTENSIONS.test(url);
}
// Types and interfaces related to the social media queue system.
export type SocialPlatform =
  | "facebook"
  | "x"
  | "linkedin"
  | "youtube_short"
  | "youtube_community"
  | "reddit";
// Status of a social media queue item.
export type QueueStatus =
  | "pending_review"
  | "approved"
  | "publishing"
  | "published"
  | "failed"
  | "rejected";
// Delivery mode of a social media queue item.
export type DeliveryMode = "api_auto" | "manual_copy_card";
// Audit information for a social media post.
export interface PostAudit 
{
  grounded_in_source: boolean;
  hallucination_risk: "low" | "medium" | "high";
  requires_manual_review: boolean;
  notes: string;
}
// Payload for a social media post.
export interface SocialPostPayload 
{
  topic_summary: string;
  source_excerpt?: string;
  hook: string;
  segments: string[];
  hashtags: string[];
  char_count: number;
  audit: PostAudit;
}
// Metadata specific to the social media platform for a post.
export interface PlatformMeta 
{
  // Reddit
  subreddit?: string;
  flair_id?: string;
  kind?: "self" | "link" | "image";
  title?: string;
  // YouTube
  privacy_status?: "public" | "unlisted" | "private";
  category_id?: string;
  tags?: string[];
  // Facebook
  page_id?: string;
  post_type?: "feed" | "photo" | "reel";
}
// A social media queue item representing a post to be published.
export interface SocialQueueItem 
{
  id: string;
  artifact_id: string;
  platform: SocialPlatform;
  idempotency_key: string;
  payload: SocialPostPayload;
  media_path: string | null;
  alt_text: string | null;
  status: QueueStatus;
  scheduled_for: string; // ISO 8601 timestamp
  published_at: string | null;
  platform_post_id: string | null;
  crm_source_ref: string | null;
  delivery_mode: DeliveryMode;
  platform_meta: PlatformMeta;
  retry_count: number;
  last_error: string | null;
  created_at: string;
}
// Character limits for each social media platform.
export const PLATFORM_CHAR_LIMITS: Record<SocialPlatform, number> = 
{
  x: 280,
  youtube_community: 1000,
  linkedin: 3000,
  youtube_short: 5000,
  reddit: 40000,
  facebook: 63206,
};
// Default character limit for platforms not explicitly listed.
export const DEFAULT_PLATFORM_CHAR_LIMIT = 280;
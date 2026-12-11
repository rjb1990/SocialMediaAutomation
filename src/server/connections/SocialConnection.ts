import type { SocialPostPayload } from "../../types/socialQueue.js";

export type SocialProvider = "facebook" | "instagram" | "linkedin" | "reddit" | "x" | "youtube";

export interface ConnectionConfig 
{
  // Configuration for connecting to a social media account, including account ID and credential reference.
  accountId: string;
  credentialRef: string;
}

export interface ConnectionStatus 
{
  // Status of the connection to a social media account, including provider, account ID, and connection state.
  provider: SocialProvider;
  accountId: string;
  connected: boolean;
  message?: string;
}

export interface PublishRequest 
{
  // Request to publish a social media post, including provider, account ID, payload, and idempotency key.
  provider: SocialProvider;
  accountId: string;
  payload: SocialPostPayload;
  idempotencyKey: string;
}

export interface PublishResult 
{
  // Result of publishing a social media post, including provider, post ID, and publication timestamp.
  provider: SocialProvider;
  postId: string;
  publishedAt: string;
}

export interface SocialConnection 
{
  // Interface for a social media connection, including methods to connect, get status, and publish posts.
  connect(): Promise<void>;
  getStatus(): Promise<ConnectionStatus>;
  publish(request: PublishRequest): Promise<PublishResult>;
}

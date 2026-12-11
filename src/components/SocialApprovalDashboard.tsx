import React, { useCallback, useEffect, useState } from "react";
import 
{
  // Social media queue related types and constants
  PLATFORM_CHAR_LIMITS,
  PlatformMeta,
  QueueStatus,
  SocialPlatform,
  SocialQueueItem,
} from "../types/socialQueue";

const PLATFORM_LABELS: Record<SocialPlatform, string> = 
{
  // Human-readable labels for each social media platform.
  facebook: "Facebook Page",
  x: "X (Twitter)",
  linkedin: "LinkedIn",
  youtube_short: "YouTube Short",
  youtube_community: "YouTube Community",
  reddit: "Reddit",
};

function toLocalDateTimeInput(isoString: string): string 
{
  // Converts an ISO 8601 string to a local date-time input value compatible with <input type="datetime-local">.
  const date = new Date(isoString);
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export const SocialApprovalDashboard: React.FC = () => 
{
  // State for the social queue items and filters.
  const [items, setItems] = useState<SocialQueueItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<QueueStatus | "all">("pending_review");
  const [platformFilter, setPlatformFilter] = useState<SocialPlatform | "all">("all");
  const [loading, setLoading] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const fetchQueue = useCallback(async () => 
  {
    // Fetch the social queue items from the API based on the current filters.
    setLoading(true);
    setErrorBanner(null);
    try 
    {
      // Construct the query parameters for the API request based on the current filters.
      const params = new URLSearchParams({
        status: statusFilter,
        platform: platformFilter,
      });
      const res = await fetch(`/api/social-queue?${params.toString()}`);
      if (!res.ok) throw new Error(`Failed to fetch queue (${res.status})`);
      const data = await res.json();
      setItems(data.items);
      // Update the state with the fetched items.
    } catch (err) {

      setErrorBanner(err instanceof Error ? err.message : "Unknown error loading queue");
    } finally {
      // Reset the loading state after the fetch attempt.
      setLoading(false);
    }
    // End of fetchQueue callback.
  }, [statusFilter, platformFilter]);

  useEffect(() => 
  {
    // Fetch the queue whenever the component mounts or the fetchQueue callback changes.
    fetchQueue();
  }, [fetchQueue]);

  const handleItemUpdated = (updated: SocialQueueItem) => 
  {
    // Update the items state with the updated item, applying the current status filter.
    setItems((prev) =>
      prev
        .map((item) => (item.id === updated.id ? updated : item))
        .filter((item) => statusFilter === "all" || item.status === statusFilter)
    );
  };

    // Render the social approval dashboard UI.
    // Return the JSX for the component.
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <header className="max-w-6xl mx-auto mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Social Approval & Queue Control</h1>
          <p className="text-sm text-slate-400">
            Local Qwen 27B drafts • Pass-2 verified • Human-gated dispatch
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as QueueStatus | "all")}
            className="bg-slate-900 border border-slate-700 rounded-md px-3 py-1.5 text-sm"
          >
            <option value="pending_review">Pending Review</option>
            <option value="approved">Approved / Scheduled</option>
            <option value="failed">Failed</option>
            <option value="published">Published</option>
            <option value="rejected">Rejected</option>
            <option value="all">All Statuses</option>
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as SocialPlatform | "all")}
            className="bg-slate-900 border border-slate-700 rounded-md px-3 py-1.5 text-sm"
          >
            <option value="all">All Platforms</option>
            {Object.entries(PLATFORM_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <button
            onClick={fetchQueue}
            className="bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md px-3 py-1.5 text-sm font-medium"
          >
            Refresh
          </button>
        </div>
      </header>

      {errorBanner && (
        <div className="max-w-6xl mx-auto mb-4 p-3 rounded-md bg-red-950/70 border border-red-700 text-red-200 text-sm">
          {errorBanner}
        </div>
      )}

      <main className="max-w-6xl mx-auto space-y-5">
        {loading ? (
          <p className="text-slate-400 text-sm">Loading queue items...</p>
        ) : items.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-slate-800 rounded-lg text-slate-400">
            No posts match the current filter.
          </div>
        ) : (
          items.map((item) => (
            <QueueItemCard
              key={item.id}
              item={item}
              onUpdated={handleItemUpdated}
              onError={setErrorBanner}
            />
          ))
        )}
      </main>
    </div>
  );
};

interface QueueItemCardProps 
{
  // Props for the QueueItemCard component.
  item: SocialQueueItem;
  onUpdated: (updated: SocialQueueItem) => void;
  onError: (msg: string | null) => void;
}

const QueueItemCard: React.FC<QueueItemCardProps> = ({ item, onUpdated, onError }) => 
{
  // State and logic for the QueueItemCard component.
  const [segments, setSegments] = useState<string[]>(item.payload.segments);
  const [hashtagsText, setHashtagsText] = useState<string>(item.payload.hashtags.join(" "));
  const [altText, setAltText] = useState<string>(item.alt_text ?? "");
  const [scheduledLocal, setScheduledLocal] = useState<string>(
    toLocalDateTimeInput(item.scheduled_for)
  );
  const [meta, setMeta] = useState<PlatformMeta>(item.platform_meta ?? {});
  const [feedback, setFeedback] = useState<string>("");
  const [showRegenInput, setShowRegenInput] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  const limit = PLATFORM_CHAR_LIMITS[item.platform];
  const isReadOnly = item.status === "publishing" || item.status === "published";
  const hasOverLimit = segments.some((s) => s.length > limit);

  const parseHashtags = (): string[] =>
    hashtagsText
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith("#") ? t : `#${t}`));

  const saveEdits = async (): Promise<SocialQueueItem | null> => {
    const res = await fetch(`/api/social-queue/${item.id}`, 
    {
      // Send a PATCH request to update the social queue item with the edited fields.
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        segments,
        hashtags: parseHashtags(),
        alt_text: altText.trim() || null,
        scheduled_for: new Date(scheduledLocal).toISOString(),
        platform_meta: meta,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? "Failed to save edits");
    }
    return data.item as SocialQueueItem;
  };

  const handleSaveAndApprove = async () => 
  {
    // Handle saving edits and approving the social queue item.
    // Set the component to busy state and clear any previous errors.
    setBusy(true);
    onError(null);
    try {
      const saved = await saveEdits();
      if (!saved) return;

      const res = await fetch(`/api/social-queue/${item.id}/approve`, 
      {
        // Send a POST request to approve the social queue item.
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduled_for: new Date(scheduledLocal).toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Approval failed");
      onUpdated(data.item);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Error approving post");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOnly = async () => {
    setBusy(true);
    onError(null);
    try {
      const saved = await saveEdits();
      if (saved) onUpdated(saved);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Error saving draft");
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(`/api/social-queue/${item.id}/reject`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Reject failed");
      onUpdated(data.item);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Error rejecting post");
    } finally {
      setBusy(false);
    }
  };

  const handleCopyAndMarkPublished = async () => {
    const fullText = `${segments.join("\n\n")}\n\n${parseHashtags().join(" ")}`.trim();
    await navigator.clipboard.writeText(fullText);

    setBusy(true);
    try {
      const res = await fetch(`/api/social-queue/${item.id}/mark-copied`, { method: "POST" });
      const data = await res.json();
      if (res.ok) onUpdated(data.item);
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    if (!feedback.trim()) return;
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(`/api/social-queue/${item.id}/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Regeneration failed");
      const updated: SocialQueueItem = data.item;
      setSegments(updated.payload.segments);
      setHashtagsText(updated.payload.hashtags.join(" "));
      setShowRegenInput(false);
      setFeedback("");
      onUpdated(updated);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Error regenerating draft");
    } finally {
      setBusy(false);
    }
  };

  const riskColors = {
    low: "bg-emerald-950 text-emerald-300 border-emerald-700",
    medium: "bg-amber-950 text-amber-300 border-amber-700",
    high: "bg-red-950 text-red-300 border-red-700",
  };

  return (
    <article className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
      {/* Top Metadata Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-indigo-950 text-indigo-300 border border-indigo-700">
            {PLATFORM_LABELS[item.platform]}
          </span>
          <span className="px-2 py-0.5 rounded text-xs bg-slate-800 text-slate-300">
            {item.delivery_mode === "manual_copy_card" ? "Manual Copy Card" : "API Auto-Publish"}
          </span>
          <span
            className={`px-2 py-0.5 rounded text-xs border ${
              riskColors[item.payload.audit.hallucination_risk]
            }`}
          >
            Audit Risk: {item.payload.audit.hallucination_risk.toUpperCase()}
          </span>
          {item.crm_source_ref && (
            <span className="px-2 py-0.5 rounded text-xs bg-cyan-950 text-cyan-300 border border-cyan-800">
              CRM: {item.crm_source_ref}
            </span>
          )}
        </div>

        <span className="text-xs text-slate-400 font-mono">Artifact: {item.artifact_id}</span>
      </div>

      {/* Grounding Summary & Audit Notes */}
      <div className="mb-4 p-3 rounded-lg bg-slate-950/70 border border-slate-800/80 text-xs text-slate-300 space-y-1">
        <div>
          <span className="font-semibold text-slate-200">Source Summary: </span>
          {item.payload.topic_summary}
        </div>
        {item.payload.audit.notes && (
          <div className="text-amber-300/90">
            <span className="font-semibold">Pass-2 Critic Note: </span>
            {item.payload.audit.notes}
          </div>
        )}
        {item.last_error && (
          <div className="text-red-400">
            <span className="font-semibold">Last Dispatch Error: </span>
            {item.last_error}
          </div>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left 2 Columns: Copy Segments & Platform Metadata */}
        <div className="lg:col-span-2 space-y-4">
          {segments.map((segment, idx) => {
            const count = segment.length;
            const ratio = Math.min(100, Math.round((count / limit) * 100));
            const over = count > limit;

            return (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>{segments.length > 1 ? `Thread Segment ${idx + 1}` : "Post Copy"}</span>
                  <span className={over ? "text-red-400 font-semibold" : ""}>
                    {count} / {limit} chars
                  </span>
                </div>
                <textarea
                  rows={item.platform === "linkedin" ? 7 : 4}
                  disabled={isReadOnly}
                  value={segment}
                  onChange={(e) => {
                    const copy = [...segments];
                    copy[idx] = e.target.value;
                    setSegments(copy);
                  }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
                <div className="h-1 w-full bg-slate-800 rounded overflow-hidden">
                  <div
                    className={`h-full ${over ? "bg-red-500" : "bg-indigo-500"}`}
                    style={{ width: `${ratio}%` }}
                  />
                </div>
              </div>
            );
          })}

          {/* Hashtags */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Hashtags (space-separated)</label>
            <input
              type="text"
              disabled={isReadOnly}
              value={hashtagsText}
              onChange={(e) => setHashtagsText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>

          {/* Platform-Specific Metadata Fields */}
          {item.platform === "reddit" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-950 border border-slate-800">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Subreddit (no r/)</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={meta.subreddit ?? ""}
                  onChange={(e) => setMeta({ ...meta, subreddit: e.target.value })}
                  placeholder="selfhosted"
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Post Title</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={meta.title ?? ""}
                  onChange={(e) => setMeta({ ...meta, title: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Flair ID (optional)</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={meta.flair_id ?? ""}
                  onChange={(e) => setMeta({ ...meta, flair_id: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-sm"
                />
              </div>
            </div>
          )}

          {item.platform === "youtube_short" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-slate-950 border border-slate-800">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Video Title</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={meta.title ?? ""}
                  onChange={(e) => setMeta({ ...meta, title: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Visibility</label>
                <select
                  disabled={isReadOnly}
                  value={meta.privacy_status ?? "public"}
                  onChange={(e) =>
                    setMeta({
                      ...meta,
                      privacy_status: e.target.value as PlatformMeta["privacy_status"],
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-sm"
                >
                  <option value="public">Public</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Media Preview, Alt Text & Scheduling Controls */}
        <div className="space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            {item.media_path ? (
              <div className="rounded-lg overflow-hidden border border-slate-800 bg-slate-950">
                <img
                  src={`/api/media?path=${encodeURIComponent(item.media_path)}`}
                  alt={altText || "Attached social preview"}
                  className="w-full h-44 object-cover"
                />
                <div className="p-2">
                  <label className="block text-xs text-slate-400 mb-1">Accessibility Alt-Text</label>
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={altText}
                    onChange={(e) => setAltText(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="h-28 rounded-lg border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-500">
                Text-only post (no media attached)
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">Scheduled Dispatch Time</label>
              <input
                type="datetime-local"
                disabled={isReadOnly}
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          {/* Action Buttons */}
          {!isReadOnly && (
            <div className="space-y-2 pt-3 border-t border-slate-800">
              {item.delivery_mode === "manual_copy_card" ? (
                <button
                  disabled={busy || hasOverLimit}
                  onClick={handleCopyAndMarkPublished}
                  className="w-full bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-medium py-2 px-3 rounded-lg text-sm"
                >
                  Copy Text & Mark Posted
                </button>
              ) : (
                <button
                  disabled={busy || hasOverLimit}
                  onClick={handleSaveAndApprove}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium py-2 px-3 rounded-lg text-sm"
                >
                  Approve & Schedule
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  disabled={busy}
                  onClick={handleSaveOnly}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 py-1.5 px-2 rounded-lg text-xs font-medium"
                >
                  Save Draft
                </button>
                <button
                  disabled={busy}
                  onClick={() => setShowRegenInput((v) => !v)}
                  className="bg-indigo-950 hover:bg-indigo-900 text-indigo-200 border border-indigo-800 py-1.5 px-2 rounded-lg text-xs font-medium"
                >
                  Revise (AI)
                </button>
                <button
                  disabled={busy}
                  onClick={handleReject}
                  className="bg-red-950 hover:bg-red-900 text-red-200 border border-red-800 py-1.5 px-2 rounded-lg text-xs font-medium"
                >
                  Reject
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inline Qwen 27B Regeneration Drawer */}
      {showRegenInput && (
        <div className="mt-4 pt-4 border-t border-slate-800 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="e.g., Make the opening hook shorter and focus on local inference latency..."
            className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm"
          />
          <button
            disabled={busy || !feedback.trim()}
            onClick={handleRegenerate}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium"
          >
            Run Qwen 27B Revision
          </button>
        </div>
      )}
    </article>
  );
};
import { FastifyInstance, FastifyPluginAsync } from "fastify";
import { Pool } from "pg";
import { z } from "zod";
import { PLATFORM_CHAR_LIMITS, SocialPlatform, SocialQueueItem } from "../../types/socialQueue.js";

interface PluginOptions 
{
  //database connection pool for querying the social queue
  pool: Pool;
  regenerateDraftWithQwen?: (
    item: SocialQueueItem,
    feedback: string
  ) => Promise<SocialQueueItem["payload"]>;
}

const listQuerySchema = z.object(
  {
    //status filter for the social queue items
  status: z
    .enum(["pending_review", "approved", "publishing", "published", "failed", "rejected", "all"])
    .default("pending_review"),
  platform: z
    .enum(["facebook", "x", "linkedin", "youtube_short", "youtube_community", "reddit", "all"])
    .default("all"),
});

const patchBodySchema = z.object(
  {
    //fields that can be updated for a social queue item
  segments: z.array(z.string().min(1)).min(1).max(10).optional(),
  hashtags: z.array(z.string().regex(/^#[A-Za-z0-9_]+$/)).max(10).optional(),
  alt_text: z.string().max(300).nullable().optional(),
  scheduled_for: z.string().datetime().optional(),
  platform_meta: z.record(z.string(), z.unknown()).optional(),
});

const approveBodySchema = z.object(
  { 
    //fields required for approving a social queue item
  scheduled_for: z.string().datetime().optional(),
});

const regenerateBodySchema = z.object(
  {
    //feedback required for regenerating a social queue item
  feedback: z.string().min(3).max(1000),
});

export const socialQueueRoutes: FastifyPluginAsync<PluginOptions> = async (
  fastify: FastifyInstance,
  opts
) => 
  {
    //extract the database connection pool and optional regenerate function from the plugin options
  const { pool, regenerateDraftWithQwen } = opts;

  // 1. List queue items filtered by status & platform
  fastify.get("/api/social-queue", async (request, reply) => 
    {
      //parse and validate the query parameters for listing social queue items
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid query parameters", details: parsed.error.flatten() 
      });
    }

    const { status, platform } = parsed.data;
    const conditions: string[] = [];
    const values: unknown[] = [];
      //apply status filter if not "all"
    if (status !== "all") 
    {
      //add the status to the query values and conditions for the SQL query
      values.push(status);
      conditions.push(`status = $${values.length}`);
    }
    if (platform !== "all") 
    {
      //add the platform to the query values and conditions for the SQL query
      values.push(platform);
      conditions.push(`platform = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const sql = `
      SELECT *
      FROM social_queue
      ${whereClause}
      ORDER BY scheduled_for ASC, created_at DESC
      LIMIT 100
    `;
    //execute the SQL query to fetch the filtered social queue items

    const { rows } = await pool.query<SocialQueueItem>(sql, values);
    return { items: rows };
  });
  // 1. End of list queue items route

  // 2. Edit draft segments, hashtags, metadata, alt_text, or schedule time
  fastify.patch<{ Params: { id: string } }>("/api/social-queue/:id", async (request, reply) => {
    const parsed = patchBodySchema.safeParse(request.body);
    if (!parsed.success) 
    {
      //return a 400 response if the update payload is invalid
      return reply.code(400).send({ error: "Invalid update payload", details: parsed.error.flatten() });
    }

    const { id } = request.params;
    const existingRes = await pool.query<SocialQueueItem>(
      `SELECT * FROM social_queue WHERE id = $1`,
      [id]
    );
    //check if the queue item exists in the database

    if (existingRes.rowCount === 0) 
    {
      //return a 404 response if the queue item does not exist
      return reply.code(404).send({ error: "Queue item not found" });
    }

    const item = existingRes.rows[0];
    if (item.status === "publishing" || item.status === "published") 
    {
      //return a 409 response if the item is in a non-editable state
      return reply.code(409).send({ error: `Cannot modify item in '${item.status}' state` });
    }

    const updates = parsed.data;
    const nextSegments = updates.segments ?? item.payload.segments;
    const nextHashtags = updates.hashtags ?? item.payload.hashtags;
    const totalChars = nextSegments.join("\n").length;

    const nextPayload = 
    {
      //merge existing payload with updates while preserving unchanged fields
      ...item.payload,
      hook: nextSegments[0]?.split("\n")[0] ?? item.payload.hook,
      segments: nextSegments,
      hashtags: nextHashtags,
      char_count: totalChars,
    };

    const nextMeta = updates.platform_meta
      ? { ...item.platform_meta, ...updates.platform_meta }
      : item.platform_meta;

    const nextAltText = updates.alt_text !== undefined ? updates.alt_text : item.alt_text;
    const nextSchedule = updates.scheduled_for ?? item.scheduled_for;

    const { rows } = await pool.query<SocialQueueItem>(
      `
      UPDATE social_queue
      SET payload = $1::jsonb,
          platform_meta = $2::jsonb,
          alt_text = $3,
          scheduled_for = $4
      WHERE id = $5
      RETURNING *
      `,
      [JSON.stringify(nextPayload), JSON.stringify(nextMeta), nextAltText, nextSchedule, id]
    );

    return { item: rows[0] };
  });

  // 3. Approve & schedule item (enforces platform character limits)
  fastify.post<{ Params: { id: string } }>("/api/social-queue/:id/approve", async (request, reply) => {
    const parsed = approveBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) 
    {
      //return a 400 response if the schedule timestamp is invalid
      return reply.code(400).send({ error: "Invalid schedule timestamp" });
    }

    const { id } = request.params;
    const existingRes = await pool.query<SocialQueueItem>(
      `SELECT * FROM social_queue WHERE id = $1`,
      [id]
    );

    if (existingRes.rowCount === 0) 
    {
      //return a 404 response if the queue item does not exist
      return reply.code(404).send({ error: "Queue item not found" });
    }

    const item = existingRes.rows[0];
    const limit = PLATFORM_CHAR_LIMITS[item.platform as SocialPlatform];
    const overLimitSegment = item.payload.segments.find((seg: string) => seg.length > limit);

    if (overLimitSegment) 
    {
      //return a 422 response if any segment exceeds the platform character limit
      return reply.code(422).send({
        error: `Segment exceeds ${item.platform} limit of ${limit} characters (${overLimitSegment.length} chars).`,
      });
    }

    if (item.platform === "reddit" && !item.platform_meta?.subreddit) 
    {
      //return a 422 response if the Reddit post does not have a target subreddit
      return reply.code(422).send({ error: "Reddit posts require a target subreddit before approval." });
    }

    const finalSchedule = parsed.data.scheduled_for ?? item.scheduled_for;

    const { rows } = await pool.query<SocialQueueItem>(
      `
      UPDATE social_queue
      SET status = 'approved',
          scheduled_for = $1,
          last_error = NULL
      WHERE id = $2
        AND status IN ('pending_review', 'failed', 'rejected')
      RETURNING *
      `,
      [finalSchedule, id]
    );

    if (rows.length === 0) 
    {
      //return a 409 response if the item cannot be approved from its current status
      return reply.code(409).send({ error: `Item cannot be approved from status '${item.status}'` });
    }

    return { item: rows[0] };
  });

  // 4. Reject draft
  fastify.post<{ Params: { id: string } }>("/api/social-queue/:id/reject", async (request, reply) => {
    const { id } = request.params;
    const { rows } = await pool.query<SocialQueueItem>(
      `
      UPDATE social_queue
      SET status = 'rejected'
      WHERE id = $1
        AND status NOT IN ('publishing', 'published')
      RETURNING *
      `,
      [id]
    );

    if (rows.length === 0) 
    {
      //return a 409 response if the item cannot be rejected from its current status
      return reply.code(409).send({ error: "Item not found or already published" });
    }

    return { item: rows[0] };
  });

  // 5. Mark manual copy-paste card (e.g., YouTube Community) as published
  fastify.post<{ Params: { id: string } }>("/api/social-queue/:id/mark-copied", async (request, reply) => {
    const { id } = request.params;
    const { rows } = await pool.query<SocialQueueItem>(
      `
      UPDATE social_queue
      SET status = 'published',
          published_at = NOW()
      WHERE id = $1
        AND delivery_mode = 'manual_copy_card'
      RETURNING *
      `,
      [id]
    );

    if (rows.length === 0) 
    {
      //return a 400 response if the item is not found or not a manual copy card
      return reply.code(400).send({ error: "Item not found or not a manual copy card" });
    }

    return { item: rows[0] };
  });

  // 6. Send reviewer feedback back to local Qwen 27B to revise the draft
  fastify.post<{ Params: { id: string } }>("/api/social-queue/:id/regenerate", async (request, reply) => {
    if (!regenerateDraftWithQwen) {
      return reply.code(501).send({ error: "Qwen regeneration hook not configured on server" });
    }

    const parsed = regenerateBodySchema.safeParse(request.body);
    if (!parsed.success) 
    {
      //return a 400 response if the feedback text is not provided
      return reply.code(400).send({ error: "Feedback text is required" });
    }

    const { id } = request.params;
    const existingRes = await pool.query<SocialQueueItem>(
      `SELECT * FROM social_queue WHERE id = $1`,
      [id]
    );

    if (existingRes.rowCount === 0) 
    {
      //return a 404 response if the queue item is not found
      return reply.code(404).send({ error: "Queue item not found" });
    }

    const item = existingRes.rows[0];
    const revisedPayload = await regenerateDraftWithQwen(item, parsed.data.feedback);
    //update the social queue item with the revised payload and set status to pending_review
    const { rows } = await pool.query<SocialQueueItem>(
      `
      UPDATE social_queue
      SET payload = $1::jsonb,
          status = 'pending_review'
      WHERE id = $2
      RETURNING *
      `,
      [JSON.stringify(revisedPayload), id]
    ); //return the updated item & its new status

    return { item: rows[0] };
  }); // end of regenerate route handler & social queue routes
};
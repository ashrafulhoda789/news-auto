import { schema } from '@news-ai/database';

export async function logJob(db, { jobType, sourceId = null, status, startedAt, finishedAt = null, itemsProcessed = 0, errorMessage = null, metadata = {} }) {
  const values = {
    jobType,
    sourceId,
    status,
    startedAt: startedAt || new Date().toISOString(),
    finishedAt,
    itemsProcessed,
    errorMessage: errorMessage ? String(errorMessage).slice(0, 1000) : null,
    metadata: JSON.stringify(metadata || {})
  };
  await db.insert(schema.jobLogs).values(values);
}

export async function logAiUsage(db, { provider, modelId, taskType, inputTokens = null, outputTokens = null, estimatedCost = null, status = 'success' }) {
  await db.insert(schema.aiUsageLogs).values({
    provider,
    modelId,
    taskType,
    inputTokens,
    outputTokens,
    estimatedCost: estimatedCost == null ? null : String(estimatedCost),
    status
  });
}

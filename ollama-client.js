// 🔗 OLLAMA-CLIENT.JS
// Ollama API integration with streaming, context tracking, and GPU awareness

import { OLLAMA_URL, MODEL_DEFAULTS } from './config.js';

// Cache for model metadata (context windows, etc)
// Prevents repeated API calls for the same model
const modelMetadataCache = new Map();

/**
 * Extract context window from model metadata response
 * Handles multiple Ollama response formats across different model types
 * @param {Object} data - Raw response from /api/show endpoint
 * @returns {number} Context window size in tokens
 */
function extractContextWindow(data) {
  // Try multiple known paths where Ollama stores context window info
  
  // Path 1: model_info -> architecture-specific key (e.g., qwen2.context_length)
  if (data.model_info) {
    // Common pattern: <arch>.context_length
    for (const [key, value] of Object.entries(data.model_info)) {
      if (key.includes('context_length') && typeof value === 'number') {
        return value;
      }
    }
  }
  
  // Path 2: parameters.num_ctx (used by some models)
  if (data.parameters?.num_ctx) {
    return data.parameters.num_ctx;
  }
  
  // Path 3: top-level context_length
  if (typeof data.context_length === 'number') {
    return data.context_length;
  }
  
  // Path 4: model_info.general.context_length (alternate nesting)
  if (data.model_info?.general?.context_length) {
    return data.model_info.general.context_length;
  }
  
  // Fallback
  return 4096;
}

/**
 * Fetch model metadata including context window size
 * Uses Ollama's /api/show endpoint
 * @param {string} modelName - Name of the model
 * @returns {Promise<Object>} Model metadata including contextWindow
 */
export async function fetchModelMetadata(modelName) {
  // Return cached data if available
  if (modelMetadataCache.has(modelName)) {
    return modelMetadataCache.get(modelName);
  }

  try {
    const res = await fetch(`${OLLAMA_URL}/api/show`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: modelName })
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    // Extract context window using defensive multi-path extraction
    const contextWindow = extractContextWindow(data);

    const metadata = {
      name: modelName,
      contextWindow,
      parameters: data.parameters || {},
      details: data.details || {},
      modelInfo: data.model_info || {}
    };

    // Cache the result
    modelMetadataCache.set(modelName, metadata);
    return metadata;
  } catch (err) {
    console.warn(`Failed to fetch metadata for ${modelName}:`, err);
    // Return safe default on failure
    return {
      name: modelName,
      contextWindow: 4096,
      parameters: {},
      details: {},
      modelInfo: {},
      error: err.message
    };
  }
}

/**
 * Fetch available models from Ollama
 * @returns {Promise<Array>} Array of model objects
 */
export async function fetchModels() {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.models || [];
  } catch (err) {
    console.error('Failed to load models:', err);
    return [];
  }
}

/**
 * Get the context window for the active model
 * Fetches from cache or API, never returns undefined
 * @param {string} model - Model name
 * @returns {Promise<number>} Context window size in tokens
 */
export async function getModelContextWindow(model) {
  const metadata = await fetchModelMetadata(model);
  return metadata.contextWindow;
}

/**
 * Stream a chat message from Ollama
 * @param {Object} params - Request parameters
 * @param {string} params.model - Model name
 * @param {Array} params.messages - Message history with {role, content}
 * @param {Object} params.options - Model options (temperature, etc)
 * @param {Function} params.onChunk - Callback for each streamed chunk
 * @param {Function} params.onDone - Callback when stream completes
 * @returns {Promise<Object>} Final response metadata {tokensUsed, contextUsage, etc}
 */
export async function streamChatMessage({ model, messages, options, onChunk, onDone }) {
  if (!model) throw new Error('Model not selected');
  if (!messages || messages.length === 0) throw new Error('No messages');

  let fullResponse = '';
  
  // Fetch actual context window for this model
  const contextWindow = await getModelContextWindow(model);
  
  let metadata = {
    tokensUsed: 0,
    contextUsage: { used: 0, available: 0, total: contextWindow },
    finishReason: null
  };

  try {
    const payload = {
      model,
      messages,
      stream: true,
      options: { ...MODEL_DEFAULTS, ...options }
    };

    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error(`Ollama returned ${res.status}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // Keep incomplete chunk

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const json = JSON.parse(line);

          // Accumulate response content
          if (json.message?.content) {
            fullResponse += json.message.content;
            if (onChunk) onChunk(fullResponse);
          }

          // 🧮 Extract context metrics from response
          if (json.eval_count !== undefined) {
            metadata.tokensUsed = json.eval_count;
            // Calculate remaining context based on actual context window
            metadata.contextUsage = {
              used: json.eval_count,
              available: Math.max(0, contextWindow - json.eval_count),
              total: contextWindow,
              percentUsed: Math.round((json.eval_count / contextWindow) * 100)
            };
          }

          if (json.done) {
            metadata.finishReason = json.stop_reason || 'complete';
            if (onDone) onDone(metadata);
            break;
          }
        } catch {
          // Skip malformed JSON lines
        }
      }
    }

    return { content: fullResponse, ...metadata };
  } catch (err) {
    console.error('Stream failed:', err);
    throw err;
  }
}

/**
 * Estimate token count for text (rough approximation)
 * In production, call Ollama's tokenization endpoint if available
 * @param {string} text - Text to estimate
 * @returns {number} Rough token count
 */
export function estimateTokens(text) {
  // Rough heuristic: ~4 characters per token
  return Math.ceil((text || '').length / 4);
}

/**
 * Calculate context window usage given messages and model
 * Automatically fetches actual context window for the model
 * @param {Array} messages - Message array
 * @param {string} model - Model name (optional, for fetching real context window)
 * @returns {Promise<Object>} {used, available, total, percentUsed}
 */
export async function calculateContextUsage(messages, model) {
  // Fetch actual context window if model provided, otherwise use default
  const contextWindow = model ? await getModelContextWindow(model) : 4096;

  const totalText = messages
    .map(m => m.content)
    .join('\n');
  const tokensUsed = estimateTokens(totalText);
  const available = Math.max(0, contextWindow - tokensUsed);
  const percentUsed = Math.round((tokensUsed / contextWindow) * 100);

  return {
    used: tokensUsed,
    available,
    total: contextWindow,
    percentUsed
  };
}

/**
 * Clear model metadata cache (useful for testing or manual refresh)
 * @param {string} modelName - Optional model name. If omitted, clears all cache
 */
export function clearModelMetadataCache(modelName) {
  if (modelName) {
    modelMetadataCache.delete(modelName);
  } else {
    modelMetadataCache.clear();
  }
}

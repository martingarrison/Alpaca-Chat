// 📊 CONTEXT-METER.JS
// Core calculation engine for context window monitoring and token estimation

import { OLLAMA_URL, MODEL_CONTEXT_DEFAULTS } from './config.js';

/**
 * Model context window defaults (fallback)
 * Used when Ollama doesn't return context info
 */
const FALLBACK_CONTEXTS = {
  'llama2': 4096,
  'llama2-uncensored': 4096,
  'mistral': 8192,
  'neural-chat': 4096,
  'dolphin-mixtral': 32768,
  'yi': 4096,
  'starling-lm': 4096,
  'openchat': 8192,
  'zephyr': 4096,
  'orca-mini': 4096,
  'default': 4096
};

/**
 * Fetch actual context window size from Ollama model info
 * Falls back to hardcoded defaults if unavailable
 * @param {string} modelName - Name of model
 * @returns {Promise<number>} Context window size in tokens
 */
export async function fetchModelContextWindow(modelName) {
  if (!modelName) return FALLBACK_CONTEXTS.default;

  try {
    // Try to fetch model details from Ollama
    const res = await fetch(`${OLLAMA_URL}/api/show`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: modelName })
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    // Check for context window in response
    // Ollama format: data.parameters contains "num_ctx 4096"
    if (data.parameters) {
      const match = data.parameters.match(/num_ctx\s+(\d+)/);
      if (match) {
        return parseInt(match[1], 10);
      }
    }

    // Fallback to hardcoded or default
    const basename = modelName.split(':')[0].toLowerCase();
    return FALLBACK_CONTEXTS[basename] || FALLBACK_CONTEXTS.default;
  } catch (err) {
    console.warn(`Could not fetch context for ${modelName}, using fallback:`, err);
    const basename = modelName.split(':')[0].toLowerCase();
    return FALLBACK_CONTEXTS[basename] || FALLBACK_CONTEXTS.default;
  }
}

/**
 * Estimate token count for text using client-side approximation
 * Heuristic: ~4 characters per token (typical for most LLMs)
 * @param {string} text - Text to estimate
 * @returns {number} Approximate token count
 */
export function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Calculate current context usage (chat history + system prompt)
 * This represents what has already been used
 * @param {Array} messages - Message array from appState.chatHistory
 * @param {string} systemPrompt - System prompt text
 * @param {number} modelContextSize - Total context window size
 * @returns {Object} {used, available, total, percentUsed, warning}
 */
export function calculateCurrentUsage(messages, systemPrompt, modelContextSize = 4096) {
  // System prompt
  let tokensUsed = systemPrompt ? estimateTokens(systemPrompt) : 0;

  // All messages in history
  if (messages && messages.length > 0) {
    const historyText = messages
      .map(m => m.content || '')
      .join('\n');
    tokensUsed += estimateTokens(historyText);
  }

  const available = Math.max(0, modelContextSize - tokensUsed);
  const percentUsed = Math.round((tokensUsed / modelContextSize) * 100);
  const warning = percentUsed >= 65;

  return {
    used: tokensUsed,
    available,
    total: modelContextSize,
    percentUsed,
    warning
  };
}

/**
 * Calculate pending usage (what WOULD be used if message is sent)
 * Includes: system prompt + chat history + staged file + pending message text
 * @param {Array} messages - Message array from appState.chatHistory
 * @param {string} systemPrompt - System prompt text
 * @param {Object|null} stagedFile - {name, content} or null
 * @param {string} pendingText - User's draft message (from textarea)
 * @param {number} modelContextSize - Total context window size
 * @returns {Object} {used, available, total, percentUsed, warning, wouldFit}
 */
export function calculatePendingUsage(
  messages,
  systemPrompt,
  stagedFile,
  pendingText,
  modelContextSize = 4096
) {
  // Start with current usage
  let tokensUsed = systemPrompt ? estimateTokens(systemPrompt) : 0;

  if (messages && messages.length > 0) {
    const historyText = messages
      .map(m => m.content || '')
      .join('\n');
    tokensUsed += estimateTokens(historyText);
  }

  // Add staged file if present
  if (stagedFile && stagedFile.content) {
    const fileBlock = `📄 [File: ${stagedFile.name}]\n\n${stagedFile.content}`;
    tokensUsed += estimateTokens(fileBlock);
  }

  // Add pending message text
  if (pendingText && pendingText.trim()) {
    tokensUsed += estimateTokens(pendingText);
  }

  const available = Math.max(0, modelContextSize - tokensUsed);
  const percentUsed = Math.round((tokensUsed / modelContextSize) * 100);
  const warning = percentUsed >= 65;
  const wouldFit = tokensUsed <= modelContextSize;

  return {
    used: tokensUsed,
    available,
    total: modelContextSize,
    percentUsed,
    warning,
    wouldFit
  };
}

/**
 * Get visual color for meter based on usage percentage
 * @param {number} percentUsed - Percentage of context used
 * @returns {string} CSS color class name
 */
export function getMeterColorClass(percentUsed) {
  if (percentUsed >= 85) return 'meter-critical';   // Red
  if (percentUsed >= 65) return 'meter-warning';    // Amber
  if (percentUsed >= 40) return 'meter-caution';    // Yellow
  return 'meter-safe';                              // Green
}

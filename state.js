// 🔄 STATE.JS
// Centralized reactive state management with subscriptions

import { LIMITS, GPU_DEFAULTS } from './config.js';

/**
 * Application state - single source of truth
 */
export const appState = {
  // Chat state
  chatHistory: [],
  isStreaming: false,
  currentAssistantBuffer: '',
  stagedFile: null, // { name, content } or null
  selectedModel: '',

  // Agent identities state
  agents: [],
  currentAgent: null,

  // Context window metrics
  contextMetrics: {
    used: 0,
    available: 4096,
    total: 4096,
    percentUsed: 0
  },

  // GPU configuration state
  gpuConfig: { ...GPU_DEFAULTS },

  // UI state
  isLoading: false,
  errorMessage: null,
  availableModels: []
};

/**
 * Subscribers: { path: [callback, callback, ...] }
 * Path examples: 'chatHistory', 'isStreaming', 'contextMetrics.percentUsed'
 */
const subscribers = {};

/**
 * Subscribe to state changes at a specific path
 * @param {string} path - Dot-notation path (e.g., 'chatHistory', 'contextMetrics.used')
 * @param {Function} callback - Called with new value when path changes
 * @returns {Function} Unsubscribe function
 */
export function subscribe(path, callback) {
  if (!subscribers[path]) {
    subscribers[path] = [];
  }
  subscribers[path].push(callback);

  // Return unsubscribe function
  return () => {
    const idx = subscribers[path].indexOf(callback);
    if (idx > -1) subscribers[path].splice(idx, 1);
  };
}

/**
 * Update state at a specific path and notify subscribers
 * @param {string} path - Dot-notation path (e.g., 'chatHistory', 'contextMetrics.used')
 * @param {*} value - New value
 */
export function setState(path, value) {
  const keys = path.split('.');
  let target = appState;

  // Navigate to the parent object
  for (let i = 0; i < keys.length - 1; i++) {
    if (!(keys[i] in target)) {
      target[keys[i]] = {};
    }
    target = target[keys[i]];
  }

  const lastKey = keys[keys.length - 1];
  const oldValue = target[lastKey];

  // Only update if value actually changed
  if (oldValue === value) return;

  target[lastKey] = value;

  // Notify subscribers for this exact path
  if (subscribers[path]) {
    subscribers[path].forEach(cb => cb(value, oldValue));
  }

  // Notify wildcard subscribers (parent paths with *)
  notifyWildcardSubscribers(path);
}

/**
 * Get state value at a specific path
 * @param {string} path - Dot-notation path
 * @returns {*} Value at path, or undefined
 */
export function getState(path) {
  const keys = path.split('.');
  let target = appState;

  for (const key of keys) {
    if (target && typeof target === 'object' && key in target) {
      target = target[key];
    } else {
      return undefined;
    }
  }

  return target;
}

/**
 * Update multiple state values at once
 * @param {Object} updates - Object with paths as keys: { 'chatHistory': [...], 'isStreaming': false }
 */
export function setStates(updates) {
  for (const [path, value] of Object.entries(updates)) {
    setState(path, value);
  }
}

/**
 * Reset state to initial values
 */
export function resetState() {
  setState('chatHistory', []);
  setState('isStreaming', false);
  setState('currentAssistantBuffer', '');
  setState('stagedFile', null);
  setState('errorMessage', null);
}

/**
 * Private: Notify wildcard subscribers
 */
function notifyWildcardSubscribers(path) {
  // For now, this is a placeholder for more advanced pattern matching
  // In future, could support 'contextMetrics.*' to watch all context metrics
}

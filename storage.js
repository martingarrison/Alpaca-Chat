// 💾 STORAGE.JS
// localStorage abstraction layer for chat history, agents, and config

import { STORAGE_KEYS } from './config.js';

/**
 * Save chat history to localStorage
 * @param {Array} history - Array of message objects {role, content}
 */
export function saveChatHistory(history) {
  try {
    localStorage.setItem(STORAGE_KEYS.chatHistory, JSON.stringify(history));
  } catch (err) {
    console.error('Failed to save chat history:', err);
  }
}

/**
 * Load chat history from localStorage
 * @returns {Array} Chat history or empty array
 */
export function loadChatHistory() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.chatHistory);
    return saved ? JSON.parse(saved) : [];
  } catch (err) {
    console.error('Failed to load chat history:', err);
    return [];
  }
}

/**
 * Clear chat history from localStorage
 */
export function clearChatHistory() {
  try {
    localStorage.removeItem(STORAGE_KEYS.chatHistory);
  } catch (err) {
    console.error('Failed to clear chat history:', err);
  }
}

/**
 * Save agent identities to localStorage
 * @param {Array} agents - Array of agent profile objects
 */
export function saveAgents(agents) {
  try {
    localStorage.setItem(STORAGE_KEYS.agents, JSON.stringify(agents));
  } catch (err) {
    console.error('Failed to save agents:', err);
  }
}

/**
 * Load agent identities from localStorage
 * @returns {Array} Agent profiles or empty array
 */
export function loadAgents() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.agents);
    return saved ? JSON.parse(saved) : [];
  } catch (err) {
    console.error('Failed to load agents:', err);
    return [];
  }
}

/**
 * Save GPU configuration to localStorage
 * @param {Object} config - GPU config object
 */
export function saveGPUConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEYS.gpuConfig, JSON.stringify(config));
  } catch (err) {
    console.error('Failed to save GPU config:', err);
  }
}

/**
 * Load GPU configuration from localStorage
 * @param {Object} defaults - Default config to return if none saved
 * @returns {Object} GPU configuration
 */
export function loadGPUConfig(defaults) {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.gpuConfig);
    return saved ? JSON.parse(saved) : defaults;
  } catch (err) {
    console.error('Failed to load GPU config:', err);
    return defaults;
  }
}

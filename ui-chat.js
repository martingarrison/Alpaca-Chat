// 💬 UI-CHAT.JS
// Chat tab UI: message rendering, input, file attachment, context display

import { appState, setState, subscribe } from './state.js';
import { LIMITS, ACCEPTED_FILE_TYPES } from './config.js';

let chatContainerEl = null;
let userInputEl = null;
let sendBtnEl = null;
let fileInputEl = null;
let attachmentBarEl = null;
let attachmentNameEl = null;
let attachmentDismissEl = null;

let onSendMessage = null; // Callback from app.js

/**
 * Initialize chat UI
 * @param {HTMLElement} container - Chat container div
 * @param {Object} callbacks - { onSendMessage }
 */
export function initChatUI(container, callbacks = {}) {
  onSendMessage = callbacks.onSendMessage || (() => {});

  // Cache DOM elements
  chatContainerEl = container.querySelector('#chat-container');
  userInputEl = container.querySelector('#user-input');
  sendBtnEl = container.querySelector('#send-btn');
  fileInputEl = container.querySelector('#file-input');
  attachmentBarEl = container.querySelector('#attachment-bar');
  attachmentNameEl = container.querySelector('#attachment-name');
  attachmentDismissEl = container.querySelector('#attachment-dismiss');

  // Setup event listeners
  setupEventListeners();

  // Subscribe to state changes
  subscribe('isStreaming', handleStreamingStateChange);
  subscribe('chatHistory', renderHistory);
  subscribe('stagedFile', handleStagedFileChange);
}

/**
 * Render entire chat history
 */
function renderHistory() {
  chatContainerEl.innerHTML = '';
  appState.chatHistory.forEach(msg => appendMessage(msg.role, msg.content, false));
}

/**
 * Append a single message to the chat
 * @param {string} role - 'user' or 'assistant'
 * @param {string} content - Message text
 * @param {boolean} isNew - Whether to scroll to this message
 * @returns {HTMLElement} Message element
 */
export function appendMessage(role, content, isNew = true) {
  const div = document.createElement('div');
  div.className = `message ${role}`;
  div.textContent = content;
  chatContainerEl.appendChild(div);
  if (isNew) {
    chatContainerEl.scrollTop = chatContainerEl.scrollHeight;
  }
  return div;
}

/**
 * Update the last assistant message with streaming content
 * @param {string} text - Accumulated assistant response
 */
export function updateStreamingMessage(text) {
  let lastMsg = chatContainerEl.lastElementChild;
  if (!lastMsg || !lastMsg.classList.contains('assistant')) {
    lastMsg = appendMessage('assistant', '', false);
  }
  lastMsg.textContent = text;
  chatContainerEl.scrollTop = chatContainerEl.scrollHeight;
}

/**
 * Display context window usage metrics
 * @param {Object} metrics - {used, available, total, percentUsed}
 */
export function showContextMetrics(metrics) {
  // TODO: Implement context usage bar in UI
  // This will show user how much of context window is filled
  console.log('Context usage:', metrics);
}

/**
 * Get current input text
 * @returns {string}
 */
export function getUserInput() {
  return userInputEl.value;
}

/**
 * Clear input field
 */
export function clearUserInput() {
  userInputEl.value = '';
  userInputEl.style.height = 'auto';
}

/**
 * Get staged file (if any)
 * @returns {Object|null} {name, content} or null
 */
export function getStagedFile() {
  return appState.stagedFile;
}

/**
 * Stage a file for attachment
 * @param {string} name - File name
 * @param {string} content - File content
 */
export function stageFile(name, content) {
  setState('stagedFile', { name, content });
}

/**
 * Clear staged file
 */
export function clearStagedFile() {
  setState('stagedFile', null);
}

/**
 * Enable/disable input controls
 * @param {boolean} enabled
 */
export function setControlsEnabled(enabled) {
  userInputEl.disabled = !enabled;
  sendBtnEl.disabled = !enabled;
  fileInputEl.disabled = !enabled;
  attachmentDismissEl.disabled = !enabled;
  sendBtnEl.textContent = enabled ? 'Send' : 'Thinking...';
  if (enabled) userInputEl.focus();
}

/**
 * Private: Handle streaming state changes
 */
function handleStreamingStateChange(isStreaming) {
  setControlsEnabled(!isStreaming);
}

/**
 * Private: Handle staged file changes
 */
function handleStagedFileChange(stagedFile) {
  if (stagedFile) {
    attachmentNameEl.textContent = stagedFile.name;
    attachmentBarEl.classList.add('visible');
    userInputEl.placeholder = 'Add a message, or just press Send to submit the file...';
    userInputEl.focus();
  } else {
    attachmentBarEl.classList.remove('visible');
    attachmentNameEl.textContent = '';
    fileInputEl.value = '';
    userInputEl.placeholder = 'Type a message... (Shift+Enter for new line)';
  }
}

/**
 * Private: Setup event listeners
 */
function setupEventListeners() {
  sendBtnEl.addEventListener('click', () => {
    const text = getUserInput();
    onSendMessage(text);
  });

  userInputEl.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, LIMITS.TEXTAREA_MAX_HEIGHT) + 'px';
  });

  userInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const text = getUserInput();
      onSendMessage(text);
    }
  });

  fileInputEl.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      stageFile(file.name, text);
    } catch (err) {
      alert('Failed to read file. Ensure it is a text-based format.');
    }
  });

  attachmentDismissEl.addEventListener('click', () => {
    clearStagedFile();
  });
}

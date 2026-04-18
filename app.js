// 🎭 APP.JS (UPDATED)
// Main orchestrator: initializes all modules and coordinates message flow
// Now includes context meter updates

import { appState, setState, setStates, getState, subscribe } from './state.js';
import * as storage from './storage.js';
import * as ollama from './ollama-client.js';
import * as chatUI from './ui-chat.js';
import * as agentsUI from './ui-agents.js';
import * as contextMeter from './context-meter.js';
import * as contextMeterUI from './ui-context-meter.js';
import { HIDDEN_SYSTEM_PROMPT, LIMITS, GPU_DEFAULTS } from './config.js';

/**
 * Initialize entire application
 */
async function init() {
  // Load persisted data
  loadPersistedData();

  // Initialize UI modules
  chatUI.initChatUI(document, {
    onSendMessage: handleSendMessage
  });

  agentsUI.initAgentsUI(document, {});

  // Initialize context meter UI (must be before chat renders)
  contextMeterUI.initContextMeter(document);

  // Load available models
  await loadModels();

  // Set up live pending meter updates
  setupPendingMeterSubscriptions();

  // Render initial state
  chatUI.renderHistory();

  // Initialize meters with current state
  updateMeters();
}

/**
 * Load persisted data from localStorage
 */
function loadPersistedData() {
  const chatHistory = storage.loadChatHistory();
  const agents = storage.loadAgents();
  const gpuConfig = storage.loadGPUConfig(GPU_DEFAULTS);

  setStates({
    'chatHistory': chatHistory,
    'agents': agents,
    'gpuConfig': gpuConfig
  });
}

/**
 * Load available models from Ollama
 */
async function loadModels() {
  try {
    const models = await ollama.fetchModels();
    setState('availableModels', models);

    // Populate model select dropdown
    const modelSelect = document.getElementById('model-select');
    if (modelSelect) {
      modelSelect.innerHTML = '<option value="">Select Model</option>';
      models.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.name;
        opt.textContent = m.name;
        modelSelect.appendChild(opt);
      });
      if (models.length > 0) {
        modelSelect.value = models[0].name;
        setState('selectedModel', models[0].name);
        // Fetch context window for initial model
        await loadModelContextWindow(models[0].name);
      }
    }

    // Set up model change listener
    if (modelSelect) {
      modelSelect.addEventListener('change', async (e) => {
        const modelName = e.target.value;
        setState('selectedModel', modelName);
        await loadModelContextWindow(modelName);
        updateMeters();
      });
    }
  } catch (err) {
    console.error('Failed to load models:', err);
    const modelSelect = document.getElementById('model-select');
    if (modelSelect) {
      modelSelect.innerHTML = '<option value="">⚠️ Is Ollama running?</option>';
    }
  }
}

/**
 * Load context window size for a model
 * Updates appState.modelContextSize
 */
async function loadModelContextWindow(modelName) {
  try {
    const contextSize = await contextMeter.fetchModelContextWindow(modelName);
    setState('modelContextSize', contextSize);
  } catch (err) {
    console.error('Failed to load context window:', err);
    setState('modelContextSize', 4096); // Fallback
  }
}

/**
 * Set up subscriptions to update pending meter in real-time
 * Triggers when: staged file changes, user input changes, etc
 */
function setupPendingMeterSubscriptions() {
  // Update when staged file changes
  subscribe('stagedFile', () => {
    updateMeters();
  });

  // Update when chat history changes
  subscribe('chatHistory', () => {
    updateMeters();
  });

  // Update when model context size changes
  subscribe('modelContextSize', () => {
    updateMeters();
  });

  // Live pending meter update on textarea input
  const textarea = document.getElementById('user-input');
  if (textarea) {
    textarea.addEventListener('input', () => {
      updateMeters();
    });
  }
}

/**
 * Update both current and pending meters based on current app state
 */
function updateMeters() {
  const { chatHistory, stagedFile, selectedModel, modelContextSize = 4096, currentAgent } = appState;

  // Determine system prompt (with agent override)
  let systemPrompt = HIDDEN_SYSTEM_PROMPT;
  if (currentAgent?.systemPrompt) {
    systemPrompt = currentAgent.systemPrompt;
  }

  // Get pending message text from textarea
  const textarea = document.getElementById('user-input');
  const pendingText = textarea?.value || '';

  // Calculate metrics
  const currentMetrics = contextMeter.calculateCurrentUsage(
    chatHistory,
    systemPrompt,
    modelContextSize
  );

  const pendingMetrics = contextMeter.calculatePendingUsage(
    chatHistory,
    systemPrompt,
    stagedFile,
    pendingText,
    modelContextSize
  );

  // Update UI
  contextMeterUI.updateCurrentMeter(currentMetrics);
  contextMeterUI.updatePendingMeter(pendingMetrics);
}

/**
 * Handle send message - main message flow
 * @param {string} text - User input text
 */
async function handleSendMessage(text) {
  const { chatHistory, isStreaming, stagedFile, selectedModel, modelContextSize = 4096 } = appState;

  // Compose final message text: staged file (if any) + user input
  let finalText = text.trim();
  if (stagedFile) {
    const fileBlock = `📄 [File: ${stagedFile.name}]\n\n${stagedFile.content}`;
    finalText = finalText
      ? `${fileBlock}\n\n${finalText}`
      : `${fileBlock}\n\nPlease analyze or answer questions based on this file.`;
  }

  // Validate
  if (!finalText || isStreaming) return;
  if (!selectedModel) {
    alert('Please select a model first.');
    return;
  }

  // Add user message to chat
  chatUI.appendMessage('user', finalText, true);
  setState('chatHistory', [...chatHistory, { role: 'user', content: finalText }]);
  storage.saveChatHistory(getState('chatHistory'));

  // Clear input
  chatUI.clearUserInput();
  chatUI.clearStagedFile();

  // Set streaming state
  setStates({
    'isStreaming': true,
    'currentAssistantBuffer': ''
  });
  chatUI.setControlsEnabled(false);

  // Build message payload for API
  const messagesToSend = buildMessagePayload();

  // Stream response from Ollama
  try {
    const result = await ollama.streamChatMessage({
      model: selectedModel,
      messages: messagesToSend,
      options: {}, // GPU options can be added here
      onChunk: (accumulated) => {
        setState('currentAssistantBuffer', accumulated);
        chatUI.updateStreamingMessage(accumulated);
      },
      onDone: (metadata) => {
        // Calculate and update context metrics
        const contextUsage = contextMeter.calculateCurrentUsage(
          messagesToSend,
          null, // System prompt already in messages
          modelContextSize
        );
        updateMeters(); // Re-render meters with new state
      }
    });

    // Save assistant message to history
    const finalContent = getState('currentAssistantBuffer');
    setState('chatHistory', [
      ...getState('chatHistory'),
      { role: 'assistant', content: finalContent }
    ]);
    storage.saveChatHistory(getState('chatHistory'));

  } catch (err) {
    console.error('Stream failed:', err);
    chatUI.updateStreamingMessage(
      `⚠️ Error: ${err.message}\nEnsure Ollama is running & CORS is configured.`
    );
    setState('chatHistory', [
      ...getState('chatHistory'),
      { role: 'assistant', content: `⚠️ Error: ${err.message}` }
    ]);
  } finally {
    setState('isStreaming', false);
    chatUI.setControlsEnabled(true);
    updateMeters(); // Update after streaming complete
  }
}

/**
 * Build message payload for API call
 * Includes system prompt, recent history (up to limit), current agent overrides
 * @returns {Array} Messages array for API
 */
function buildMessagePayload() {
  const { chatHistory, currentAgent } = appState;

  const messagesToSend = [];

  // Add system prompt (allow agent override)
  let systemPrompt = HIDDEN_SYSTEM_PROMPT;
  if (currentAgent?.systemPrompt) {
    systemPrompt = currentAgent.systemPrompt;
  }

  if (systemPrompt.trim()) {
    messagesToSend.push({ role: 'system', content: systemPrompt.trim() });
  }

  // Add recent chat history (up to limit)
  const recentHistory = chatHistory.slice(-LIMITS.MAX_CONTEXT_TURNS);
  messagesToSend.push(...recentHistory);

  return messagesToSend;
}

/**
 * Clear chat - called from header button
 */
export function clearChat() {
  if (confirm('Clear all chat history?')) {
    setState('chatHistory', []);
    storage.clearChatHistory();
    chatUI.clearUserInput();
    contextMeterUI.resetMeters();
    chatUI.renderHistory();
  }
}

// Attach to window for header button access
window.app = {
  clearChat
};

// Start app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// ⚙️ CONFIG.JS
// Single source of truth for all constants and configuration

export const OLLAMA_URL = 'http://localhost:11434'; // Default Ollama port

export const STORAGE_KEYS = {
  chatHistory: 'ollama_chat_history_v1',
  agents: 'ollama_agents_v1',
  gpuConfig: 'ollama_gpu_config_v1'
};

export const LIMITS = {
  MAX_CONTEXT_TURNS: 20,
  MAX_RESPONSE_LENGTH: 500,
  TEXTAREA_MAX_HEIGHT: 150
};

export const HIDDEN_SYSTEM_PROMPT = `You are a precise, helpful AI assistant. Keep responses clear, structured, and under 500 words unless requested otherwise.`;

export const MODEL_DEFAULTS = {
  temperature: 0.7
};

export const GPU_DEFAULTS = {
  enabled: false,
  memoryLimit: 4096
};

export const STYLES = {
  radius: '0.75rem'
};

export const ACCEPTED_FILE_TYPES = '.txt,.md,.js,.html,.css,.json,.py,.csv';

export const MODEL_CONTEXT_DEFAULTS = {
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

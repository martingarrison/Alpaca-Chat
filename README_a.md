# Ollama Chat App - Modular Architecture

## Project Structure

```
├── index.html              # Main entry point (loads app.js via ES6 module)
├── config.js               # Constants & configuration
├── storage.js              # localStorage abstraction
├── state.js                # Centralized reactive state management
├── ollama-client.js        # Ollama API integration
├── context-meter.js        # Context window calculation engine (NEW)
├── ui-chat.js              # Chat tab UI
├── ui-context-meter.js     # Context meter rendering (NEW)
├── ui-agents.js            # Agent identities tab (stub)
└── app.js                  # Main orchestrator
```

## Module Breakdown

### `config.js`
**Purpose:** Single source of truth for all constants and configuration

**Exports:**
- `OLLAMA_URL` — API endpoint
- `STORAGE_KEYS` — localStorage keys
- `LIMITS` — context window, message limits
- `GPU_DEFAULTS` — default GPU settings
- `HIDDEN_SYSTEM_PROMPT` — default system prompt
- `ACCEPTED_FILE_TYPES` — file input filter
- `MODEL_CONTEXT_DEFAULTS` — fallback context window sizes for models

**When to edit:**
- Changing Ollama URL or port
- Adjusting context limits
- Updating default system prompt
- Adding new configuration constants
- Adding model context window defaults

---

### `storage.js`
**Purpose:** Abstraction layer for all localStorage operations

**Exports:**
- `saveChatHistory(history)` — persist chat
- `loadChatHistory()` — load chat
- `clearChatHistory()` — delete chat
- `saveAgents(agents)` — persist agents
- `loadAgents()` — load agents
- `saveGPUConfig(config)` — persist GPU settings
- `loadGPUConfig(defaults)` — load GPU settings

**When to edit:**
- Changing persistence strategy (e.g., IndexedDB, database)
- Adding new data types to persist
- Modifying storage format

---

### `state.js`
**Purpose:** Centralized reactive state with subscription pattern

**Key concepts:**
- Single `appState` object holds all app state
- `setState(path, value)` updates state + notifies subscribers
- `subscribe(path, callback)` watches for changes
- Dot notation for nested paths: `'contextMetrics.used'`

**Exports:**
- `appState` — the state object (read-only, use setState)
- `setState(path, value)` — update & notify
- `getState(path)` — read value
- `setStates(updates)` — batch updates
- `subscribe(path, callback)` — watch for changes
- `resetState()` — clear state

**State shape:**
```javascript
{
  chatHistory: [],                  // Messages {role, content}
  isStreaming: false,               // Streaming status
  currentAssistantBuffer: '',       // Accumulating response
  stagedFile: null,                 // {name, content} or null
  selectedModel: '',                // Current model name
  modelContextSize: 4096,           // Context window of selected model

  agents: [],                       // Agent profiles
  currentAgent: null,               // Selected agent

  gpuConfig: {                      // GPU settings
    enabled: false,
    memoryLimit: 4096
  },

  isLoading: false,                 // UI loading state
  errorMessage: null,               // Error display
  availableModels: []               // Fetched model list
}
```

**When to edit:**
- Adding new state properties (e.g., for new features)
- Implementing wildcard subscribers (e.g., `'contextMetrics.*'`)
- Changing subscription pattern

---

### `ollama-client.js`
**Purpose:** Ollama API integration with streaming and context tracking

**Exports:**
- `fetchModels()` — get available models
- `streamChatMessage({model, messages, options, onChunk, onDone})` — stream response
- `estimateTokens(text)` — rough token count (deprecated, use context-meter instead)
- `calculateContextUsage(messages, contextSize)` — compute usage metrics (deprecated, use context-meter instead)

**When to edit:**
- Adding GPU-specific API options
- Implementing actual token counting (Ollama endpoint)
- Adding model-specific context window sizes
- Parsing response metadata for usage tracking

---

### `context-meter.js` ⭐ NEW
**Purpose:** Context window calculation engine — estimates token usage and context capacity

**Key functions:**
- `estimateTokens(text)` — client-side token approximation (char ÷ 4)
- `fetchModelContextWindow(modelName)` — fetch actual context limit from Ollama, with fallback defaults
- `calculateCurrentUsage(messages, systemPrompt, modelContextSize)` — usage from chat history + system prompt
- `calculatePendingUsage(messages, systemPrompt, stagedFile, pendingText, modelContextSize)` — usage if message is sent NOW
- `getMeterColorClass(percentUsed)` — returns CSS color class based on usage percentage

**Exports:**
```javascript
// Calculate what has been used so far
const current = contextMeter.calculateCurrentUsage(
  chatHistory,
  systemPrompt,
  4096
);
// Returns: {used, available, total, percentUsed, warning}

// Calculate what WOULD be used if user sends current draft
const pending = contextMeter.calculatePendingUsage(
  chatHistory,
  systemPrompt,
  stagedFile,    // {name, content} or null
  draftText,     // textarea value
  4096
);
// Returns: {used, available, total, percentUsed, warning, wouldFit}

// Get actual model context from Ollama
const contextSize = await contextMeter.fetchModelContextWindow('llama2');
```

**Color coding:**
- Green (0-40%): Safe
- Yellow (40-65%): Caution
- Orange (65-85%): Warning — consider clearing history
- Red (85%+): Critical — message may not fit

**When to edit:**
- Adjusting token estimation algorithm
- Adding more model context window defaults
- Changing warning thresholds (currently 65%)
- Implementing actual Ollama tokenizer endpoint

---

### `ui-context-meter.js` ⭐ NEW
**Purpose:** Renders context window usage meters (current and pending)

**Exports:**
- `initContextMeter(doc)` — initialize UI, inject styles, insert into DOM
- `updateCurrentMeter(metrics)` — render "what's been used" meter
- `updatePendingMeter(metrics)` — render "what would be used if sent now" meter
- `resetMeters()` — clear both meters (on chat clear)

**Display:**
- Two side-by-side progress bars below chat area, above input
- Each shows: tokens used / total context (percentage)
- Current meter: empty on load, fills as messages sent
- Pending meter: updates live as user types/uploads files
- Color changes based on usage %
- Warning indicator (⚠️) if pending message exceeds context

**HTML structure:**
```html
<div id="context-meter-container">
  <div class="meter-section">
    <div class="meter-label">
      <span class="meter-title">Current Usage</span>
      <span class="meter-stats">1024 / 4096 (25%)</span>
    </div>
    <div class="meter-bar">
      <div class="meter-fill meter-safe" style="width: 25%"></div>
    </div>
  </div>

  <div class="meter-section">
    <div class="meter-label">
      <span class="meter-title">Next Message Would Use</span>
      <span class="meter-stats">1512 / 4096 (37%) ✓</span>
    </div>
    <div class="meter-bar">
      <div class="meter-fill meter-caution" style="width: 37%"></div>
    </div>
  </div>
</div>
```

**When to edit:**
- Changing meter appearance
- Modifying label text or metrics display
- Adjusting color scheme
- Adding additional metrics (tokens remaining, etc)

---

### `ui-chat.js`
**Purpose:** Chat tab UI — message rendering, input, file attachment

**Exports:**
- `initChatUI(container, callbacks)` — initialize UI
- `appendMessage(role, content, isNew)` — add single message
- `updateStreamingMessage(text)` — update assistant response
- `getUserInput()` — get textarea value
- `clearUserInput()` — clear textarea
- `getStagedFile()` — get attached file
- `stageFile(name, content)` — attach file
- `clearStagedFile()` — remove attachment
- `setControlsEnabled(enabled)` — disable during streaming
- `showContextMetrics(metrics)` — display usage info (integrated with context-meter now)

**Callbacks from app.js:**
- `onSendMessage(text)` — called when user sends message

**When to edit:**
- Changing message appearance
- Modifying input field behavior
- Adding message formatting options

---

### `ui-agents.js` (Stub - Ready for Expansion)
**Purpose:** Agent identities tab for storing system prompt overrides and context

**Exports:**
- `initAgentsUI(container, callbacks)` — initialize agent UI
- `createAgent(profile)` — add new agent
- `updateAgent(agentId, updates)` — modify agent
- `deleteAgent(agentId)` — remove agent
- `selectAgent(agentId)` — choose agent for chat
- `getAgentSystemPrompt(agentId)` — get prompt override

**State used:**
- `appState.agents` — list of agent profiles
- `appState.currentAgent` — selected agent

**Agent profile shape:**
```javascript
{
  id: '1234567890',
  created: '2025-04-17T...',
  name: 'string',
  systemPrompt: 'string (overrides default)',
  contextSnippets: [
    { label: 'string', content: 'string' }
  ]
  // ... add more fields as needed
}
```

**When to edit:**
- Building out agent creation form
- Implementing agent list rendering
- Adding context snippet management UI
- Connecting agents to chat (already half-done in `app.js`)

---

### `app.js` (UPDATED)
**Purpose:** Main orchestrator — initializes modules and coordinates message flow

**Key functions:**
- `init()` — startup sequence, now initializes context meter UI
- `loadPersistedData()` — restore from localStorage
- `loadModels()` — fetch available models, now also loads model context windows
- `loadModelContextWindow(modelName)` — fetch context size from Ollama
- `setupPendingMeterSubscriptions()` — subscribe to state changes for live meter updates
- `updateMeters()` — calculate and render both current & pending meters
- `handleSendMessage(text)` — main message flow, now updates meters after each message
- `buildMessagePayload()` — compose API request (with agent overrides)
- `clearChat()` — exposed to window for header button

**New subscriptions:**
- Staged file changes → update pending meter
- Chat history changes → update both meters
- Model context size changes → update both meters
- Textarea input → update pending meter in real-time

**Data flow:**
1. User types message → textarea input event
2. `setupPendingMeterSubscriptions()` triggers `updateMeters()`
3. Pending meter updates showing what would happen if sent
4. User clicks Send → `handleSendMessage(text)`
5. Message added to history → triggers history subscription
6. Both meters update as response streams in
7. After stream completes, meters show final state

**When to edit:**
- Adding new initialization steps
- Modifying message composition logic
- Wiring up new UI modules
- Adding GPU control integration
- Changing meter update frequency

---

## Context Meter Workflow

### Initialization
```javascript
// app.js starts up
contextMeterUI.initContextMeter(document);  // Insert meter HTML
loadModelContextWindow(modelName);          // Fetch context window
updateMeters();                             // Calculate initial state
```

### Live Pending Meter Updates
```javascript
// As user types in textarea
textarea.addEventListener('input', () => {
  // calculatePendingUsage() includes:
  // - system prompt
  // - chat history
  // - staged file (if any)
  // - current draft text
  updateMeters();  // Meter updates instantly
});
```

### After Message Sent
```javascript
// Message sent → added to history
setState('chatHistory', [...]);

// History change triggers subscription
subscribe('chatHistory', () => updateMeters());

// Meters re-render with new usage
```

---

## Development Workflow

### Adding a New Feature

**Example: GPU control panel**

1. Create `ui-gpu.js` with UI components
2. Add GPU state fields to `state.js`
3. Add GPU storage to `storage.js`
4. Call GPU API options in `ollama-client.js`
5. Initialize GPU UI in `app.js`

**No need to touch other modules** — they're isolated by clear boundaries.

### Making a Change

**Change message appearance:**
→ Edit `ui-chat.js` only

**Change API behavior:**
→ Edit `ollama-client.js` only

**Change storage format:**
→ Edit `storage.js` only

**Change defaults:**
→ Edit `config.js` only

**Change context meter calculation:**
→ Edit `context-meter.js` only

**Change meter appearance/colors:**
→ Edit `ui-context-meter.js` only

**Wire up new meters or subscriptions:**
→ Edit `app.js` only

### Testing Strategy

Each module is independently testable:
```javascript
// Test context meter without UI
import * as meter from './context-meter.js';
const current = meter.calculateCurrentUsage(messages, prompt, 4096);
console.assert(current.percentUsed <= 100);

const pending = meter.calculatePendingUsage(messages, prompt, file, text, 4096);
console.assert(pending.wouldFit === true || pending.wouldFit === false);

// Test meter color coding
const color = meter.getMeterColorClass(75);
console.assert(color === 'meter-warning');
```

---

## Future Expansions

### Real Token Counting
- Call Ollama's `/api/tokenize` endpoint instead of char ÷ 4
- Would improve accuracy from ~5% to <1%
- Trade-off: slower, requires network call

### GPU Acceleration
- Create `ui-gpu.js` with control panel
- Add `gpu-config.js` for GPU utilities
- Pass GPU options from `state.js` to `ollama-client.streamChatMessage()`

### Agent System
- Complete `ui-agents.js` form & list UI
- Already wired into message composition in `app.js`
- Agent system prompts override default

### Multi-tab Interface
- Split `#chat-container` / `#agents-container` with tab buttons
- Show/hide via CSS or state subscription
- Each tab has its own UI module

### Context Window Warnings
- When pending meter hits 65%, show toast notification
- Option to "clear old messages" or "summarize context"
- Store context summaries for later reference

---

## Browser Compatibility

- Requires ES6 module support (modern browsers)
- localStorage required (standard)
- Fetch API required (standard)
- Works in all major browsers released in last 3 years

## File Organization Tips

- Keep files under 300 lines for readability
- One main export per module (preferred)
- Use JSDoc comments for functions
- Group related functions together
- Export only what other modules need

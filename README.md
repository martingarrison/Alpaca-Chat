**Ollama Chat App - Modular Architecture**

The Ollama Chat App is designed with a modular architecture to facilitate scalability and maintainability. The project structure includes several key modules, each with specific responsibilities:

### **Project Structure**
- **index.html**: Main entry point loading `app.js`.
- **config.js**: Constants and configuration settings.
- **storage.js**: Abstraction for localStorage operations.
- **state.js**: Centralized reactive state management.
- **ollama-client.js**: Ollama API integration, including streaming.
- **context-meter.js**: New module for context window calculation.
- **ui-chat.js**: Chat tab UI for message rendering and input.
- **ui-context-meter.js**: Render context usage meters.
- **ui-agents.js**: Stub for agent identities tab.
- **app.js**: Main orchestrator coordinating message flow.

### **Key Modules**
- **config.js**: Manages constants and configuration settings.
- **storage.js**: Provides localStorage abstraction for data persistence.
- **state.js**: Centralized reactive state with subscription pattern.
- **ollama-client.js**: Interacts with the Ollama API, including streaming and context tracking.
- **context-meter.js**: Calculates token usage and context capacity.
- **ui-chat.js**: Manages chat UI rendering and user interactions.
- **ui-context-meter.js**: Renders usage meters in the UI.
- **app.js**: Orchestrates app behavior, initializes modules, and manages state updates.

### **Development Workflow**
- **Adding Features**: Create new files for new modules and update existing ones accordingly.
- **Testing**: Independently test each module using JSDoc comments and assertions.
- **Future Expansions**: Consider implementing real token counting, GPU acceleration, agent system, multi-tab interface, and context window warnings.

### **Browser Compatibility**
- Requires modern browsers with ES6 module support, localStorage, and Fetch API.
// 👤 UI-AGENTS.JS
// Agent identities tab: profiles, context snippets, system prompt overrides
// [PLACEHOLDER - Stub for future expansion]

import { appState, setState, subscribe } from './state.js';

let agentsContainerEl = null;

/**
 * Initialize agents UI
 * @param {HTMLElement} container - Agents container div
 * @param {Object} callbacks - Callbacks from app
 */
export function initAgentsUI(container, callbacks = {}) {
  agentsContainerEl = container.querySelector('#agents-container');

  // TODO: Implement agent creation form
  // TODO: Implement agent list rendering
  // TODO: Implement agent selection/editing
  // TODO: Implement system prompt override UI
  // TODO: Implement context snippet management

  subscribe('agents', renderAgents);
  subscribe('currentAgent', handleAgentSelection);

  renderAgents();
}

/**
 * Render list of agents
 */
function renderAgents() {
  // TODO: Implement
  console.log('Agents:', appState.agents);
}

/**
 * Create new agent profile
 * @param {Object} profile - {name, systemPrompt, contextSnippets, etc}
 */
export function createAgent(profile) {
  const agent = {
    id: Date.now().toString(),
    created: new Date().toISOString(),
    ...profile
  };

  const agents = [...appState.agents, agent];
  setState('agents', agents);

  return agent;
}

/**
 * Update existing agent
 * @param {string} agentId
 * @param {Object} updates - Fields to update
 */
export function updateAgent(agentId, updates) {
  const agents = appState.agents.map(a =>
    a.id === agentId ? { ...a, ...updates } : a
  );
  setState('agents', agents);
}

/**
 * Delete agent
 * @param {string} agentId
 */
export function deleteAgent(agentId) {
  const agents = appState.agents.filter(a => a.id !== agentId);
  setState('agents', agents);

  if (appState.currentAgent?.id === agentId) {
    setState('currentAgent', null);
  }
}

/**
 * Select agent to use in chat
 * @param {string} agentId
 */
export function selectAgent(agentId) {
  const agent = appState.agents.find(a => a.id === agentId);
  setState('currentAgent', agent || null);
}

/**
 * Get agent system prompt (overrides default if set)
 * @param {string} agentId
 * @returns {string|null}
 */
export function getAgentSystemPrompt(agentId) {
  const agent = appState.agents.find(a => a.id === agentId);
  return agent?.systemPrompt || null;
}

/**
 * Private: Handle agent selection changes
 */
function handleAgentSelection(agent) {
  // TODO: Update UI to reflect selected agent
  console.log('Agent selected:', agent);
}

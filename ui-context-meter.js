// 📈 UI-CONTEXT-METER.JS
// Renders context window usage meters (current and pending)

import * as meter from './context-meter.js';

let meterContainer = null;
let currentMeterElement = null;
let pendingMeterElement = null;

/**
 * Initialize context meter UI
 * Inserts meter container between chat and input areas
 * @param {Document} doc - DOM document
 */
export function initContextMeter(doc) {
  // Create meter container and insert before input-area
  meterContainer = doc.createElement('div');
  meterContainer.id = 'context-meter-container';
  meterContainer.innerHTML = `
    <div class="meter-section">
      <div class="meter-label">
        <span class="meter-title">Current Usage</span>
        <span class="meter-stats" id="current-stats">0 / 4096 (0%)</span>
      </div>
      <div class="meter-bar" id="current-meter">
        <div class="meter-fill meter-safe" style="width: 0%"></div>
      </div>
    </div>
    
    <div class="meter-section">
      <div class="meter-label">
        <span class="meter-title">Next Message Would Use</span>
        <span class="meter-stats" id="pending-stats">0 / 4096 (0%)</span>
      </div>
      <div class="meter-bar" id="pending-meter">
        <div class="meter-fill meter-safe" style="width: 0%"></div>
      </div>
    </div>
  `;

  // Insert into DOM: after #chat-container, before #input-area
  const inputArea = doc.getElementById('input-area');
  const chatContainer = doc.getElementById('chat-container');
  if (inputArea && chatContainer) {
    inputArea.parentNode.insertBefore(meterContainer, inputArea);
  }

  // Cache element references
  currentMeterElement = doc.getElementById('current-meter');
  pendingMeterElement = doc.getElementById('pending-meter');

  // Add styles
  injectMeterStyles(doc);
}

/**
 * Update current usage meter (displayed after each message)
 * @param {Object} metrics - From calculateCurrentUsage()
 */
export function updateCurrentMeter(metrics) {
  if (!currentMeterElement) return;

  const { used, total, percentUsed, warning } = metrics;
  const fillElement = currentMeterElement.querySelector('.meter-fill');
  const statsElement = document.getElementById('current-stats');

  if (fillElement) {
    fillElement.style.width = `${Math.min(percentUsed, 100)}%`;
    fillElement.className = `meter-fill ${meter.getMeterColorClass(percentUsed)}`;
  }

  if (statsElement) {
    statsElement.textContent = `${used} / ${total} (${percentUsed}%)`;
    if (warning) {
      statsElement.classList.add('stats-warning');
    } else {
      statsElement.classList.remove('stats-warning');
    }
  }
}

/**
 * Update pending usage meter (live as user types/uploads)
 * @param {Object} metrics - From calculatePendingUsage()
 */
export function updatePendingMeter(metrics) {
  if (!pendingMeterElement) return;

  const { used, total, percentUsed, warning, wouldFit } = metrics;
  const fillElement = pendingMeterElement.querySelector('.meter-fill');
  const statsElement = document.getElementById('pending-stats');

  if (fillElement) {
    fillElement.style.width = `${Math.min(percentUsed, 100)}%`;
    fillElement.className = `meter-fill ${meter.getMeterColorClass(percentUsed)}`;
  }

  if (statsElement) {
    const fitIndicator = wouldFit ? '✓' : '⚠️ Exceeds';
    statsElement.textContent = `${used} / ${total} (${percentUsed}%) ${fitIndicator}`;
    if (warning) {
      statsElement.classList.add('stats-warning');
    } else {
      statsElement.classList.remove('stats-warning');
    }
  }
}

/**
 * Reset both meters (on clear chat, model change, etc)
 */
export function resetMeters() {
  updateCurrentMeter({ used: 0, total: 4096, percentUsed: 0, warning: false });
  updatePendingMeter({ used: 0, total: 4096, percentUsed: 0, warning: false, wouldFit: true });
}

/**
 * Inject meter styles into document
 * @param {Document} doc - DOM document
 */
function injectMeterStyles(doc) {
  if (doc.getElementById('context-meter-styles')) return; // Already injected

  const style = doc.createElement('style');
  style.id = 'context-meter-styles';
  style.textContent = `
    #context-meter-container {
      background: var(--card);
      border-top: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
      padding: 0.75rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .meter-section {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .meter-label {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.85rem;
    }

    .meter-title {
      font-weight: 600;
      color: var(--ai-text);
    }

    .meter-stats {
      font-size: 0.8rem;
      color: #6b7280;
      font-family: 'Courier New', monospace;
      transition: color 0.2s ease;
    }

    .meter-stats.stats-warning {
      color: #dc2626;
      font-weight: 600;
    }

    .meter-bar {
      height: 8px;
      background: #e5e7eb;
      border-radius: 4px;
      overflow: hidden;
      box-shadow: inset 0 1px 2px rgba(0,0,0,0.05);
    }

    .meter-fill {
      height: 100%;
      transition: width 0.3s ease, background-color 0.3s ease;
      border-radius: 4px;
    }

    .meter-safe {
      background: linear-gradient(90deg, #10b981, #059669);
    }

    .meter-caution {
      background: linear-gradient(90deg, #f59e0b, #d97706);
    }

    .meter-warning {
      background: linear-gradient(90deg, #f97316, #ea580c);
    }

    .meter-critical {
      background: linear-gradient(90deg, #ef4444, #dc2626);
    }

    @media (max-width: 640px) {
      #context-meter-container {
        padding: 0.5rem 0.75rem;
        gap: 0.75rem;
      }

      .meter-label {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.25rem;
      }

      .meter-stats {
        font-size: 0.75rem;
      }
    }
  `;

  doc.head.appendChild(style);
}

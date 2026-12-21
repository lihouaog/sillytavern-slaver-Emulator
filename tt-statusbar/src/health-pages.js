const MONITOR_SELECTOR = '[data-ttsb-health-monitor]';

function setupHealthMonitor(container) {
    if (container.dataset.ttsbHealthReady === 'true') return;
    container.dataset.ttsbHealthReady = 'true';

    const button = container.querySelector('[data-ttsb-health-toggle]');
    const pages = Array.from(container.querySelectorAll('[data-ttsb-health-page]'));
    if (!button || pages.length < 2) return;

    let current = 'sexual';
    const render = () => {
        for (const page of pages) {
            page.hidden = page.dataset.ttsbHealthPage !== current;
        }
        button.textContent = current === 'sexual' ? '切换：身体健康' : '切换：性器健康';
        button.setAttribute('aria-pressed', String(current === 'body'));
    };

    button.addEventListener('click', () => {
        current = current === 'sexual' ? 'body' : 'sexual';
        render();
    });

    render();
}

export function initHealthMonitors(root = document) {
    if (!root?.querySelectorAll) return;
    for (const container of root.querySelectorAll(MONITOR_SELECTOR)) {
        setupHealthMonitor(container);
    }
}

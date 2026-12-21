import { renderStatusHtml } from './renderer.js';
import { initRelationBubbleCharts } from './relation-chart.js';
import { initSexTrendCharts } from './sex-trend-chart.js';
import { initHealthMonitors } from './health-pages.js';

const MODAL_ID = 'ttsb-full-modal';

let actionListenerInstalled = false;
let shellCounter = 0;

function nextShellId() {
    shellCounter += 1;
    return `s${Date.now().toString(36)}-${shellCounter}`;
}

function captureView(shell) {
    const body = shell.querySelector('.ttsb-panel-body');
    const checked = shell.querySelector('input.ttsb-tab-input:checked');
    const details = Array.from(shell.querySelectorAll('details')).map(detail => detail.open);
    return {
        activeClass: checked?.classList.contains('ttsb-tab-clothes') ? 'ttsb-tab-clothes'
            : checked?.classList.contains('ttsb-tab-body') ? 'ttsb-tab-body'
                : checked?.classList.contains('ttsb-tab-rel') ? 'ttsb-tab-rel'
                    : 'ttsb-tab-main',
        details,
        scrollTop: body?.scrollTop || 0,
    };
}

function restoreView(shell, view) {
    const active = shell.querySelector(`input.${view.activeClass}`) || shell.querySelector('input.ttsb-tab-main');
    if (active) active.checked = true;

    const details = Array.from(shell.querySelectorAll('details'));
    view.details.forEach((open, index) => {
        if (details[index]) details[index].open = open;
    });

    const body = shell.querySelector('.ttsb-panel-body');
    if (body) body.scrollTop = view.scrollTop;
}

export function createPanelShell({ variant = 'inline', messageId = null } = {}) {
    const shell = document.createElement('div');
    shell.className = 'ttsb-root ttsb-panel-shell';
    shell.dataset.ttsbVariant = variant;
    shell.dataset.ttsbShellId = nextShellId();
    if (messageId !== null && messageId !== undefined) {
        shell.dataset.ttsbMessageId = String(messageId);
    }

    const closeButton = variant === 'modal'
        ? '<button type="button" class="ttsb-btn" data-ttsb-action="close" title="关闭完整面板">关闭</button>'
        : '';
    const modalButtons = variant === 'modal'
        ? '<button type="button" class="ttsb-btn" data-ttsb-action="list" title="返回角色列表">列表</button>'
            + '<button type="button" class="ttsb-btn" data-ttsb-action="numeric" title="手动改写数值">数值</button>'
            + '<button type="button" class="ttsb-btn" data-ttsb-action="image" title="导入图片或使用 URL 更改状态栏图片">图片</button>'
        : '';

    shell.innerHTML = `
        <div class="ttsb-panel-head">
            <div class="ttsb-panel-title">
                <span class="ttsb-dot" aria-hidden="true"></span>
                <span>状态栏</span>
                <span class="ttsb-activity">状态</span>
            </div>
            <div class="ttsb-panel-actions">
                <button type="button" class="ttsb-btn" data-ttsb-action="update" title="立即调用配置的 AI 改写状态">立即改写</button>
                <button type="button" class="ttsb-btn" data-ttsb-action="parse" title="从最新角色回复中解析四段状态标签">解析标签</button>
                <button type="button" class="ttsb-btn" data-ttsb-action="collapse" aria-expanded="true" title="展开或收起状态栏">收起</button>
                ${modalButtons}
                ${closeButton}
                <button type="button" class="ttsb-btn ttsb-gear" data-ttsb-action="settings" title="打开扩展设置" aria-label="打开设置">⚙</button>
            </div>
        </div>
        <div class="ttsb-panel-body"></div>
    `;
    return shell;
}

export function renderPanelShell(shell, state) {
    if (!shell) return;
    const body = shell.querySelector('.ttsb-panel-body');
    if (!body) return;
    const view = captureView(shell);
    const sexTrends = window.__TT_STATUS_BAR__?.getSexTrends?.(state);
    body.innerHTML = renderStatusHtml(state, { shellId: shell.dataset.ttsbShellId, sexTrends });
    initRelationBubbleCharts(body);
    initSexTrendCharts(body);
    initHealthMonitors(body);
    restoreView(shell, view);
    shell.dataset.ttsbHasState = 'true';
}

export function setPanelCollapsed(shell, collapsed) {
    if (!shell) return;
    shell.classList.toggle('ttsb-panel-collapsed', Boolean(collapsed));
    const button = shell.querySelector('[data-ttsb-action="collapse"]');
    if (button) {
        button.textContent = collapsed ? '展开' : '收起';
        button.setAttribute('aria-expanded', String(!collapsed));
    }
}

export function setPanelActivity(shell, text, type = 'idle', detail = '') {
    if (!shell) return;
    const activity = shell.querySelector('.ttsb-activity');
    if (!activity) return;
    activity.textContent = text || '';
    activity.dataset.type = type;
    activity.title = detail || '';
}

export function setAllPanelActivity(text, type = 'idle', detail = '') {
    for (const shell of document.querySelectorAll('.ttsb-panel-shell')) {
        setPanelActivity(shell, text, type, detail);
    }
}

export function setAllPanelBusy(busy) {
    for (const shell of document.querySelectorAll('.ttsb-panel-shell')) {
        const updateButton = shell.querySelector('[data-ttsb-action="update"]');
        const parseButton = shell.querySelector('[data-ttsb-action="parse"]');
        if (updateButton) {
            updateButton.disabled = Boolean(busy);
            updateButton.textContent = busy ? '改写中…' : '立即改写';
        }
        if (parseButton) parseButton.disabled = Boolean(busy);
    }
}

export function isFullPanelModalOpen() {
    return Boolean(document.getElementById(MODAL_ID));
}

export function openFullPanelModal(state) {
    let modal = document.getElementById(MODAL_ID);
    if (!modal) {
        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.className = 'ttsb-root ttsb-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', '状态栏完整面板');
        modal.innerHTML = `
            <div class="ttsb-modal-backdrop" data-ttsb-action="close"></div>
            <div class="ttsb-modal-dialog"></div>
        `;
        document.body.appendChild(modal);
    }

    const dialog = modal.querySelector('.ttsb-modal-dialog');
    let shell = dialog?.querySelector('.ttsb-panel-shell');
    if (!shell) {
        shell = createPanelShell({ variant: 'modal' });
        dialog?.appendChild(shell);
    }
    renderPanelShell(shell, state);
    return modal;
}

export function updateFullPanelModal(state) {
    const modal = document.getElementById(MODAL_ID);
    if (!modal) return;
    const shell = modal.querySelector('.ttsb-panel-shell');
    if (shell) renderPanelShell(shell, state);
}

export function closeFullPanelModal() {
    document.getElementById(MODAL_ID)?.remove();
}

export function installPanelActionListener(handler) {
    if (actionListenerInstalled) return;
    actionListenerInstalled = true;

    document.addEventListener('click', event => {
        const button = event.target.closest?.('[data-ttsb-action]');
        if (!button) return;
        const action = button.dataset.ttsbAction;
        if (!['update', 'parse', 'collapse', 'settings', 'close', 'open', 'list', 'numeric', 'image'].includes(action)) return;

        if (action === 'collapse') {
            const shell = button.closest('.ttsb-panel-shell');
            if (!shell) return;
            setPanelCollapsed(shell, !shell.classList.contains('ttsb-panel-collapsed'));
            return;
        }
        if (action === 'close') {
            closeFullPanelModal();
            return;
        }

        handler?.(action, {
            button,
            shell: button.closest('.ttsb-panel-shell'),
            event,
        });
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && isFullPanelModalOpen()) {
            closeFullPanelModal();
        }
    });
}

export function getModalElement() {
    return document.getElementById(MODAL_ID);
}

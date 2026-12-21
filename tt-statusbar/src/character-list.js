import { escapeHtml, truncate } from './text.js';

const MODAL_ID = 'ttsb-character-list-modal';

let callbacks = null;
let keydownBound = false;

function getModal() {
    return document.getElementById(MODAL_ID);
}

function isSafeImageUrl(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return false;
    return /^(?:https?:|data:image\/|blob:|\/)/i.test(raw) || /^[a-z0-9._~\-]+(?:\/|$)/i.test(raw);
}

function renderAvatar(entry) {
    if (isSafeImageUrl(entry.avatarUrl)) {
        return `<img class="ttsb-character-avatar-img" src="${escapeHtml(entry.avatarUrl)}" alt="" draggable="false">`;
    }
    const initial = Array.from(String(entry.name || '?').trim())[0] || '?';
    return `<span class="ttsb-character-avatar-fallback">${escapeHtml(initial)}</span>`;
}

function renderSummary(entry) {
    const state = entry.state;
    if (!entry.hasState || !state) return entry.messageId >= 0 ? '尚未初始化状态栏' : '当前聊天中还没有该角色的消息';
    const main = state.main || {};
    const parts = [];
    if (main.time) parts.push(String(main.time));
    if (main.loc) parts.push(String(main.loc));
    const love = Number(main.love);
    if (Number.isFinite(love)) parts.push(`好感 ${Math.round(love)}%`);
    return parts.join(' · ') || '已同步';
}

function renderBadge(entry) {
    if (entry.hasState) return '<span class="ttsb-character-badge ttsb-character-badge-ok">已同步</span>';
    if (entry.messageId >= 0) return '<span class="ttsb-character-badge ttsb-character-badge-idle">未初始化</span>';
    return '<span class="ttsb-character-badge ttsb-character-badge-off">暂无消息</span>';
}

function renderEntries(entries) {
    const list = getModal()?.querySelector('#ttsb-character-list');
    if (!list) return;
    if (!Array.isArray(entries) || entries.length === 0) {
        list.innerHTML = '<div class="ttsb-character-empty">当前聊天没有可显示的角色。点右上角「AI 识别角色」让 AI 阅读上下文补全。</div>';
        return;
    }
    list.innerHTML = entries.map(entry => `
        <button type="button" class="ttsb-character-item" data-ttsb-character-key="${escapeHtml(entry.key)}">
            <span class="ttsb-character-avatar">${renderAvatar(entry)}</span>
            <span class="ttsb-character-info">
                <span class="ttsb-character-name">${escapeHtml(entry.name || '未命名角色')}</span>
                <span class="ttsb-character-summary">${escapeHtml(truncate(renderSummary(entry), 120))}</span>
            </span>
            ${renderBadge(entry)}
        </button>
    `).join('');
}

export function updateCharacterList(entries) {
    if (callbacks) callbacks.entries = entries;
    renderEntries(entries);
}

export function setCharacterListStatus(text, type = 'idle') {
    const status = getModal()?.querySelector('#ttsb-character-list-status');
    if (!status) return;
    status.textContent = text || '';
    status.dataset.type = type;
}

export function isCharacterListOpen() {
    return Boolean(getModal());
}

export function closeCharacterList() {
    getModal()?.remove();
    callbacks = null;
    if (keydownBound) {
        document.removeEventListener('keydown', onKeydown);
        keydownBound = false;
    }
}

function onKeydown(event) {
    if (event.key === 'Escape' && getModal()) closeCharacterList();
}

export function openCharacterList({ entries, onSelect, onDiscover, onSettings, onClose }) {
    callbacks = { onSelect, onDiscover, onSettings, onClose };
    let modal = getModal();
    if (!modal) {
        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.className = 'ttsb-root ttsb-modal ttsb-character-list-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', '状态栏角色列表');
        modal.innerHTML = `
            <div class="ttsb-modal-backdrop" data-ttsb-character-list-action="close"></div>
            <div class="ttsb-modal-dialog ttsb-character-list-dialog">
                <div class="ttsb-panel-shell ttsb-character-list-shell">
                    <div class="ttsb-panel-head">
                        <div class="ttsb-panel-title">
                            <span class="ttsb-dot" aria-hidden="true"></span>
                            <span>状态栏 · 角色列表</span>
                            <span class="ttsb-activity">选择角色</span>
                        </div>
                        <div class="ttsb-panel-actions">
                            <button type="button" class="ttsb-btn" data-ttsb-character-list-action="discover" title="让 AI 阅读上下文识别主要角色">AI 识别角色</button>
                            <button type="button" class="ttsb-btn" data-ttsb-character-list-action="settings" title="打开扩展设置">⚙</button>
                            <button type="button" class="ttsb-btn" data-ttsb-character-list-action="close">关闭</button>
                        </div>
                    </div>
                    <div class="ttsb-panel-body ttsb-character-list-body">
                        <div class="ttsb-character-list-note">选择角色打开该角色的完整状态栏。每个聊天只显示当前聊天里的角色，不会跨聊天串用。没有角色时，可以点右上角「AI 识别角色」让 AI 阅读上下文补全。</div>
                        <div class="ttsb-character-list" id="ttsb-character-list"></div>
                        <div class="ttsb-settings-status" id="ttsb-character-list-status" data-type="idle"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', event => {
            const actionButton = event.target.closest?.('[data-ttsb-character-list-action]');
            if (actionButton) {
                const action = actionButton.dataset.ttsbCharacterListAction;
                const current = callbacks;
                if (action === 'settings') {
                    closeCharacterList();
                    current?.onSettings?.();
                } else if (action === 'close') {
                    closeCharacterList();
                    current?.onClose?.();
                } else if (action === 'discover') {
                    current?.onDiscover?.();
                }
                return;
            }

            const item = event.target.closest?.('[data-ttsb-character-key]');
            if (!item) return;
            const key = item.dataset.ttsbCharacterKey;
            const entry = callbacks?.entries?.find(item => item.key === key);
            if (!entry) return;
            const current = callbacks;
            closeCharacterList();
            current?.onSelect?.(entry);
        });
    }

    callbacks.entries = entries;
    if (!keydownBound) {
        document.addEventListener('keydown', onKeydown);
        keydownBound = true;
    }
    renderEntries(entries);
    return modal;
}

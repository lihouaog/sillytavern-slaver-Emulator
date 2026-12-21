import { truncate } from './text.js';

const MODAL_ID = 'ttsb-onboarding-modal';

let callbacks = null;
let keydownBound = false;

function getModal() {
    return document.getElementById(MODAL_ID);
}

function setStatus(text, type = 'idle') {
    const status = getModal()?.querySelector('#ttsb-onboarding-status');
    if (!status) return;
    status.textContent = text || '';
    status.dataset.type = type;
}

function isSafeImageUrl(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return false;
    return /^(?:https?:|data:image\/|blob:|\/)/i.test(raw) || /^[a-z0-9._~\-]+(?:\/|$)/i.test(raw);
}

function renderCharacter(state) {
    const modal = getModal();
    if (!modal) return;
    const character = state?.character || {};
    const main = state?.main || {};
    const avatar = modal.querySelector('#ttsb-onboarding-avatar');
    const name = modal.querySelector('#ttsb-onboarding-name');
    const desc = modal.querySelector('#ttsb-onboarding-desc');
    const meta = modal.querySelector('#ttsb-onboarding-meta');

    if (avatar) {
        if (isSafeImageUrl(character.avatar)) {
            avatar.src = character.avatar;
            avatar.hidden = false;
        } else {
            avatar.removeAttribute('src');
            avatar.hidden = true;
        }
    }
    if (name) name.textContent = character.name || main.name || '尚未读取角色信息';
    if (desc) desc.textContent = truncate(character.description || '点击“读取当前角色信息”，截获当前角色卡并初始化状态栏。', 600);
    if (meta) {
        const parts = [
            character.personality ? `性格：${truncate(character.personality, 140)}` : '',
            character.scenario ? `场景：${truncate(character.scenario, 140)}` : '',
        ].filter(Boolean);
        meta.textContent = parts.join(' · ') || (character.capturedAt ? `已记录于 ${character.capturedAt}` : '');
    }
}

export function updateOnboardingPage(state, settings) {
    const modal = getModal();
    if (!modal) return;
    renderCharacter(state);
    const insert = modal.querySelector('#ttsb-onboarding-insert');
    const scope = modal.querySelector('#ttsb-onboarding-scope');
    if (insert) insert.checked = settings?.insertIntoReplies === true;
    if (scope) scope.value = settings?.inlineScope === 'all' ? 'all' : 'latest';
}

export function updateOnboardingCharacter(character) {
    const modal = getModal();
    if (!modal) return;
    const currentState = {
        character,
        main: { name: character?.name || '' },
    };
    renderCharacter(currentState);
}

export function setOnboardingStatus(text, type = 'idle') {
    setStatus(text, type);
}

export function closeOnboardingPage() {
    getModal()?.remove();
    callbacks = null;
    if (keydownBound) {
        document.removeEventListener('keydown', onKeydown);
        keydownBound = false;
    }
}

function onKeydown(event) {
    if (event.key === 'Escape' && getModal()) closeOnboardingPage();
}

export function isOnboardingOpen() {
    return Boolean(getModal());
}

export function openOnboardingPage({ state, settings, onCapture, onSave, onOpenPanel, onClose }) {
    callbacks = { onCapture, onSave, onOpenPanel, onClose };
    let modal = getModal();
    if (!modal) {
        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.className = 'ttsb-root ttsb-modal ttsb-onboarding-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', '状态栏首次设置');
        modal.innerHTML = `
            <div class="ttsb-modal-backdrop" data-ttsb-onboarding-action="close"></div>
            <div class="ttsb-modal-dialog ttsb-onboarding-dialog">
                <div class="ttsb-panel-shell ttsb-onboarding-shell">
                    <div class="ttsb-panel-head">
                        <div class="ttsb-panel-title">
                            <span class="ttsb-dot" aria-hidden="true"></span>
                            <span>状态栏 · 首次设置</span>
                        </div>
                        <div class="ttsb-panel-actions">
                            <button type="button" class="ttsb-btn" data-ttsb-onboarding-action="close">关闭</button>
                        </div>
                    </div>
                    <div class="ttsb-panel-body ttsb-onboarding-body">
                        <div class="ttsb-onboarding-intro">
                            首次使用需要确认一次显示方式，并读取当前角色卡信息作为状态栏初始化数据。
                        </div>

                        <section class="ttsb-onboarding-section">
                            <div class="ttsb-onboarding-section-title">1. 角色信息</div>
                            <div class="ttsb-onboarding-character">
                                <img id="ttsb-onboarding-avatar" class="ttsb-onboarding-avatar" alt="角色头像">
                                <div class="ttsb-onboarding-character-text">
                                    <div id="ttsb-onboarding-name" class="ttsb-onboarding-name"></div>
                                    <div id="ttsb-onboarding-desc" class="ttsb-onboarding-desc"></div>
                                    <div id="ttsb-onboarding-meta" class="ttsb-onboarding-meta"></div>
                                </div>
                            </div>
                            <div class="ttsb-button-row">
                                <button type="button" class="menu_button ttsb-btn" data-ttsb-onboarding-action="capture">读取当前角色信息</button>
                            </div>
                        </section>

                        <section class="ttsb-onboarding-section">
                            <div class="ttsb-onboarding-section-title">2. 显示方式</div>
                            <label class="ttsb-check"><input type="checkbox" id="ttsb-onboarding-insert"> 插入到 AI 回复末尾</label>
                            <div class="ttsb-field">
                                <label for="ttsb-onboarding-scope">内联显示范围</label>
                                <select id="ttsb-onboarding-scope" class="text_pole ttsb-select">
                                    <option value="latest">仅最新一条 AI 回复</option>
                                    <option value="all">每条 AI 回复（长聊天可能变慢）</option>
                                </select>
                            </div>
                            <div class="ttsb-hint">不勾选时，状态栏不会插入 AI 回复；仍可点击 QR 栏的「状态栏」按钮或设置面板里的「打开首次设置向导」查看和调整。</div>
                        </section>

                        <div class="ttsb-button-row ttsb-onboarding-actions">
                            <button type="button" class="menu_button ttsb-btn" data-ttsb-onboarding-action="save">保存并开始</button>
                            <button type="button" class="menu_button ttsb-btn" data-ttsb-onboarding-action="open-panel">打开完整状态栏</button>
                        </div>
                        <div class="ttsb-settings-status" id="ttsb-onboarding-status" data-type="idle"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', async event => {
            const button = event.target.closest?.('[data-ttsb-onboarding-action]');
            if (!button) return;
            const action = button.dataset.ttsbOnboardingAction;
            if (action === 'close') {
                const onClose = callbacks?.onClose;
                closeOnboardingPage();
                onClose?.();
            } else if (action === 'capture') {
                setStatus('正在读取角色信息…', 'busy');
                try {
                    const character = await callbacks?.onCapture?.();
                    if (character) {
                        updateOnboardingCharacter(character);
                        setStatus('已读取并记录当前角色信息', 'ok');
                    } else {
                        setStatus('没有找到可读取的角色卡', 'error');
                    }
                } catch (error) {
                    setStatus(`读取失败：${error?.message || error}`, 'error');
                }
            } else if (action === 'save') {
                const insert = Boolean(modal.querySelector('#ttsb-onboarding-insert')?.checked);
                const scope = modal.querySelector('#ttsb-onboarding-scope')?.value === 'all' ? 'all' : 'latest';
                try {
                    await callbacks?.onSave?.({ insert, scope });
                } catch (error) {
                    setStatus(`保存失败：${error?.message || error}`, 'error');
                }
            } else if (action === 'open-panel') {
                await callbacks?.onOpenPanel?.();
            }
        });
    }

    if (!keydownBound) {
        document.addEventListener('keydown', onKeydown);
        keydownBound = true;
    }

    updateOnboardingPage(state, settings);
    return modal;
}

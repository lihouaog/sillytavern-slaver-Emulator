import {
    BODY_PERCENT_FIELDS,
    MAIN_PERCENT_FIELDS,
    RELATION_COUNT_FIELDS,
} from './schema.js';
import { escapeHtml } from './text.js';

const MODAL_ID = 'ttsb-numeric-editor-modal';

const MAIN_LABELS = {
    love: '好感度',
    obey: '服从度',
    depr: '堕落值',
};

const BODY_LABELS = {
    milkP: '奶水',
    urineP: '膀胱',
    fecesP: '肠道',
    axilHP: '腋毛',
    pubicHP: '阴毛',
    analHP: '肛毛',
    pregP: '受孕/孕期',
    nippleP: '乳头',
    clitP: '阴蒂',
    ureP: '尿道',
    vagP: '阴道',
    analP: '肛门',
    headP: '头部',
    torsoP: '躯干',
    lHandP: '左手',
    rHandP: '右手',
    lLegP: '左腿',
    rLegP: '右腿',
};

const RELATION_LABELS = {
    oralCount: '口腔',
    nippleCount: '乳房',
    ureCount: '尿道',
    vagCount: '阴道',
    analCount: '肛门',
};

let callbacks = null;
let keydownBound = false;

function getModal() {
    return document.getElementById(MODAL_ID);
}

function setStatus(text, type = 'idle') {
    const status = getModal()?.querySelector('#ttsb-numeric-editor-status');
    if (!status) return;
    status.textContent = text || '';
    status.dataset.type = type;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function setPath(target, path, value) {
    const parts = String(path).split('.');
    let current = target;
    for (let index = 0; index < parts.length - 1; index++) {
        const part = parts[index];
        if (current == null) return;
        current = current[part];
    }
    if (current == null) return;
    current[parts[parts.length - 1]] = value;
}

function numericField(field) {
    return `<label class="ttsb-numeric-field">
        <span>${escapeHtml(field.label)}</span>
        <input type="number" class="text_pole ttsb-input" data-ttsb-numeric-path="${escapeHtml(field.path)}" data-ttsb-numeric-min="${field.min}" data-ttsb-numeric-max="${field.max}" min="${field.min}" max="${field.max}" step="${field.step}" value="${escapeHtml(field.value)}">
    </label>`;
}

function section(title, fields) {
    if (!fields.length) return '';
    return `<section class="ttsb-numeric-section">
        <div class="ttsb-numeric-section-title">${escapeHtml(title)}</div>
        <div class="ttsb-numeric-grid">${fields.map(numericField).join('')}</div>
    </section>`;
}

function buildSections(state) {
    const main = state?.main || {};
    const body = state?.body || {};
    const relations = state?.relations || {};
    const relationList = Array.isArray(relations.relationList) ? relations.relationList : [];
    const profiles = Array.isArray(relations.reputationProfiles) ? relations.reputationProfiles : [];

    const mainFields = MAIN_PERCENT_FIELDS.map(key => ({
        path: `main.${key}`,
        label: MAIN_LABELS[key] || key,
        value: Number(main[key]) || 0,
        min: 0,
        max: 100,
        step: 1,
    }));
    const bodyFields = BODY_PERCENT_FIELDS.map(key => ({
        path: `body.${key}`,
        label: BODY_LABELS[key] || key,
        value: Number(body[key]) || 0,
        min: 0,
        max: 100,
        step: 1,
    }));
    const countFields = RELATION_COUNT_FIELDS.map(key => ({
        path: `relations.${key}`,
        label: RELATION_LABELS[key] || key,
        value: Number(relations[key]) || 0,
        min: 0,
        max: 10000000,
        step: 1,
    }));
    const relationLoveFields = relationList.map((entry, index) => ({
        path: `relations.relationList.${index}.love`,
        label: `${entry?.name || `角色 ${index + 1}`} 好感度`,
        value: Number(entry?.love) || 0,
        min: 0,
        max: 100,
        step: 1,
    }));
    const profileScoreFields = profiles.map((profile, index) => ({
        path: `relations.reputationProfiles.${index}.score`,
        label: `${profile?.title || `风评档案 ${index + 1}`} 风评指数`,
        value: Number(profile?.score) || 50,
        min: 1,
        max: 100,
        step: 1,
    }));

    return [
        section('主要状态', mainFields),
        section('肉体健康', bodyFields),
        section('关系经验次数', countFields),
        section('角色好感度', relationLoveFields),
        section('风评指数', profileScoreFields),
    ].join('');
}

function fillValues(state) {
    const modal = getModal();
    if (!modal) return;
    const sections = modal.querySelector('.ttsb-numeric-sections');
    if (sections) sections.innerHTML = buildSections(state);
}

export function isNumericEditorOpen() {
    return Boolean(getModal());
}

export function closeNumericEditor() {
    getModal()?.remove();
    callbacks = null;
    if (keydownBound) {
        document.removeEventListener('keydown', onKeydown);
        keydownBound = false;
    }
}

function onKeydown(event) {
    if (event.key === 'Escape' && getModal()) closeNumericEditor();
}

export function openNumericEditor({ state, characterName, canSave, onApply, onClose }) {
    callbacks = { state, characterName, canSave, onApply, onClose };
    let modal = getModal();
    if (!modal) {
        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.className = 'ttsb-root ttsb-modal ttsb-numeric-editor-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', '手动改写数值');
        modal.innerHTML = `
            <div class="ttsb-modal-backdrop" data-ttsb-numeric-action="close"></div>
            <div class="ttsb-modal-dialog ttsb-numeric-editor-dialog">
                <div class="ttsb-panel-shell ttsb-numeric-editor-shell">
                    <div class="ttsb-panel-head">
                        <div class="ttsb-panel-title">
                            <span class="ttsb-dot" aria-hidden="true"></span>
                            <span>手动数值</span>
                            <span class="ttsb-activity" id="ttsb-numeric-character"></span>
                        </div>
                        <div class="ttsb-panel-actions">
                            <button type="button" class="ttsb-btn" data-ttsb-numeric-action="close">关闭</button>
                        </div>
                    </div>
                    <div class="ttsb-panel-body ttsb-numeric-editor-body">
                        <div class="ttsb-numeric-note">直接修改数值；应用后会写入当前角色状态。空白或无效值会保持原值。</div>
                        <div class="ttsb-numeric-sections"></div>
                        <div class="ttsb-button-row">
                            <button type="button" class="menu_button ttsb-btn" data-ttsb-numeric-action="apply">应用数值</button>
                            <button type="button" class="menu_button ttsb-btn" data-ttsb-numeric-action="close">取消</button>
                        </div>
                        <div class="ttsb-settings-status" id="ttsb-numeric-editor-status" data-type="idle"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', async event => {
            const button = event.target.closest?.('[data-ttsb-numeric-action]');
            if (!button) return;
            const action = button.dataset.ttsbNumericAction;
            const current = callbacks;
            if (action === 'close') {
                closeNumericEditor();
                current?.onClose?.();
            } else if (action === 'apply') {
                if (!current) return;
                if (!current.canSave) {
                    setStatus('该角色没有可写入的消息或列表记录，无法保存。', 'error');
                    return;
                }
                const nextState = JSON.parse(JSON.stringify(current.state || {}));
                for (const input of modal.querySelectorAll('[data-ttsb-numeric-path]')) {
                    const raw = String(input.value ?? '').trim();
                    if (!raw) continue;
                    const number = Number(raw);
                    if (!Number.isFinite(number)) continue;
                    const min = Number(input.dataset.ttsbNumericMin);
                    const max = Number(input.dataset.ttsbNumericMax);
                    const value = clamp(Math.round(number), Number.isFinite(min) ? min : 0, Number.isFinite(max) ? max : 100);
                    setPath(nextState, input.dataset.ttsbNumericPath, value);
                }
                setStatus('正在保存数值…', 'busy');
                try {
                    await current.onApply?.(nextState);
                    closeNumericEditor();
                } catch (error) {
                    setStatus(`保存失败：${error?.message || error}`, 'error');
                }
            }
        });
    }

    const characterEl = modal.querySelector('#ttsb-numeric-character');
    if (characterEl) characterEl.textContent = String(characterName || '').slice(0, 40);
    fillValues(state);

    const applyButton = modal.querySelector('[data-ttsb-numeric-action="apply"]');
    if (applyButton) {
        applyButton.disabled = !canSave;
        applyButton.title = canSave ? '把数值写入当前角色状态' : '该角色没有可写入的消息或列表记录';
    }
    setStatus(canSave ? '' : '该角色没有可写入的消息或列表记录，无法保存。', canSave ? 'idle' : 'error');

    if (!keydownBound) {
        document.addEventListener('keydown', onKeydown);
        keydownBound = true;
    }
    return modal;
}

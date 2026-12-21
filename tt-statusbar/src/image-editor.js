import { truncate } from './text.js';

const MODAL_ID = 'ttsb-image-editor-modal';
const MAX_FILE_BYTES = 3 * 1024 * 1024;

let callbacks = null;
let keydownBound = false;

function getModal() {
    return document.getElementById(MODAL_ID);
}

function setStatus(text, type = 'idle') {
    const status = getModal()?.querySelector('#ttsb-image-editor-status');
    if (!status) return;
    status.textContent = text || '';
    status.dataset.type = type;
}

function isSafeImageUrl(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return false;
    return /^(?:https?:|data:image\/|blob:|\/)/i.test(raw) || /^[a-z0-9._~\-]+(?:\/|$)/i.test(raw);
}

function updatePreview(which) {
    const modal = getModal();
    if (!modal) return;
    const input = modal.querySelector(`#ttsb-image-${which}-url`);
    const image = modal.querySelector(`#ttsb-image-${which}-preview`);
    if (!input || !image) return;
    const value = input.value.trim();
    if (isSafeImageUrl(value)) {
        image.src = value;
        image.hidden = false;
    } else {
        image.removeAttribute('src');
        image.hidden = true;
    }
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('读取图片失败'));
        reader.readAsDataURL(file);
    });
}

function fillValues(state) {
    const modal = getModal();
    if (!modal) return;
    const charUrl = modal.querySelector('#ttsb-image-char-url');
    const bgUrl = modal.querySelector('#ttsb-image-bg-url');
    if (charUrl) charUrl.value = String(state?.main?.char || '');
    if (bgUrl) bgUrl.value = String(state?.main?.bg || '');
    updatePreview('char');
    updatePreview('bg');
}

export function updateImageEditor(state) {
    fillValues(state);
}

export function isImageEditorOpen() {
    return Boolean(getModal());
}

export function closeImageEditor() {
    getModal()?.remove();
    callbacks = null;
    if (keydownBound) {
        document.removeEventListener('keydown', onKeydown);
        keydownBound = false;
    }
}

function onKeydown(event) {
    if (event.key === 'Escape' && getModal()) closeImageEditor();
}

export function openImageEditor({ state, characterName, canSave, defaultChar, defaultBg, onApply, onClose }) {
    callbacks = { state, characterName, canSave, defaultChar, defaultBg, onApply, onClose };
    let modal = getModal();
    if (!modal) {
        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.className = 'ttsb-root ttsb-modal ttsb-image-editor-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', '状态栏图片设置');
        modal.innerHTML = `
            <div class="ttsb-modal-backdrop" data-ttsb-image-action="close"></div>
            <div class="ttsb-modal-dialog ttsb-image-editor-dialog">
                <div class="ttsb-panel-shell ttsb-image-editor-shell">
                    <div class="ttsb-panel-head">
                        <div class="ttsb-panel-title">
                            <span class="ttsb-dot" aria-hidden="true"></span>
                            <span>状态栏图片</span>
                            <span class="ttsb-activity" id="ttsb-image-editor-character"></span>
                        </div>
                        <div class="ttsb-panel-actions">
                            <button type="button" class="ttsb-btn" data-ttsb-image-action="close">关闭</button>
                        </div>
                    </div>
                    <div class="ttsb-panel-body ttsb-image-editor-body">
                        <div class="ttsb-image-editor-note">给当前角色的状态栏更换图片。可以粘贴 URL，也可以从本地导入图片；图片会写入该角色当前状态。</div>

                        <div class="ttsb-image-field">
                            <div class="ttsb-image-field-title">角色图</div>
                            <div class="ttsb-image-preview"><img id="ttsb-image-char-preview" alt="角色图预览" draggable="false"></div>
                            <input type="text" id="ttsb-image-char-url" class="text_pole ttsb-input ttsb-image-url" placeholder="https://... 或 data:image/..." spellcheck="false" autocomplete="off">
                            <input type="file" id="ttsb-image-char-file" class="ttsb-image-file" accept="image/*">
                        </div>

                        <div class="ttsb-image-field">
                            <div class="ttsb-image-field-title">背景图</div>
                            <div class="ttsb-image-preview"><img id="ttsb-image-bg-preview" alt="背景图预览" draggable="false"></div>
                            <input type="text" id="ttsb-image-bg-url" class="text_pole ttsb-input ttsb-image-url" placeholder="https://... 或 data:image/..." spellcheck="false" autocomplete="off">
                            <input type="file" id="ttsb-image-bg-file" class="ttsb-image-file" accept="image/*">
                        </div>

                        <div class="ttsb-button-row">
                            <button type="button" class="menu_button ttsb-btn" data-ttsb-image-action="apply">应用图片</button>
                            <button type="button" class="menu_button ttsb-btn" data-ttsb-image-action="reset-char">使用角色卡头像</button>
                            <button type="button" class="menu_button ttsb-btn" data-ttsb-image-action="reset-bg">使用当前背景</button>
                        </div>
                        <div class="ttsb-settings-status" id="ttsb-image-editor-status" data-type="idle"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', async event => {
            const actionButton = event.target.closest?.('[data-ttsb-image-action]');
            if (!actionButton) return;
            const action = actionButton.dataset.ttsbImageAction;
            const current = callbacks;
            if (action === 'close') {
                closeImageEditor();
                current?.onClose?.();
            } else if (action === 'apply') {
                const char = modal.querySelector('#ttsb-image-char-url')?.value.trim() || '';
                const bg = modal.querySelector('#ttsb-image-bg-url')?.value.trim() || '';
                setStatus('正在保存图片…', 'busy');
                try {
                    await current?.onApply?.({ char, bg });
                    closeImageEditor();
                } catch (error) {
                    setStatus(`保存失败：${error?.message || error}`, 'error');
                }
            } else if (action === 'reset-char') {
                const input = modal.querySelector('#ttsb-image-char-url');
                if (input) input.value = String(current?.defaultChar || '');
                updatePreview('char');
            } else if (action === 'reset-bg') {
                const input = modal.querySelector('#ttsb-image-bg-url');
                if (input) input.value = String(current?.defaultBg || '');
                updatePreview('bg');
            }
        });

        const bindFile = (which, fileInput, urlInput) => {
            fileInput?.addEventListener('change', async () => {
                const file = fileInput.files?.[0];
                if (!file) return;
                if (file.size > MAX_FILE_BYTES) {
                    setStatus('图片超过 3MB，请压缩后再导入，或改用图片 URL。', 'error');
                    fileInput.value = '';
                    return;
                }
                try {
                    const dataUrl = await readFileAsDataUrl(file);
                    if (urlInput) urlInput.value = dataUrl;
                    updatePreview(which);
                    setStatus(`已导入${which === 'char' ? '角色图' : '背景图'}`, 'ok');
                } catch (error) {
                    setStatus(`读取图片失败：${error?.message || error}`, 'error');
                }
            });
        };
        bindFile('char', modal.querySelector('#ttsb-image-char-file'), modal.querySelector('#ttsb-image-char-url'));
        bindFile('bg', modal.querySelector('#ttsb-image-bg-file'), modal.querySelector('#ttsb-image-bg-url'));

        modal.querySelector('#ttsb-image-char-url')?.addEventListener('input', () => updatePreview('char'));
        modal.querySelector('#ttsb-image-bg-url')?.addEventListener('input', () => updatePreview('bg'));
    }

    const characterEl = modal.querySelector('#ttsb-image-editor-character');
    if (characterEl) characterEl.textContent = truncate(characterName || '', 40);
    fillValues(state);

    const applyButton = modal.querySelector('[data-ttsb-image-action="apply"]');
    if (applyButton) {
        applyButton.disabled = !canSave;
        applyButton.title = canSave ? '把图片写入当前角色的状态' : '该角色在当前聊天中还没有消息，无法保存图片';
    }
    if (!canSave) {
        setStatus('该角色在当前聊天中还没有消息，无法保存图片。', 'error');
    } else {
        setStatus('', 'idle');
    }

    if (!keydownBound) {
        document.addEventListener('keydown', onKeydown);
        keydownBound = true;
    }
    return modal;
}

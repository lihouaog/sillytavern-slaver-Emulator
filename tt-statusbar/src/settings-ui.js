import { getSystemPrompt } from './config.js';
import { escapeHtml } from './text.js';

const SETTINGS_ID = 'ttsb-settings';

function valueOf(value) {
    return escapeHtml(value ?? '');
}

function checked(value) {
    return value ? 'checked' : '';
}

function selected(value, target) {
    return value === target ? 'selected' : '';
}

function buildHtml(settings) {
    const promptText = settings.systemPrompt || getSystemPrompt(settings);
    return `
        <div class="ttsb-settings-flags">
            <label class="ttsb-check"><input type="checkbox" id="ttsb-enabled" ${checked(settings.enabled)}> 启用状态栏</label>
            <label class="ttsb-check"><input type="checkbox" id="ttsb-auto-update" ${checked(settings.autoUpdate)}> 角色回复后自动改写</label>
            <label class="ttsb-check"><input type="checkbox" id="ttsb-auto-edit" ${checked(settings.autoUpdateOnEdit)}> 编辑回复后也改写</label>
            <label class="ttsb-check"><input type="checkbox" id="ttsb-auto-swipe" ${checked(settings.autoUpdateOnSwipe)}> 切换 swipe 后也改写</label>
        </div>

        <div class="ttsb-field">
            <label for="ttsb-source-mode">更新来源（自动更新时）</label>
            <select id="ttsb-source-mode" class="text_pole ttsb-select">
                <option value="ai" ${selected(settings.sourceMode, 'ai')}>独立 AI 改写（推荐）</option>
                <option value="tags" ${selected(settings.sourceMode, 'tags')}>解析四段状态标签（不调用 API）</option>
                <option value="auto" ${selected(settings.sourceMode, 'auto')}>四段标签齐全时用标签，否则调用 AI</option>
            </select>
            <div class="ttsb-hint">“解析标签”直接读取角色回复里的四个 [性奴…状态] 标签；插件用 JS 解析，不再受正则捕获组上限影响。</div>
        </div>

        <div class="ttsb-field">
            <label class="ttsb-check"><input type="checkbox" id="ttsb-insert-replies" ${checked(settings.insertIntoReplies)}> 插入到 AI 回复末尾</label>
            <div class="ttsb-hint">首次使用请点击 QR 栏的「状态栏」按钮，在状态栏页面里确认一次；之后也可以在这里修改。完整面板右上角的齿轮可以打开本设置。</div>
        </div>

        <div class="ttsb-field">
            <label for="ttsb-inline-scope">内联显示范围</label>
            <select id="ttsb-inline-scope" class="text_pole ttsb-select">
                <option value="latest" ${selected(settings.inlineScope, 'latest')}>仅最新一条 AI 回复</option>
                <option value="all" ${selected(settings.inlineScope, 'all')}>每条 AI 回复（长聊天可能变慢）</option>
            </select>
        </div>

        <div class="ttsb-button-row">
            <button type="button" class="menu_button ttsb-btn" id="ttsb-open-onboarding">打开首次设置向导</button>
            <button type="button" class="menu_button ttsb-btn" id="ttsb-open-character-list">打开角色列表</button>
            <button type="button" class="menu_button ttsb-btn" id="ttsb-ensure-qr">重新添加 QR 栏按钮</button>
        </div>
        <div class="ttsb-hint">插件会自动在 QR 栏添加「状态栏」按钮；点击打开状态栏页面。若没出现，确认 Quick Reply 扩展已启用，再点「重新添加 QR 栏按钮」。</div>
        <div class="ttsb-settings-status" id="ttsb-qr-status" data-type="idle"></div>

        <details class="ttsb-settings-section" open>
            <summary>接口设置</summary>
            <div class="ttsb-field">
                <label for="ttsb-endpoint">API 地址</label>
                <input type="text" id="ttsb-endpoint" class="text_pole ttsb-input" value="${valueOf(settings.endpoint)}"
                    placeholder="https://api.openai.com/v1 或 https://opencode.ai/inference/go/openai/v1" spellcheck="false" autocomplete="off">
                <div class="ttsb-hint">可填基础地址或完整端点。以 /v1 结尾会自动补全 /chat/completions 或 /responses。</div>
            </div>
            <div class="ttsb-field-row">
                <div class="ttsb-field">
                    <label for="ttsb-api-mode">接口类型</label>
                    <select id="ttsb-api-mode" class="text_pole ttsb-select">
                        <option value="chat" ${selected(settings.apiMode, 'chat')}>OpenAI Chat Completions</option>
                        <option value="responses" ${selected(settings.apiMode, 'responses')}>OpenAI Responses</option>
                    </select>
                </div>
                <div class="ttsb-field">
                    <label for="ttsb-model">模型名</label>
                    <input type="text" id="ttsb-model" class="text_pole ttsb-input" value="${valueOf(settings.model)}"
                        placeholder="例如 gpt-4o-mini / kimi-k3" spellcheck="false" autocomplete="off">
                </div>
            </div>
            <div class="ttsb-field">
                <label for="ttsb-api-key">API Key</label>
                <div class="ttsb-key-row">
                    <input type="password" id="ttsb-api-key" class="text_pole ttsb-input" value="${valueOf(settings.apiKey)}"
                        placeholder="留空则不自动添加 Authorization" spellcheck="false" autocomplete="new-password">
                    <button type="button" class="menu_button ttsb-btn" id="ttsb-toggle-key">显示</button>
                </div>
                <div class="ttsb-hint">如果接口要求的是 x-api-key 等非 Authorization 方式，请把 Key 留空，并在下面的请求头里手动添加。</div>
            </div>
            <div class="ttsb-field">
                <label for="ttsb-headers">额外请求头</label>
                <textarea id="ttsb-headers" class="text_pole ttsb-textarea" rows="5" spellcheck="false"
                    placeholder="# 每行一个，格式 Name: Value&#10;# 也支持 JSON：{&quot;X-Example&quot;:&quot;value&quot;}&#10;x-opencode-session: ttsb-demo">${valueOf(settings.headers)}</textarea>
                <div class="ttsb-hint">请求头会随请求发送。OpenCode Go 需要 <code>x-opencode-session</code>；如果地址是 opencode.ai 且你没写这个头，插件会自动补一个稳定的会话 ID。浏览器不允许脚本设置 User-Agent，需要时请通过代理或服务端转发。</div>
            </div>
            <div class="ttsb-field-row">
                <label class="ttsb-check"><input type="checkbox" id="ttsb-use-proxy" ${checked(settings.useProxy)}> 跨域时走 /proxy 代理</label>
                <label class="ttsb-check"><input type="checkbox" id="ttsb-auto-session" ${checked(settings.autoOpenCodeSession)}> 自动附加 OpenCode 会话头</label>
                <label class="ttsb-check"><input type="checkbox" id="ttsb-auto-register-mvu" ${checked(settings.autoRegisterMvuSchema)}> 自动注册 MVU Zod 状态结构</label>
            </div>
            <div class="ttsb-hint">状态变量保存在当前消息的 MVU <code>stat_data.statusbar</code>。开启自动注册后，插件会用 Zod 校验/补齐这些字段；关闭后下次加载不再注册，已注册的校验需要刷新页面才会移除。如果角色卡已有自己的 MVU Zod 结构，也可以在卡的 schema 里合并 <code>statusbar</code> 字段。</div>
            <div class="ttsb-button-row">
                <button type="button" class="menu_button ttsb-btn" id="ttsb-copy-schema">复制 MVU Zod 合并示例</button>
            </div>
            <div class="ttsb-field-row">
                <div class="ttsb-field">
                    <label for="ttsb-temperature">温度（-1 = 不发送）</label>
                    <input type="number" id="ttsb-temperature" class="text_pole ttsb-input" min="-1" max="2" step="0.1" value="${valueOf(settings.temperature)}">
                </div>
                <div class="ttsb-field">
                    <label for="ttsb-max-tokens">最大输出 tokens（0 = 不发送）</label>
                    <input type="number" id="ttsb-max-tokens" class="text_pole ttsb-input" min="0" max="32768" step="1" value="${valueOf(settings.maxTokens)}">
                </div>
                <div class="ttsb-field">
                    <label for="ttsb-history">携带历史消息条数</label>
                    <input type="number" id="ttsb-history" class="text_pole ttsb-input" min="1" max="50" step="1" value="${valueOf(settings.historyCount)}">
                </div>
                <div class="ttsb-field">
                    <label for="ttsb-reputation-profile-max">风评档案上限（1-50）</label>
                    <input type="number" id="ttsb-reputation-profile-max" class="text_pole ttsb-input" min="1" max="50" step="1" value="${valueOf(settings.reputationProfileMax)}">
                    <div class="ttsb-hint">AI 至少生成 1 条风评档案，最多生成这么多条；档案标题由 AI 动态生成。</div>
                </div>
                <div class="ttsb-field">
                    <label for="ttsb-timeout">超时（秒）</label>
                    <input type="number" id="ttsb-timeout" class="text_pole ttsb-input" min="5" max="300" step="1" value="${valueOf(settings.timeoutSeconds)}">
                </div>
            </div>
            <div class="ttsb-button-row">
                <button type="button" class="menu_button ttsb-btn" id="ttsb-test">测试 API</button>
                <button type="button" class="menu_button ttsb-btn" id="ttsb-update">立即 AI 改写</button>
                <button type="button" class="menu_button ttsb-btn" id="ttsb-parse">解析最新标签</button>
            </div>
            <div class="ttsb-settings-status" id="ttsb-settings-status" data-type="idle"></div>
        </details>

        <details class="ttsb-settings-section">
            <summary>改写提示词</summary>
            <div class="ttsb-field">
                <label for="ttsb-system-prompt">System Prompt</label>
                <textarea id="ttsb-system-prompt" class="text_pole ttsb-textarea" rows="12" spellcheck="false">${valueOf(promptText)}</textarea>
                <div class="ttsb-hint">留空或点“恢复默认”会使用内置提示词。当前状态和最近对话由插件自动附在 User 消息里。</div>
                <button type="button" class="menu_button ttsb-btn" id="ttsb-restore-prompt">恢复默认提示词</button>
            </div>
        </details>

        <details class="ttsb-settings-section">
            <summary>当前聊天状态 JSON</summary>
            <div class="ttsb-field">
                <textarea id="ttsb-state-json" class="text_pole ttsb-textarea" rows="12" spellcheck="false" placeholder="加载聊天后显示当前状态"></textarea>
                <div class="ttsb-button-row">
                    <button type="button" class="menu_button ttsb-btn" id="ttsb-apply-json">应用 JSON</button>
                    <button type="button" class="menu_button ttsb-btn" id="ttsb-clear-state">清空本聊天状态</button>
                </div>
                <div class="ttsb-hint">这里显示的是当前消息 MVU 变量中的 <code>stat_data.statusbar</code>。可以直接手改；应用后会重新校验数值、数组和缺失字段。清空只影响当前聊天。</div>
            </div>
        </details>

        <div class="ttsb-settings-note">
            提示：如果之前安装的四个状态栏正则仍然启用，请先禁用它们，避免同一回复里出现两套状态栏。
            状态栏变量现在存放在当前消息的 MVU 消息变量 <code>stat_data.statusbar</code> 中；MVU 未就绪时会临时回退到插件内部存储。
            API Key 会随酒馆用户设置保存在本地，请注意不要把它分享到公开仓库或截图里。
        </div>
    `;
}

function setStatus(container, text, type = 'idle') {
    const status = container.querySelector('#ttsb-settings-status');
    if (!status) return;
    status.textContent = text || '';
    status.dataset.type = type;
}

export function mountSettingsUI({ settings, onSettingsChange, actions }) {
    let container = document.getElementById(SETTINGS_ID);
    if (container) return container;
    const target = document.getElementById('extensions_settings') || document.getElementById('extensions_settings2');
    if (!target) return null;

    container = document.createElement('div');
    container.id = SETTINGS_ID;
    container.className = 'ttsb-settings';
    container.innerHTML = `
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <b>AI 状态栏 (TT)</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                ${buildHtml(settings)}
            </div>
        </div>
    `;
    target.appendChild(container);

    const notify = () => onSettingsChange?.(settings);
    const bindCheck = (id, key, onChange) => {
        const input = container.querySelector(`#${id}`);
        if (!input) return;
        input.addEventListener('change', () => {
            settings[key] = input.checked;
            if (onChange) onChange(input.checked);
            notify();
        });
    };
    const bindText = (id, key) => {
        const input = container.querySelector(`#${id}`);
        if (!input) return;
        input.addEventListener('input', () => {
            settings[key] = input.value;
            notify();
        });
    };
    const bindNumber = (id, key, integer = false) => {
        const input = container.querySelector(`#${id}`);
        if (!input) return;
        input.addEventListener('input', () => {
            const number = Number(input.value);
            settings[key] = Number.isFinite(number) ? (integer ? Math.round(number) : number) : input.value;
            notify();
        });
    };
    const bindSelect = (id, key) => {
        const select = container.querySelector(`#${id}`);
        if (!select) return;
        select.addEventListener('change', () => {
            settings[key] = select.value;
            notify();
        });
    };

    bindCheck('ttsb-enabled', 'enabled');
    bindCheck('ttsb-auto-update', 'autoUpdate');
    bindCheck('ttsb-auto-edit', 'autoUpdateOnEdit');
    bindCheck('ttsb-auto-swipe', 'autoUpdateOnSwipe');
    bindCheck('ttsb-use-proxy', 'useProxy');
    bindCheck('ttsb-auto-session', 'autoOpenCodeSession');
    bindCheck('ttsb-auto-register-mvu', 'autoRegisterMvuSchema');

    bindCheck('ttsb-insert-replies', 'insertIntoReplies');
    bindSelect('ttsb-source-mode', 'sourceMode');
    bindSelect('ttsb-api-mode', 'apiMode');
    bindSelect('ttsb-inline-scope', 'inlineScope');
    bindText('ttsb-endpoint', 'endpoint');
    bindText('ttsb-model', 'model');
    bindText('ttsb-api-key', 'apiKey');
    bindText('ttsb-headers', 'headers');
    bindText('ttsb-system-prompt', 'systemPrompt');
    bindNumber('ttsb-temperature', 'temperature');
    bindNumber('ttsb-max-tokens', 'maxTokens', true);
    bindNumber('ttsb-history', 'historyCount', true);
    bindNumber('ttsb-reputation-profile-max', 'reputationProfileMax', true);
    bindNumber('ttsb-timeout', 'timeoutSeconds', true);

    const copySchemaButton = container.querySelector('#ttsb-copy-schema');
    copySchemaButton?.addEventListener('click', async () => {
        const snippet = [
            "import { createStatusBarSchema } from '/scripts/extensions/third-party/tt-statusbar/src/status-schema.js';",
            '',
            'export const Schema = z.object({',
            '  // ...角色卡已有字段',
            '  statusbar: createStatusBarSchema(z),',
            '});',
        ].join('\n');
        try {
            await navigator.clipboard.writeText(snippet);
            setStatus(container, '已复制 MVU Zod 合并示例', 'ok');
        } catch (error) {
            if (typeof window.prompt === 'function') {
                window.prompt('复制下面的 MVU Zod 合并示例：', snippet);
            }
            setStatus(container, '无法自动复制，请从弹窗中手动复制', 'error');
        }
    });

    const openOnboardingButton = container.querySelector('#ttsb-open-onboarding');
    openOnboardingButton?.addEventListener('click', () => {
        actions.openOnboarding?.();
    });

    const openCharacterListButton = container.querySelector('#ttsb-open-character-list');
    openCharacterListButton?.addEventListener('click', () => {
        actions.openCharacterList?.();
    });

    const updateQrStatus = () => {
        const status = container.querySelector('#ttsb-qr-status');
        if (!status) return;
        const result = actions.getQrStatus?.();
        if (!result) return;
        status.textContent = result.text || '';
        status.dataset.type = result.type || 'idle';
    };
    updateQrStatus();
    setInterval(updateQrStatus, 2000);

    const ensureQrButton = container.querySelector('#ttsb-ensure-qr');
    ensureQrButton?.addEventListener('click', async () => {
        setStatus(container, '正在添加 QR 栏按钮…', 'busy');
        const ok = await actions.ensureQrButton?.();
        updateQrStatus();
        if (ok) setStatus(container, '已添加 QR 栏按钮', 'ok');
        else setStatus(container, '添加失败：请确认 Quick Reply 扩展已启用', 'error');
    });

    const toggleKey = container.querySelector('#ttsb-toggle-key');
    toggleKey?.addEventListener('click', () => {
        const input = container.querySelector('#ttsb-api-key');
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        toggleKey.textContent = showing ? '显示' : '隐藏';
    });

    const testButton = container.querySelector('#ttsb-test');
    testButton?.addEventListener('click', async () => {
        setStatus(container, '正在测试…', 'busy');
        try {
            const result = await actions.test?.();
            setStatus(container, result || '连接成功', 'ok');
        } catch (error) {
            setStatus(container, `测试失败：${error?.message || error}`, 'error');
        }
    });

    const updateButton = container.querySelector('#ttsb-update');
    updateButton?.addEventListener('click', async () => {
        try {
            await actions.update?.();
        } catch (error) {
            setStatus(container, `改写失败：${error?.message || error}`, 'error');
        }
    });

    const parseButton = container.querySelector('#ttsb-parse');
    parseButton?.addEventListener('click', async () => {
        try {
            await actions.parse?.();
        } catch (error) {
            setStatus(container, `解析失败：${error?.message || error}`, 'error');
        }
    });

    const applyButton = container.querySelector('#ttsb-apply-json');
    applyButton?.addEventListener('click', async () => {
        const textarea = container.querySelector('#ttsb-state-json');
        try {
            const result = await actions.applyJson?.(textarea?.value || '');
            if (result?.ok === false) throw new Error(result.error || 'JSON 无效');
            if (textarea) textarea.dataset.dirty = 'false';
            setStatus(container, result?.message || '状态已应用', 'ok');
        } catch (error) {
            setStatus(container, `应用失败：${error?.message || error}`, 'error');
        }
    });

    const clearButton = container.querySelector('#ttsb-clear-state');
    clearButton?.addEventListener('click', async () => {
        if (typeof window.confirm === 'function' && !window.confirm('清空当前聊天的状态栏变量？')) return;
        try {
            await actions.clear?.();
            setStatus(container, '当前聊天的状态已清空', 'ok');
        } catch (error) {
            setStatus(container, `清空失败：${error?.message || error}`, 'error');
        }
    });

    const restorePrompt = container.querySelector('#ttsb-restore-prompt');
    restorePrompt?.addEventListener('click', () => {
        const textarea = container.querySelector('#ttsb-system-prompt');
        if (!textarea) return;
        textarea.value = getSystemPrompt({ systemPrompt: '' });
        settings.systemPrompt = '';
        notify();
        setStatus(container, '已恢复默认提示词', 'ok');
    });

    const stateTextarea = container.querySelector('#ttsb-state-json');
    stateTextarea?.addEventListener('input', () => {
        stateTextarea.dataset.dirty = 'true';
    });

    return container;
}

export function refreshStateJson(state, force = false) {
    const container = document.getElementById(SETTINGS_ID);
    const textarea = container?.querySelector('#ttsb-state-json');
    if (!textarea) return;
    if (!force && textarea.dataset.dirty === 'true') return;
    textarea.value = JSON.stringify(state, null, 2);
    textarea.dataset.dirty = 'false';
}

export function setSettingsStatus(text, type = 'idle') {
    const container = document.getElementById(SETTINGS_ID);
    if (container) setStatus(container, text, type);
}

export function setSettingsBusy(busy) {
    const container = document.getElementById(SETTINGS_ID);
    if (!container) return;
    for (const id of ['ttsb-update', 'ttsb-parse', 'ttsb-test', 'ttsb-apply-json', 'ttsb-clear-state']) {
        const button = container.querySelector(`#${id}`);
        if (button) button.disabled = Boolean(busy);
    }
}

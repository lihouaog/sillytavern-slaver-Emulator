import { extension_settings, getContext } from '../../../extensions.js';
import { saveSettingsDebounced } from '../../../../script.js';
import { SlashCommandParser } from '../../../slash-commands/SlashCommandParser.js';
import { SlashCommand } from '../../../slash-commands/SlashCommand.js';

import {
    APP_NAMESPACE,
    buildUserPrompt,
    createDefaultState,
    normalizeState,
} from './src/schema.js';
import { getSystemPrompt, newSessionId, normalizeSettings } from './src/config.js';
import { findLatestAssistantMessageWithTags, parseStatusTags, stripStatusTags } from './src/tags.js';
import { callStatusModel, extractJsonObject, unwrapModelState } from './src/updater.js';
import { clearChatState, loadChatState, saveChatState } from './src/store.js';
import {
    findLatestAssistantIndex,
    findLatestMvuMessage,
    findLatestStatusMessage,
    getStatusAtMessage,
    registerMvuZodSchema,
    validateStatusWithZod,
    waitForMvu,
    waitForZod,
    writeStatusAtMessage,
} from './src/mvu.js';
import {
    closeFullPanelModal,
    installPanelActionListener,
    isFullPanelModalOpen,
    openFullPanelModal,
    setAllPanelActivity,
    setAllPanelBusy,
    updateFullPanelModal,
} from './src/panel.js';
import {
    closeOnboardingPage,
    isOnboardingOpen,
    openOnboardingPage,
    updateOnboardingPage,
} from './src/onboarding.js';
import {
    closeCharacterList,
    isCharacterListOpen,
    openCharacterList,
    setCharacterListStatus,
    updateCharacterList,
} from './src/character-list.js';
import {
    closeImageEditor,
    isImageEditorOpen,
    openImageEditor,
} from './src/image-editor.js';
import {
    closeNumericEditor,
    isNumericEditorOpen,
    openNumericEditor,
} from './src/numeric-editor.js';
import {
    getChatRoster,
    getDiscoveryAttempted,
    setDiscoveryAttempted,
    updateRosterState,
    upsertRosterEntry,
} from './src/roster.js';
import {
    buildCharacterDiscoverySystemPrompt,
    buildCharacterDiscoveryUserPrompt,
    parseCharacterDiscoveryResponse,
} from './src/discovery.js';
import { removeInlinePanels, renderInlinePanels } from './src/inline.js';
import {
    mountSettingsUI,
    refreshStateJson,
    setSettingsBusy,
    setSettingsStatus,
} from './src/settings-ui.js';
import { formatClock, isPlainObject, stripHtml, truncate } from './src/text.js';

const INLINE_SCAN_LIMIT = 200;
const INLINE_ALL_LIMIT = 20;
const CHARACTER_SCAN_LIMIT = 500;
const QR_SET_NAME = 'TT状态栏';
const QR_BUTTON_LABEL = '状态栏';
const SEX_TREND_ACTS = [
    { key: 'oral', label: '口腔', countKey: 'oralCount', evalKey: 'oralEval' },
    { key: 'nipple', label: '乳房', countKey: 'nippleCount', evalKey: 'nippleEval' },
    { key: 'ure', label: '尿道', countKey: 'ureCount', evalKey: 'ureEval' },
    { key: 'vag', label: '阴道', countKey: 'vagCount', evalKey: 'vagEval' },
    { key: 'anal', label: '肛门', countKey: 'analCount', evalKey: 'analEval' },
];

let settings = normalizeSettings(extension_settings[APP_NAMESPACE]);
let currentState = createDefaultState();
let panelContext = null;
let stateMeta = { updatedAt: 0, source: '', lastError: '' };
let lastActivity = { text: '待更新', type: 'idle', detail: '' };
let chatEpoch = 0;
let autoTimer = null;
let uiRefreshTimer = null;
let uiRetryTimer = null;
let quickReplyTimer = null;
let quickReplyPromise = null;
let quickReplyReady = false;
let characterDiscoveryBusy = false;
let slashCommandRegistered = false;
let eventsBound = false;
let queueBusy = false;
let mvuAvailable = false;
let mvuZodRegistered = false;
let chatObserver = null;
const queue = [];

function getContextSafe() {
    try {
        return getContext();
    } catch (error) {
        console.warn('[TT状态栏] 无法取得酒馆上下文。', error);
        return null;
    }
}

function loadSettings() {
    settings = normalizeSettings(extension_settings[APP_NAMESPACE]);
    if (!settings.opencodeSession) settings.opencodeSession = newSessionId();
    extension_settings[APP_NAMESPACE] = settings;
}

function normalizeSettingsInPlace() {
    const normalized = normalizeSettings(settings);
    Object.assign(settings, normalized);
    if (!settings.opencodeSession) settings.opencodeSession = newSessionId();
    extension_settings[APP_NAMESPACE] = settings;
}

function getUpdateMode() {
    if (settings.sourceMode === 'tags') return 'tags';
    if (settings.sourceMode === 'auto') return 'auto';
    return 'ai';
}

function getChatMessages() {
    const chat = getContextSafe()?.chat;
    return Array.isArray(chat) ? chat : [];
}

function getMessageById(messageId) {
    if (messageId && typeof messageId === 'object') return messageId;
    const chat = getChatMessages();
    const index = Number(messageId);
    if (Number.isInteger(index) && index >= 0 && index < chat.length) return chat[index];
    return chat[chat.length - 1] || null;
}

function getLatestAssistantMessage() {
    const chat = getChatMessages();
    for (let index = chat.length - 1; index >= 0; index--) {
        const message = chat[index];
        if (!message || message.is_user || message.is_system) continue;
        return message;
    }
    return null;
}

function parseLatestAssistantForAuto() {
    const message = getLatestAssistantMessage();
    if (!message) return null;
    const parsed = parseStatusTags(message.mes || message.text || '');
    return parsed.found ? parsed : null;
}

function buildHistoryMessages(ctx) {
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const limit = settings.historyCount;
    const selected = [];
    let totalLength = 0;

    for (let index = chat.length - 1; index >= 0 && selected.length < limit; index--) {
        const message = chat[index];
        if (!message || message.is_system) continue;
        const raw = String(message.mes || message.text || '');
        if (!raw.trim()) continue;
        let content = stripHtml(stripStatusTags(raw));
        if (!content) continue;
        content = truncate(content, 1500);
        if (selected.length && totalLength + content.length > 12000) break;

        const isUser = Boolean(message.is_user);
        const speaker = stripHtml(message.name || (isUser ? (ctx?.name1 || '用户') : (ctx?.name2 || '角色')));
        selected.unshift({
            role: isUser ? 'user' : 'assistant',
            speaker: speaker || (isUser ? '用户' : '角色'),
            content,
        });
        totalLength += content.length;
    }
    return selected;
}

async function testConnection() {
    const content = await callStatusModel({
        settings,
        systemPrompt: '你是连接测试助手。只回复：OK',
        userPrompt: '请只回复：OK',
        sessionId: settings.autoOpenCodeSession ? settings.opencodeSession : '',
    });
    const text = truncate(stripHtml(content).replace(/\s+/g, ' ').trim(), 120);
    return `连接成功：${text || 'OK'}`;
}

function getCurrentCharacter() {
    const ctx = getContextSafe();
    const characters = Array.isArray(ctx?.characters) ? ctx.characters : [];
    const id = Number(ctx?.characterId);
    if (Number.isInteger(id) && id >= 0 && characters[id]) return characters[id];
    return null;
}

function getCharacterAvatarUrl(character) {
    const file = String(character?.avatar || '').trim();
    if (!file) return '';
    if (/^(?:https?:|data:image\/|blob:|\/)/i.test(file)) return file;
    try {
        if (typeof window.__TAURITAVERN_THUMBNAIL__ === 'function') {
            return window.__TAURITAVERN_THUMBNAIL__('avatar', file);
        }
    } catch {
        // ignore and use generic path
    }
    return `/thumbnail?type=avatar&file=${encodeURIComponent(file)}`;
}

function getBackgroundUrl(ctx) {
    const file = String(ctx?.background || '').trim();
    if (!file) return '';
    if (/^(?:https?:|data:image\/|blob:|\/)/i.test(file)) return file;
    try {
        if (typeof window.__TAURITAVERN_BACKGROUND_PATH__ === 'function') {
            return window.__TAURITAVERN_BACKGROUND_PATH__(file);
        }
    } catch {
        // ignore and use generic path
    }
    return `/backgrounds/${encodeURIComponent(file)}`;
}

async function captureCharacterInfo() {
    const ctx = getContextSafe();
    const character = getCurrentCharacter();
    const name = String(ctx?.name2 || character?.name || currentState.character.name || '').trim();
    if (!name && !character) return null;

    const avatarUrl = getCharacterAvatarUrl(character);
    const backgroundUrl = getBackgroundUrl(ctx);
    const previous = currentState.character || {};
    const record = {
        name: name || previous.name || '',
        avatar: avatarUrl || previous.avatar || '',
        description: truncate(String(character?.description || previous.description || ''), 4000),
        personality: truncate(String(character?.personality || previous.personality || ''), 4000),
        scenario: truncate(String(character?.scenario || previous.scenario || ''), 4000),
        firstMessage: truncate(String(character?.first_mes || previous.firstMessage || ''), 4000),
        capturedAt: new Date().toISOString(),
    };

    currentState.character = record;
    if (record.name) currentState.main.name = record.name;
    if (record.avatar) currentState.main.char = record.avatar;
    if (backgroundUrl) currentState.main.bg = backgroundUrl;

    try {
        await persistState('character');
    } catch (error) {
        console.warn('[TT状态栏] 角色信息已截获，但写入状态失败。', error);
    }
    renderUi();
    if (isOnboardingOpen()) updateOnboardingPage(currentState, settings);
    setActivity('已读取角色信息', 'ok');
    return record;
}

function buildCharacterRecord(character, name, ctx) {
    const avatarUrl = getCharacterAvatarUrl(character);
    return {
        name: String(name || character?.name || '').trim(),
        avatar: avatarUrl,
        description: truncate(String(character?.description || ''), 4000),
        personality: truncate(String(character?.personality || ''), 4000),
        scenario: truncate(String(character?.scenario || ''), 4000),
        firstMessage: truncate(String(character?.first_mes || ''), 4000),
        capturedAt: new Date().toISOString(),
    };
}

function buildCharacterDefaultState(character, name, ctx) {
    const state = createDefaultState();
    const record = buildCharacterRecord(character, name, ctx);
    state.character = record;
    if (record.name) state.main.name = record.name;
    if (record.avatar) state.main.char = record.avatar;
    const backgroundUrl = getBackgroundUrl(ctx);
    if (backgroundUrl) state.main.bg = backgroundUrl;
    return state;
}

function capReputationProfiles(state) {
    const max = Math.max(1, Math.min(50, Number(settings.reputationProfileMax) || 10));
    if (state?.relations && Array.isArray(state.relations.reputationProfiles)) {
        state.relations.reputationProfiles = state.relations.reputationProfiles.slice(0, max);
        if (!state.relations.reputationProfiles.length) {
            state.relations.reputationProfiles = [{ title: '综合风评', content: '暂无风评档案' }];
        }
    }
    return state;
}

function getChatCharacterDescriptors() {
    const ctx = getContextSafe();
    const characters = Array.isArray(ctx?.characters) ? ctx.characters : [];
    const descriptors = [];
    const seen = new Set();
    const push = (character, name, avatarFile) => {
        const key = String(avatarFile || character?.avatar || name || '').trim();
        if (!key || seen.has(key)) return;
        seen.add(key);
        descriptors.push({
            key,
            name: String(name || character?.name || key).trim(),
            avatarFile: String(avatarFile || character?.avatar || '').trim(),
            character,
        });
    };

    if (ctx?.groupId) {
        const group = Array.isArray(ctx.groups)
            ? ctx.groups.find(item => String(item.id) === String(ctx.groupId))
            : null;
        const members = Array.isArray(group?.members) ? group.members : [];
        for (const avatar of members) {
            const character = characters.find(item => item?.avatar === avatar) || null;
            push(character, character?.name || avatar, avatar);
        }
    } else {
        const id = Number(ctx?.characterId);
        const character = Number.isInteger(id) && characters[id] ? characters[id] : null;
        push(character, ctx?.name2 || character?.name || '', character?.avatar || '');
    }

    return descriptors;
}

function collectCharacterEntries() {
    const ctx = getContextSafe();
    const chat = getChatMessages();
    const entries = getChatCharacterDescriptors().map(descriptor => ({
        ...descriptor,
        avatarUrl: getCharacterAvatarUrl(descriptor.character)
            || getCharacterAvatarUrl({ avatar: descriptor.avatarFile }),
        latestMessageId: -1,
        messageId: -1,
        hasState: false,
        state: null,
    }));

    const findEntry = (name, avatarFile, state) => {
        const avatars = [avatarFile].filter(Boolean);
        for (const entry of entries) {
            if (avatars.some(avatar => avatar && (avatar === entry.avatarFile || avatar === entry.character?.avatar))) {
                return entry;
            }
        }
        const names = [name, state?.character?.name, state?.main?.name].filter(Boolean);
        for (const entry of entries) {
            if (names.some(value => value && (value === entry.name || value === entry.character?.name))) {
                return entry;
            }
        }
        return null;
    };

    const start = Math.max(0, chat.length - CHARACTER_SCAN_LIMIT);
    for (let index = chat.length - 1; index >= start; index--) {
        const message = chat[index];
        if (!message || message.is_user || message.is_system) continue;
        const statusHit = mvuAvailable ? getStatusAtMessage(index) : null;
        const name = String(
            message.name
            || statusHit?.state?.character?.name
            || statusHit?.state?.main?.name
            || '',
        ).trim();
        const avatarFile = String(message.original_avatar || message.force_avatar || '').trim();
        let entry = findEntry(name, avatarFile, statusHit?.state);
        if (!entry && (name || avatarFile)) {
            entry = {
                key: avatarFile || name || `message-${index}`,
                name: name || avatarFile,
                avatarFile,
                character: null,
                avatarUrl: '',
                latestMessageId: -1,
                messageId: -1,
                hasState: false,
                state: null,
            };
            entries.push(entry);
        }
        if (!entry) continue;
        if (entry.latestMessageId < 0) entry.latestMessageId = index;
        if (statusHit && !entry.hasState) {
            entry.state = statusHit.state;
            entry.hasState = true;
            entry.messageId = index;
        }
    }

    const roster = getChatRoster(ctx);
    for (const rosterEntry of roster) {
        let entry = entries.find(item => (
            (rosterEntry.key && item.key === rosterEntry.key)
            || (rosterEntry.avatarFile && item.avatarFile === rosterEntry.avatarFile)
            || (rosterEntry.name && item.name === rosterEntry.name)
        ));
        if (!entry) {
            entry = {
                key: rosterEntry.key || rosterEntry.name,
                name: rosterEntry.name,
                avatarFile: rosterEntry.avatarFile,
                character: null,
                avatarUrl: rosterEntry.avatar,
                latestMessageId: -1,
                messageId: -1,
                hasState: false,
                state: null,
            };
            entries.push(entry);
        }
        entry.rosterKey = rosterEntry.key;
        if (!entry.avatarUrl && rosterEntry.avatar) entry.avatarUrl = rosterEntry.avatar;
        if (!entry.hasState && rosterEntry.state) {
            entry.state = rosterEntry.state;
            entry.hasState = true;
        }
    }

    for (const entry of entries) {
        if (entry.messageId < 0) entry.messageId = entry.latestMessageId;
        if (!entry.state) {
            entry.state = buildCharacterDefaultState(
                entry.character || { avatar: entry.avatarFile },
                entry.name,
                ctx,
            );
        }
        if (!entry.avatarUrl) {
            entry.avatarUrl = getCharacterAvatarUrl(entry.character)
                || getCharacterAvatarUrl({ avatar: entry.avatarFile })
                || entry.state?.main?.char
                || '';
        }
    }

    return entries;
}

function openCharacterPanel(entry) {
    if (!entry) return;
    if (isCharacterListOpen()) closeCharacterList();
    if (isImageEditorOpen()) closeImageEditor();
    if (isNumericEditorOpen()) closeNumericEditor();
    const state = entry.state || buildCharacterDefaultState(entry.character, entry.name, getContextSafe());
    panelContext = {
        messageId: entry.messageId,
        state,
        entry,
        hasState: entry.hasState === true,
        rosterKey: entry.rosterKey || null,
    };
    openFullPanelModal(state);
    setAllPanelActivity(lastActivity.text, lastActivity.type, lastActivity.detail);
    setAllPanelBusy(queueBusy);
}

async function discoverCharactersWithAi({ force = false } = {}) {
    if (characterDiscoveryBusy) return false;
    if (!settings.endpoint.trim() || !settings.model.trim()) {
        setCharacterListStatus('尚未配置 API；配置后可用 AI 识别角色', 'error');
        return false;
    }
    const ctx = getContextSafe();
    const epoch = chatEpoch;
    if (!force && getDiscoveryAttempted(ctx)) return false;

    characterDiscoveryBusy = true;
    setCharacterListStatus('正在阅读上下文识别角色…', 'busy');
    try {
        setDiscoveryAttempted(ctx, true);
        const history = buildHistoryMessages(ctx);
        const descriptors = getChatCharacterDescriptors();
        const knownCharacters = descriptors.map(item => ({
            name: item.name,
            avatarFile: item.avatarFile,
            description: item.character?.description || '',
            personality: item.character?.personality || '',
            scenario: item.character?.scenario || '',
            firstMessage: item.character?.first_mes || '',
        }));
        const existingRoster = getChatRoster(ctx).map(item => item.name);
        const content = await callStatusModel({
            settings,
            systemPrompt: buildCharacterDiscoverySystemPrompt(settings),
            userPrompt: buildCharacterDiscoveryUserPrompt({
                history,
                knownCharacters,
                existingRoster,
            }),
            sessionId: settings.autoOpenCodeSession ? settings.opencodeSession : '',
        });
        if (epoch !== chatEpoch) return false;
        const discovered = parseCharacterDiscoveryResponse(content);
        if (!discovered.length) throw new Error('AI 没有返回可用的角色');

        let added = 0;
        for (const item of discovered.slice(0, 8)) {
            const name = String(
                item?.name
                || item?.character?.name
                || item?.main?.name
                || '',
            ).trim();
            if (!name) continue;
            const known = descriptors.find(descriptor => descriptor.name === name) || null;
            const existing = getChatRoster(ctx).find(entry => entry.name === name) || null;
            const character = known?.character || null;
            const avatarFile = String(
                known?.avatarFile
                || item?.avatarFile
                || existing?.avatarFile
                || '',
            ).trim();
            const avatarUrl = String(
                (known
                    ? (getCharacterAvatarUrl(character) || getCharacterAvatarUrl({ avatar: avatarFile }))
                    : '')
                || item?.avatar
                || existing?.avatar
                || getCharacterAvatarUrl({ avatar: avatarFile })
                || '',
            ).trim();
            const rawState = item?.state || item?.statusbar || item?.status || item;
            const state = capReputationProfiles(normalizeState(rawState, existing?.state || createDefaultState()));
            state.character = {
                name,
                avatar: avatarUrl,
                description: truncate(String(item?.description || character?.description || existing?.description || ''), 4000),
                personality: truncate(String(item?.personality || character?.personality || existing?.personality || ''), 4000),
                scenario: truncate(String(item?.scenario || character?.scenario || existing?.scenario || ''), 4000),
                firstMessage: truncate(String(
                    item?.firstMessage
                    || item?.first_mes
                    || character?.first_mes
                    || existing?.firstMessage
                    || '',
                ), 4000),
                capturedAt: new Date().toISOString(),
            };
            state.main.name = name;
            if (avatarUrl) state.main.char = avatarUrl;
            if (!state.main.bg) {
                state.main.bg = getBackgroundUrl(ctx) || existing?.state?.main?.bg || '';
            }
            const key = known?.key || existing?.key || avatarFile || name;
            upsertRosterEntry(ctx, {
                key,
                name,
                avatarFile,
                avatar: avatarUrl,
                description: state.character.description,
                personality: state.character.personality,
                scenario: state.character.scenario,
                firstMessage: state.character.firstMessage,
                state,
                source: 'ai',
                updatedAt: Date.now(),
            });
            added += 1;
        }
        if (!added) throw new Error('AI 没有返回可用的角色');

        updateCharacterList(collectCharacterEntries());
        renderUi();
        setCharacterListStatus(`AI 已识别并添加 ${added} 个角色`, 'ok');
        setActivity(`AI 识别角色 ${added} 个`, 'ok');
        return true;
    } catch (error) {
        const message = error?.message || String(error);
        setCharacterListStatus(`AI 识别失败：${message}`, 'error');
        setActivity('AI 识别角色失败', 'error', message);
        return false;
    } finally {
        characterDiscoveryBusy = false;
    }
}

function openCharacterListPage() {
    if (isFullPanelModalOpen()) closeFullPanelModal();
    if (isOnboardingOpen()) closeOnboardingPage();
    if (isImageEditorOpen()) closeImageEditor();
    if (isNumericEditorOpen()) closeNumericEditor();
    const ctx = getContextSafe();
    const entries = collectCharacterEntries();
    openCharacterList({
        entries,
        onSelect: entry => openCharacterPanel(entry),
        onDiscover: () => discoverCharactersWithAi({ force: true }),
        onSettings: () => openSettingsPanel(),
        onClose: () => {},
    });

    const apiReady = Boolean(settings.endpoint.trim() && settings.model.trim());
    const hasState = entries.some(entry => entry.hasState);
    if (!apiReady) {
        setCharacterListStatus('尚未配置 API；配置后可用「AI 识别角色」补全角色', 'error');
    } else if (!hasState && !getDiscoveryAttempted(ctx) && !characterDiscoveryBusy) {
        void discoverCharactersWithAi();
    } else if (!hasState && getDiscoveryAttempted(ctx)) {
        setCharacterListStatus('还没有角色状态；可以点「AI 识别角色」重新识别', 'idle');
    }
}

function openOnboarding() {
    if (isFullPanelModalOpen()) closeFullPanelModal();
    if (isCharacterListOpen()) closeCharacterList();
    if (isImageEditorOpen()) closeImageEditor();
    if (isNumericEditorOpen()) closeNumericEditor();
    openOnboardingPage({
        state: currentState,
        settings,
        onCapture: captureCharacterInfo,
        onSave: saveOnboarding,
        onOpenPanel: async () => {
            closeOnboardingPage();
            openCharacterListPage();
        },
        onClose: () => {},
    });
    void captureCharacterInfo();
}

function openPanel() {
    if (!settings.onboardingCompleted) {
        openOnboarding();
        return;
    }
    openCharacterListPage();
}

function registerStatusBarSlashCommand() {
    if (slashCommandRegistered) return;
    try {
        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'ttsb-open',
            aliases: ['ttsb'],
            helpString: '打开 AI 状态栏面板。',
            callback: () => {
                openPanel();
                return '';
            },
        }));
        slashCommandRegistered = true;
    } catch (error) {
        console.warn('[TT状态栏] 注册 /ttsb-open 命令失败。', error);
    }
}

async function ensureQuickReplyButton({ force = false } = {}) {
    if (quickReplyReady && !force) return true;
    if (quickReplyPromise) return quickReplyPromise;
    const api = globalThis.quickReplyApi;
    if (!api) return false;

    quickReplyPromise = (async () => {
        try {
            let set = api.getSetByName(QR_SET_NAME);
            if (!set) {
                await api.createSet(QR_SET_NAME, { disableSend: false, placeBeforeInput: false, injectInput: false });
                set = api.getSetByName(QR_SET_NAME);
            }
            if (!set) return false;
            if (set.disableSend !== false) {
                await api.updateSet(QR_SET_NAME, { disableSend: false, placeBeforeInput: false, injectInput: false });
            }
            const existing = api.getQrByLabel(QR_SET_NAME, QR_BUTTON_LABEL);
            if (existing) {
                api.updateQuickReply(QR_SET_NAME, QR_BUTTON_LABEL, {
                    message: '/ttsb-open',
                    title: '打开 AI 状态栏',
                    icon: '',
                    showLabel: true,
                });
            } else {
                api.createQuickReply(QR_SET_NAME, QR_BUTTON_LABEL, {
                    message: '/ttsb-open',
                    title: '打开 AI 状态栏',
                    icon: '',
                    showLabel: true,
                });
            }
            if (!api.listGlobalSets().includes(QR_SET_NAME)) {
                api.addGlobalSet(QR_SET_NAME, true);
            }
            quickReplyReady = true;
            return true;
        } catch (error) {
            console.warn('[TT状态栏] 创建 QR 栏按钮失败。', error);
            return false;
        }
    })();

    try {
        return await quickReplyPromise;
    } finally {
        quickReplyPromise = null;
    }
}

function setupQuickReplyButton() {
    registerStatusBarSlashCommand();
    if (quickReplyReady) return;
    void ensureQuickReplyButton().then(ok => {
        if (ok || quickReplyTimer) return;
        quickReplyTimer = setInterval(async () => {
            const done = await ensureQuickReplyButton();
            if (done) {
                clearInterval(quickReplyTimer);
                quickReplyTimer = null;
            }
        }, 1000);
    });
}

function getQrButtonStatus() {
    const api = globalThis.quickReplyApi;
    if (!api) return { text: 'QR 栏按钮：未检测到 Quick Reply 扩展', type: 'error' };
    try {
        const qr = api.getQrByLabel(QR_SET_NAME, QR_BUTTON_LABEL);
        if (!qr) return { text: 'QR 栏按钮：未添加，可点「重新添加 QR 栏按钮」', type: 'error' };
        if (!api.listGlobalSets().includes(QR_SET_NAME)) {
            return { text: 'QR 栏按钮：已创建但未启用，可点「重新添加 QR 栏按钮」', type: 'warn' };
        }
        return { text: 'QR 栏按钮：已添加（状态栏）', type: 'ok' };
    } catch (error) {
        return { text: `QR 栏按钮：检查失败（${error?.message || error}）`, type: 'error' };
    }
}

async function saveOnboarding({ insert, scope }) {
    settings.insertIntoReplies = Boolean(insert);
    settings.inlineScope = scope === 'all' ? 'all' : 'latest';
    settings.onboardingCompleted = true;
    normalizeSettingsInPlace();
    extension_settings[APP_NAMESPACE] = settings;
    saveSettingsDebounced();
    await captureCharacterInfo();
    closeOnboardingPage();
    renderUi();
    openCharacterListPage();
    setActivity('首次设置完成', 'ok');
}

function exposeApi() {
    window.__TT_STATUS_BAR__ = {
        version: '1.9.0',
        openPanel,
        openOnboarding,
        openSettings: openSettingsPanel,
        getState: () => currentState,
        getSexTrends,
        isEnabled: () => settings.enabled,
        isOnboardingCompleted: () => settings.onboardingCompleted,
        captureCharacter: captureCharacterInfo,
    };
}

function getTargetMessageId() {
    const chat = getChatMessages();
    if (!chat.length) return -1;
    const latestStatus = findLatestStatusMessage(chat.length);
    if (latestStatus) return latestStatus.messageId;
    const latestMvu = findLatestMvuMessage(chat.length);
    if (latestMvu) return latestMvu.messageId;
    return -1;
}

async function loadLatestState() {
    if (mvuAvailable) {
        const chat = getChatMessages();
        const hit = findLatestStatusMessage(chat.length);
        if (hit) {
            currentState = hit.state;
            stateMeta = { updatedAt: 0, source: 'mvu', lastError: '' };
            return { source: 'mvu', messageId: hit.messageId };
        }
    }

    const record = await loadChatState(getContextSafe());
    currentState = record.state;
    stateMeta = record;
    return {
        source: record.updatedAt ? 'fallback' : '',
        updatedAt: record.updatedAt,
    };
}

async function ensureMvuStatusInitialized() {
    if (!mvuAvailable) return false;
    const chat = getChatMessages();
    if (!chat.length) return false;
    const latestMvu = findLatestMvuMessage(chat.length);
    if (!latestMvu) return false;
    if (getStatusAtMessage(latestMvu.messageId)) return false;

    const state = validateStatusWithZod(currentState);
    currentState = state;
    await writeStatusAtMessage(latestMvu.messageId, state);
    stateMeta = { updatedAt: Date.now(), source: 'mvu-init', lastError: '' };
    return true;
}

async function persistState(source, epoch = chatEpoch) {
    if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换' };
    stateMeta = { updatedAt: Date.now(), source, lastError: '' };

    if (mvuAvailable) {
        const targetId = getTargetMessageId();
        if (targetId >= 0) {
            try {
                const validated = validateStatusWithZod(currentState);
                currentState = validated;
                await writeStatusAtMessage(targetId, currentState);
                if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换' };
                refreshStateJson(currentState);
                return { ok: true, source: 'mvu', messageId: targetId };
            } catch (error) {
                console.warn('[TT状态栏] 写入 MVU 变量失败，回退到插件内部存储。', error);
            }
        }
    }

    const saved = await saveChatState(getContextSafe(), currentState, stateMeta);
    if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换' };
    refreshStateJson(currentState);
    return { ok: saved, source: 'fallback', message: '已写入插件内部存储' };
}

function refreshCurrentStateFromChat() {
    if (!mvuAvailable) return;
    const chat = getChatMessages();
    const hit = findLatestStatusMessage(chat.length);
    if (hit) currentState = hit.state;
}

async function writeStateForTarget(messageId, state, source, epoch = chatEpoch) {
    if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换' };
    if (!Number.isInteger(Number(messageId)) || Number(messageId) < 0) {
        return { ok: false, message: '没有可写入的消息' };
    }
    const targetId = Number(messageId);
    const normalized = normalizeState(state);

    if (mvuAvailable) {
        try {
            const validated = validateStatusWithZod(normalized);
            await writeStatusAtMessage(targetId, validated);
            if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换' };
            stateMeta = { updatedAt: Date.now(), source, lastError: '' };
            refreshCurrentStateFromChat();
            return { ok: true, state: validated, source: 'mvu', messageId: targetId };
        } catch (error) {
            console.warn('[TT状态栏] 写入指定消息的 MVU 变量失败，回退到插件内部存储。', error);
        }
    }

    currentState = normalized;
    stateMeta = { updatedAt: Date.now(), source, lastError: '' };
    const saved = await saveChatState(getContextSafe(), normalized, stateMeta);
    if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换' };
    return {
        ok: saved,
        state: normalized,
        source: 'fallback',
        messageId: targetId,
        message: saved ? '' : '状态写入失败',
    };
}

function writeRosterState(rosterKey, state, source, ctx = getContextSafe()) {
    if (!rosterKey) return { ok: false, message: '缺少角色标识' };
    const updated = updateRosterState(ctx, rosterKey, state, source);
    if (!updated) return { ok: false, message: '角色列表里找不到该角色' };
    stateMeta = { updatedAt: Date.now(), source, lastError: '' };
    return { ok: true, state: updated.state, source: 'roster', rosterKey };
}

function parseTrendTimestamp(message, index, chatLength) {
    const raw = message?.send_date
        || message?.extra?.send_date
        || message?.create_date
        || message?.timestamp;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
        return raw < 1e12 ? raw * 1000 : raw;
    }
    if (typeof raw === 'string' && raw.trim()) {
        const parsed = Date.parse(raw);
        if (Number.isFinite(parsed)) return parsed;
    }
    return Date.now() - Math.max(0, chatLength - index) * 60000;
}

function getSexTrends(state) {
    const relations = state?.relations || {};
    const characterName = String(state?.character?.name || state?.main?.name || '').trim();
    const chat = getChatMessages();
    const now = Date.now();
    const pointsByAct = Object.fromEntries(SEX_TREND_ACTS.map(act => [act.key, []]));
    const start = Math.max(0, chat.length - 500);
    for (let index = start; index < chat.length; index++) {
        const message = chat[index];
        if (!message || message.is_user || message.is_system) continue;
        const messageName = String(message.name || '').trim();
        if (characterName && messageName && messageName !== characterName) continue;
        const hit = mvuAvailable ? getStatusAtMessage(index) : null;
        if (!hit) continue;
        const time = parseTrendTimestamp(message, index, chat.length);
        for (const act of SEX_TREND_ACTS) {
            const count = Number(hit.state?.relations?.[act.countKey]) || 0;
            const list = pointsByAct[act.key];
            const previous = list[list.length - 1];
            if (!previous || count !== previous.count) {
                list.push({ t: time, count });
            }
        }
    }

    const acts = {};
    for (const act of SEX_TREND_ACTS) {
        const count = Number(relations[act.countKey]) || 0;
        const points = pointsByAct[act.key];
        if (!points.length || points[points.length - 1].count !== count) {
            points.push({ t: now, count });
        }
        points.sort((a, b) => a.t - b.t);
        acts[act.key] = {
            label: act.label,
            count,
            eval: String(relations[act.evalKey] || '—'),
            points,
        };
    }
    return { characterName, now, acts };
}

function setActivity(text, type = 'idle', detail = '') {
    lastActivity = { text: text || '', type, detail: detail || '' };
    setAllPanelActivity(lastActivity.text, lastActivity.type, lastActivity.detail);
    setSettingsStatus(lastActivity.text, lastActivity.type);
}

function setBusyUi(busy) {
    setAllPanelBusy(busy);
    setSettingsBusy(busy);
}

function computeInlineItems() {
    const chat = getChatMessages();
    if (!chat.length) return [];
    const latestAssistant = findLatestAssistantIndex(chat);
    if (latestAssistant < 0) return [];

    if (settings.inlineScope === 'latest') {
        let state = currentState;
        if (mvuAvailable) {
            const hit = findLatestStatusMessage(chat.length);
            if (hit) state = hit.state;
        }
        return [{ messageId: latestAssistant, state }];
    }

    const items = [];
    let lastState = null;
    const start = Math.max(0, chat.length - INLINE_SCAN_LIMIT);
    for (let index = start; index < chat.length; index++) {
        const message = chat[index];
        if (!message) continue;
        if (mvuAvailable) {
            const hit = getStatusAtMessage(index);
            if (hit) lastState = hit.state;
        }
        if (message.is_user || message.is_system) continue;
        if (lastState) items.push({ messageId: index, state: lastState });
    }

    if (!items.length) {
        let state = currentState;
        if (mvuAvailable) {
            const hit = findLatestStatusMessage(chat.length);
            if (hit) state = hit.state;
        }
        return [{ messageId: latestAssistant, state }];
    }
    return items.slice(-INLINE_ALL_LIMIT);
}

function renderUi() {
    if (!settings.enabled) {
        removeInlinePanels();
        closeFullPanelModal();
        closeOnboardingPage();
        closeCharacterList();
        closeImageEditor();
        closeNumericEditor();
    } else if (settings.insertIntoReplies) {
        renderInlinePanels(computeInlineItems());
    } else {
        removeInlinePanels();
    }

    if (isFullPanelModalOpen()) {
        if (panelContext && Number(panelContext.messageId) >= 0 && mvuAvailable) {
            const hit = getStatusAtMessage(panelContext.messageId);
            if (hit) {
                panelContext.state = hit.state;
                panelContext.hasState = true;
            } else if (panelContext.rosterKey) {
                const rosterEntry = getChatRoster(getContextSafe()).find(item => item.key === panelContext.rosterKey);
                if (rosterEntry?.state) {
                    panelContext.state = rosterEntry.state;
                    panelContext.hasState = true;
                }
            }
        } else if (panelContext?.rosterKey) {
            const rosterEntry = getChatRoster(getContextSafe()).find(item => item.key === panelContext.rosterKey);
            if (rosterEntry?.state) {
                panelContext.state = rosterEntry.state;
                panelContext.hasState = true;
            }
        }
        updateFullPanelModal(panelContext?.state || currentState);
    }
    if (isOnboardingOpen()) {
        updateOnboardingPage(currentState, settings);
    }
    if (isCharacterListOpen()) {
        updateCharacterList(collectCharacterEntries());
    }

    setAllPanelActivity(lastActivity.text, lastActivity.type, lastActivity.detail);
    setAllPanelBusy(queueBusy);
    refreshStateJson(currentState);
}

function scheduleUiRefresh(delay = 250) {
    clearTimeout(uiRefreshTimer);
    uiRefreshTimer = setTimeout(() => {
        uiRefreshTimer = null;
        renderUi();
    }, delay);
}

function isOwnMutation(mutation) {
    const target = mutation.target;
    const element = target?.nodeType === 1 ? target : target?.parentElement;
    if (element?.closest?.('.ttsb-root') || element?.closest?.('.ttsb-inline-host')) return true;

    const nodes = [...(mutation.addedNodes || []), ...(mutation.removedNodes || [])];
    if (!nodes.length) return false;
    return nodes.every(node => node?.nodeType === 1 && node.classList?.contains('ttsb-inline-host'));
}

function observeChat() {
    const chat = document.getElementById('chat');
    if (!chat) return;
    if (chatObserver) chatObserver.disconnect();
    chatObserver = new MutationObserver(mutations => {
        if (!settings.enabled || !settings.insertIntoReplies) return;
        if (document.body?.dataset?.generating === 'true') return;
        if (mutations.every(isOwnMutation)) return;
        scheduleUiRefresh(250);
    });
    chatObserver.observe(chat, {
        childList: true,
        subtree: true,
        characterData: true,
    });
}

function openSettingsPanel() {
    if (isFullPanelModalOpen()) closeFullPanelModal();
    if (isCharacterListOpen()) closeCharacterList();
    if (isImageEditorOpen()) closeImageEditor();
    if (isNumericEditorOpen()) closeNumericEditor();
    let panel = document.getElementById('ttsb-settings');
    if (!panel) {
        ensureUi();
        panel = document.getElementById('ttsb-settings');
    }
    if (!panel) {
        setActivity('找不到设置面板', 'error');
        return;
    }

    const drawerContent = panel.querySelector('.inline-drawer-content');
    if (drawerContent && window.getComputedStyle(drawerContent).display === 'none') {
        panel.querySelector('.inline-drawer-toggle')?.click();
    }

    const drawer = document.getElementById('rm_extensions_block');
    if (drawer && drawer.classList.contains('closedDrawer')) {
        const toggle = document.querySelector('#extensions-settings-button .drawer-toggle')
            || document.querySelector('#extensions-settings-button .drawer-icon');
        toggle?.click();
    } else if (!drawer) {
        document.querySelector('#extensions-settings-button .drawer-toggle')?.click();
    }

    setTimeout(() => {
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        panel.classList.add('ttsb-highlight');
        setTimeout(() => panel.classList.remove('ttsb-highlight'), 1600);
    }, 350);
}

function openImageEditorForPanel() {
    if (isNumericEditorOpen()) closeNumericEditor();
    const state = panelContext?.state || currentState;
    const entry = panelContext?.entry;
    const ctx = getContextSafe();
    const characterName = entry?.name || state.character?.name || state.main?.name || '当前角色';
    const canSave = (Number.isInteger(Number(panelContext?.messageId)) && Number(panelContext?.messageId) >= 0)
        || Boolean(panelContext?.rosterKey);
    const defaultChar = state.character?.avatar
        || getCharacterAvatarUrl(entry?.character)
        || state.main?.char
        || '';
    const defaultBg = getBackgroundUrl(ctx) || state.main?.bg || '';

    openImageEditor({
        state,
        characterName,
        canSave,
        defaultChar,
        defaultBg,
        onApply: async ({ char, bg }) => {
            if (!panelContext) throw new Error('没有可写入的角色');
            const nextState = normalizeState({
                ...panelContext.state,
                main: {
                    ...(panelContext.state?.main || {}),
                    char: char || '',
                    bg: bg || '',
                },
            }, panelContext.state);
            let result;
            if (panelContext.messageId >= 0) {
                result = await writeStateForTarget(panelContext.messageId, nextState, 'image');
            } else if (panelContext.rosterKey) {
                result = writeRosterState(panelContext.rosterKey, nextState, 'image', ctx);
            } else {
                throw new Error('该角色没有可写入的消息或列表记录');
            }
            if (!result.ok) throw new Error(result.message || '图片写入失败');
            panelContext.state = result.state || nextState;
            panelContext.hasState = true;
            renderUi();
            setActivity('图片已更新', 'ok');
        },
        onClose: () => {},
    });
}

function openNumericEditorForPanel() {
    if (isImageEditorOpen()) closeImageEditor();
    const state = panelContext?.state || currentState;
    const entry = panelContext?.entry;
    const characterName = entry?.name || state.character?.name || state.main?.name || '当前角色';
    const canSave = (Number.isInteger(Number(panelContext?.messageId)) && Number(panelContext?.messageId) >= 0)
        || Boolean(panelContext?.rosterKey);

    openNumericEditor({
        state,
        characterName,
        canSave,
        onApply: async nextState => {
            if (!panelContext) throw new Error('没有可写入的角色');
            let result;
            if (panelContext.messageId >= 0) {
                result = await writeStateForTarget(panelContext.messageId, nextState, 'manual');
            } else if (panelContext.rosterKey) {
                result = writeRosterState(panelContext.rosterKey, nextState, 'manual');
            } else {
                throw new Error('该角色没有可写入的消息或列表记录');
            }
            if (!result.ok) throw new Error(result.message || '数值写入失败');
            panelContext.state = result.state || nextState;
            panelContext.hasState = true;
            renderUi();
            setActivity('数值已手动更新', 'ok');
        },
        onClose: () => {},
    });
}

function handlePanelAction(action, context) {
    const isModal = context?.shell?.dataset?.ttsbVariant === 'modal';
    const target = isModal ? panelContext : null;
    if (action === 'update') {
        if (target && target.messageId < 0 && !target.rosterKey) {
            setActivity('该角色暂无消息，无法改写', 'idle');
            return;
        }
        void scheduleUpdate('ai', target);
    } else if (action === 'parse') {
        if (target && target.messageId < 0) {
            setActivity('该角色暂无消息，无法解析标签', 'idle');
            return;
        }
        void scheduleUpdate('tags', target);
    } else if (action === 'settings') {
        openSettingsPanel();
    } else if (action === 'list') {
        openCharacterListPage();
    } else if (action === 'numeric') {
        openNumericEditorForPanel();
    } else if (action === 'image') {
        openImageEditorForPanel();
    }
}

function ensureUi() {
    installPanelActionListener(handlePanelAction);
    exposeApi();
    setupQuickReplyButton();
    renderUi();

    const hadSettingsPanel = Boolean(document.getElementById('ttsb-settings'));
    const mounted = mountSettingsUI({
        settings,
        onSettingsChange,
        actions,
    });
    if (mounted && !hadSettingsPanel) {
        refreshStateJson(currentState, true);
    }
    observeChat();

    const chatReady = Boolean(document.getElementById('chat'));
    if ((!mounted || !chatReady) && !uiRetryTimer) {
        uiRetryTimer = setTimeout(() => {
            uiRetryTimer = null;
            ensureUi();
        }, 1000);
    } else if (mounted && chatReady && uiRetryTimer) {
        clearTimeout(uiRetryTimer);
        uiRetryTimer = null;
    }
}

function onSettingsChange() {
    normalizeSettingsInPlace();
    if (!settings.enabled) cancelQueued('状态栏已停用');
    if (isOnboardingOpen()) updateOnboardingPage(currentState, settings);
    renderUi();
    saveSettingsDebounced();

    if (settings.autoRegisterMvuSchema && !mvuZodRegistered && mvuAvailable) {
        void registerMvuZodSchema().then(ok => {
            mvuZodRegistered = ok;
        });
    }
}

function scheduleAutoUpdate(delay = 650) {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
        autoTimer = null;
        if (!settings.enabled || !settings.autoUpdate) return;
        const mode = settings.sourceMode === 'tags' ? 'tags-latest' : getUpdateMode();
        void scheduleUpdate(mode);
    }, delay);
}

function onMessageEvent(kind, messageId) {
    if (!settings.enabled) return;
    const message = getMessageById(messageId);
    if (message?.is_user) return;

    if (mvuAvailable) {
        void ensureMvuStatusInitialized()
            .then(changed => {
                if (changed) scheduleUiRefresh(150);
            })
            .catch(error => console.warn('[TT状态栏] 同步最新楼层 MVU 状态失败。', error));
    }
    scheduleUiRefresh(300);

    if (kind === 'received' && settings.autoUpdate) {
        scheduleAutoUpdate(650);
    } else if (kind === 'edited' && settings.autoUpdate && settings.autoUpdateOnEdit) {
        scheduleAutoUpdate(650);
    } else if (kind === 'swiped' && settings.autoUpdate && settings.autoUpdateOnSwipe) {
        scheduleAutoUpdate(650);
    }
}

function onChatChanged() {
    chatEpoch += 1;
    clearTimeout(autoTimer);
    autoTimer = null;
    clearTimeout(uiRefreshTimer);
    uiRefreshTimer = null;
    cancelQueued('聊天已切换');
    closeFullPanelModal();
    closeOnboardingPage();
    closeCharacterList();
    closeImageEditor();
    closeNumericEditor();
    panelContext = null;
    removeInlinePanels();
    void loadCurrentChat().finally(() => observeChat());
}

function bindEvents() {
    if (eventsBound) return;
    const ctx = getContextSafe();
    const eventSource = ctx?.eventSource;
    const eventTypes = ctx?.event_types;
    if (!eventSource || !eventTypes) {
        setTimeout(bindEvents, 1000);
        return;
    }

    const on = (name, handler) => {
        if (eventTypes[name]) eventSource.on(eventTypes[name], handler);
    };

    on('MESSAGE_RECEIVED', messageId => onMessageEvent('received', messageId));
    on('MESSAGE_SWIPED', messageId => onMessageEvent('swiped', messageId));
    on('MESSAGE_EDITED', messageId => onMessageEvent('edited', messageId));
    on('MESSAGE_DELETED', () => scheduleUiRefresh(200));
    on('GENERATION_ENDED', () => scheduleUiRefresh(200));
    on('CHAT_CHANGED', onChatChanged);
    on('APP_READY', () => {
        ensureUi();
        observeChat();
    });
    eventsBound = true;
}

async function applyParsedTags(parsed, label, target = null) {
    const epoch = chatEpoch;
    try {
        const baseState = target?.state || currentState;
        const nextState = normalizeState(parsed.patch || parsed.state, baseState);
        if (target) {
            if (target.messageId < 0) throw new Error('该角色没有可写入的消息');
            const result = await writeStateForTarget(target.messageId, nextState, 'tags', epoch);
            if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换，本次同步已丢弃' };
            if (!result.ok) throw new Error(result.message || '状态写入失败');
            target.state = result.state || nextState;
            target.hasState = true;
            renderUi();
            const suffix = result.source === 'mvu' ? '' : '（内部存储）';
            setActivity(`${label}${suffix} ${formatClock(stateMeta.updatedAt)}`, 'ok');
            return { ok: true, message: `${label}完成` };
        }
        currentState = nextState;
        const result = await persistState('tags', epoch);
        if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换，本次同步已丢弃' };
        if (!result.ok) throw new Error(result.message || '状态写入失败');
        renderUi();
        const suffix = result.source === 'mvu' ? '' : '（内部存储）';
        setActivity(`${label}${suffix} ${formatClock(stateMeta.updatedAt)}`, 'ok');
        return { ok: true, message: `${label}完成` };
    } catch (error) {
        const message = error?.message || String(error);
        console.warn('[TT状态栏] 应用标签状态失败。', error);
        setActivity('同步失败', 'error', message);
        return { ok: false, message };
    }
}

function findLatestTagsForTarget(target) {
    if (!target) return null;
    const chat = getChatMessages();
    if (!chat.length) return null;
    const latestIndex = Number(target.entry?.latestMessageId);
    const fallbackIndex = Number(target.messageId);
    const maxIndex = Number.isInteger(latestIndex) && latestIndex >= 0
        ? Math.min(latestIndex, chat.length - 1)
        : (Number.isInteger(fallbackIndex) && fallbackIndex >= 0
            ? Math.min(fallbackIndex, chat.length - 1)
            : chat.length - 1);
    const characterName = String(
        target.entry?.name
        || target.state?.character?.name
        || target.state?.main?.name
        || '',
    ).trim();
    for (let index = maxIndex; index >= 0; index--) {
        const message = chat[index];
        if (!message || message.is_user || message.is_system) continue;
        if (characterName && message.name && message.name !== characterName) continue;
        const parsed = parseStatusTags(message.mes || message.text || '');
        if (parsed.found) return { message, index, parsed };
    }
    return null;
}

async function applyLatestTags({ requireAll = false, target = null } = {}) {
    const hit = target
        ? findLatestTagsForTarget(target)
        : findLatestAssistantMessageWithTags(getChatMessages());
    if (!hit) {
        setActivity('未找到状态标签', 'idle');
        return { ok: false, message: '没有找到状态标签' };
    }
    if (requireAll && !hit.parsed.foundAll) {
        setActivity('状态标签不完整', 'idle');
        return { ok: false, message: '四段状态标签不完整' };
    }
    return applyParsedTags(hit.parsed, '标签同步', target);
}

async function runAiUpdate(target = null) {
    if (!settings.endpoint.trim() || !settings.model.trim()) {
        const message = '尚未配置 API 地址或模型名';
        setActivity('未配置 API', 'error', message);
        return { ok: false, message };
    }

    const epoch = chatEpoch;
    const ctx = getContextSafe();
    const baseState = target?.state || currentState;
    if (target && target.messageId < 0 && !target.rosterKey) {
        const message = '该角色没有可写入的消息';
        setActivity('该角色暂无消息', 'idle', message);
        return { ok: false, message };
    }
    const history = buildHistoryMessages(ctx);
    if (!history.length) {
        const message = '当前聊天没有可用于改写的对话';
        setActivity('没有可分析的对话', 'idle');
        return { ok: false, message };
    }

    try {
        setActivity('改写中…', 'busy');
        const content = await callStatusModel({
            settings,
            systemPrompt: getSystemPrompt(settings),
            userPrompt: buildUserPrompt(baseState, history),
            sessionId: settings.autoOpenCodeSession ? settings.opencodeSession : '',
        });
        if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换，本次更新已丢弃' };

        const parsed = unwrapModelState(extractJsonObject(content));
        if (!isPlainObject(parsed) || !['main', 'clothes', 'body', 'relations'].some(key => isPlainObject(parsed[key]))) {
            throw new Error('模型返回的 JSON 不包含 main / clothes / body / relations 分区');
        }
        if (isPlainObject(parsed.relations)) {
            // 结构化关系数组优先；AI 返回的旧 HTML 不再覆盖数组。
            parsed.relations.relationListHtml = '';
        }
        // 角色信息是初始化时截获的记录，不允许 AI 改写。
        delete parsed.character;

        const nextState = capReputationProfiles(normalizeState(parsed, baseState));
        let result;
        if (target) {
            if (target.messageId >= 0) {
                result = await writeStateForTarget(target.messageId, nextState, 'ai', epoch);
            } else if (target.rosterKey) {
                result = writeRosterState(target.rosterKey, nextState, 'ai', ctx);
            } else {
                throw new Error('该角色没有可写入的消息');
            }
        } else {
            currentState = nextState;
            result = await persistState('ai', epoch);
        }
        if (epoch !== chatEpoch) return { ok: false, message: '聊天已切换，本次更新已丢弃' };
        if (!result.ok) throw new Error(result.message || '状态写入失败');
        if (target) {
            target.state = result.state || nextState;
            target.hasState = true;
        }
        renderUi();
        const suffix = result.source === 'mvu' ? '' : '（内部存储）';
        setActivity(`AI 更新${suffix} ${formatClock(stateMeta.updatedAt)}`, 'ok');
        return { ok: true, message: 'AI 改写完成' };
    } catch (error) {
        const message = error?.message || String(error);
        console.warn('[TT状态栏] AI 改写失败。', error);
        setActivity('更新失败', 'error', message);
        return { ok: false, message };
    }
}

async function performUpdate(mode, target = null) {
    if (mode === 'tags-latest') {
        const parsed = parseLatestAssistantForAuto();
        if (!parsed) {
            setActivity('未找到状态标签', 'idle');
            return { ok: false, message: '最新一条角色回复里没有状态标签' };
        }
        return applyParsedTags(parsed, '标签同步');
    }
    if (mode === 'tags') return applyLatestTags({ requireAll: false, target });
    if (mode === 'auto') {
        if (target) {
            const hit = findLatestTagsForTarget(target);
            if (hit?.parsed?.foundAll) return applyParsedTags(hit.parsed, '标签同步', target);
            return runAiUpdate(target);
        }
        const parsed = parseLatestAssistantForAuto();
        if (parsed?.foundAll) return applyParsedTags(parsed, '标签同步');
        return runAiUpdate();
    }
    return runAiUpdate(target);
}

function scheduleUpdate(mode, target = null) {
    return new Promise(resolve => {
        queue.push({ mode, target, resolve });
        if (!queueBusy) void drainQueue();
    });
}

async function drainQueue() {
    if (queueBusy) return;
    queueBusy = true;
    setBusyUi(true);
    try {
        while (queue.length) {
            const item = queue.shift();
            const epoch = chatEpoch;
            let result;
            try {
                result = await performUpdate(item.mode, item.target);
            } catch (error) {
                result = { ok: false, message: error?.message || String(error) };
            }
            if (epoch !== chatEpoch) {
                result = { ok: false, message: '聊天已切换，本次更新已丢弃' };
                cancelQueued('聊天已切换');
            }
            item.resolve(result);
        }
    } finally {
        queueBusy = false;
        setBusyUi(false);
    }
}

function cancelQueued(reason) {
    while (queue.length) {
        const item = queue.shift();
        item.resolve({ ok: false, message: reason });
    }
}

async function loadCurrentChat() {
    const epoch = chatEpoch;
    try {
        const loaded = await loadLatestState();
        if (epoch !== chatEpoch) return;

        let initialized = false;
        if (mvuAvailable) {
            try {
                initialized = await ensureMvuStatusInitialized();
            } catch (error) {
                console.warn('[TT状态栏] 初始化 MVU 状态变量失败。', error);
            }
        }
        if (epoch !== chatEpoch) return;

        renderUi();
        refreshStateJson(currentState, true);
        setActivity(
            initialized ? '已同步 MVU 状态'
                : loaded.source === 'mvu' ? '已载入 MVU 状态'
                    : loaded.source === 'fallback' ? '已载入插件内部状态'
                        : '待更新',
            loaded.source || initialized ? 'ok' : 'idle',
        );
    } catch (error) {
        console.warn('[TT状态栏] 载入当前聊天状态失败。', error);
    }
}

async function initMvu() {
    mvuAvailable = Boolean(await waitForMvu(12000));
    if (!mvuAvailable) {
        setSettingsStatus('MVU 未检测到，使用插件内部存储', 'idle');
        return;
    }

    await loadCurrentChat();
    observeChat();

    void (async () => {
        await waitForZod(8000);
        if (settings.autoRegisterMvuSchema) {
            mvuZodRegistered = await registerMvuZodSchema();
        }
    })();
}

const actions = {
    test: testConnection,
    openOnboarding,
    openCharacterList: openCharacterListPage,
    ensureQrButton: async () => ensureQuickReplyButton({ force: true }),
    getQrStatus: getQrButtonStatus,
    update: async () => {
        const result = await scheduleUpdate('ai');
        if (!result.ok) throw new Error(result.message);
        return result;
    },
    parse: async () => {
        const result = await scheduleUpdate('tags');
        if (!result.ok) throw new Error(result.message);
        return result;
    },
    applyJson: async text => {
        let parsed;
        try {
            parsed = JSON.parse(String(text ?? ''));
        } catch (error) {
            return { ok: false, error: `JSON 解析失败：${error.message}` };
        }
        parsed = unwrapModelState(parsed);
        if (!isPlainObject(parsed) || !['main', 'clothes', 'body', 'relations'].some(key => isPlainObject(parsed[key]))) {
            return { ok: false, error: 'JSON 里没有 main / clothes / body / relations 分区' };
        }
        try {
            currentState = normalizeState(parsed, currentState);
            const result = await persistState('manual');
            if (!result.ok) throw new Error(result.message || '状态写入失败');
            renderUi();
            const suffix = result.source === 'mvu' ? '' : '（内部存储）';
            setActivity(`手动编辑${suffix} ${formatClock(stateMeta.updatedAt)}`, 'ok');
            return { ok: true, message: '状态已应用' };
        } catch (error) {
            return { ok: false, error: error?.message || String(error) };
        }
    },
    clear: async () => {
        try {
            currentState = createDefaultState();
            const result = await persistState('manual');
            if (!result.ok) throw new Error(result.message || '状态写入失败');
            if (result.source === 'mvu') await clearChatState(getContextSafe());
            renderUi();
            setActivity('已清空', 'idle');
        } catch (error) {
            setActivity('清空失败', 'error', error?.message || String(error));
            throw error;
        }
    },
};

async function init() {
    loadSettings();
    installPanelActionListener(handlePanelAction);
    ensureUi();
    bindEvents();
    void loadCurrentChat();
    void initMvu();
}

void init().catch(error => {
    console.error('[TT状态栏] 初始化失败。', error);
});

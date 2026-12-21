import { buildDefaultSystemPrompt } from './schema.js';

export const DEFAULT_SETTINGS = {
    enabled: true,
    autoUpdate: true,
    autoUpdateOnEdit: false,
    autoUpdateOnSwipe: true,
    sourceMode: 'ai',
    endpoint: '',
    apiKey: '',
    model: '',
    apiMode: 'chat',
    headers: '',
    useProxy: true,
    temperature: 0.2,
    maxTokens: 2048,
    historyCount: 8,
    reputationProfileMax: 10,
    timeoutSeconds: 90,
    systemPrompt: '',
    insertIntoReplies: false,
    inlineScope: 'latest',
    onboardingCompleted: false,
    autoRegisterMvuSchema: true,
    autoOpenCodeSession: true,
    opencodeSession: '',
};

function clampNumber(value, min, max, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.max(min, Math.min(max, number));
}

export function newSessionId() {
    try {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return `ttsb-${crypto.randomUUID()}`;
        }
    } catch {
        // ignore and use fallback
    }
    return `ttsb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeSettings(input) {
    const source = input && typeof input === 'object' ? input : {};
    const sourceMode = ['ai', 'tags', 'auto'].includes(source.sourceMode) ? source.sourceMode : DEFAULT_SETTINGS.sourceMode;
    const apiMode = ['chat', 'responses'].includes(source.apiMode) ? source.apiMode : DEFAULT_SETTINGS.apiMode;
    const inlineScope = ['latest', 'all'].includes(source.inlineScope) ? source.inlineScope : DEFAULT_SETTINGS.inlineScope;
    return {
        ...DEFAULT_SETTINGS,
        ...source,
        enabled: source.enabled !== false,
        autoUpdate: source.autoUpdate !== false,
        autoUpdateOnEdit: source.autoUpdateOnEdit === true,
        autoUpdateOnSwipe: source.autoUpdateOnSwipe !== false,
        sourceMode,
        apiMode,
        inlineScope,
        endpoint: String(source.endpoint ?? ''),
        apiKey: String(source.apiKey ?? ''),
        model: String(source.model ?? ''),
        headers: String(source.headers ?? ''),
        useProxy: source.useProxy !== false,
        temperature: clampNumber(source.temperature, -1, 2, DEFAULT_SETTINGS.temperature),
        maxTokens: Math.round(clampNumber(source.maxTokens, 0, 32768, DEFAULT_SETTINGS.maxTokens)),
        historyCount: Math.round(clampNumber(source.historyCount, 1, 50, DEFAULT_SETTINGS.historyCount)),
        reputationProfileMax: Math.round(clampNumber(source.reputationProfileMax, 1, 50, DEFAULT_SETTINGS.reputationProfileMax)),
        timeoutSeconds: Math.round(clampNumber(source.timeoutSeconds, 5, 300, DEFAULT_SETTINGS.timeoutSeconds)),
        systemPrompt: String(source.systemPrompt ?? ''),
        insertIntoReplies: source.insertIntoReplies === true,
        onboardingCompleted: source.onboardingCompleted === true,
        autoRegisterMvuSchema: source.autoRegisterMvuSchema !== false,
        autoOpenCodeSession: source.autoOpenCodeSession !== false,
        opencodeSession: String(source.opencodeSession || ''),
    };
}

export function getSystemPrompt(settings) {
    const custom = String(settings?.systemPrompt ?? '').trim();
    return custom || buildDefaultSystemPrompt(settings);
}

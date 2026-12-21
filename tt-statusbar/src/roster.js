import { createDefaultState, normalizeState } from './schema.js';

const ROSTER_NAMESPACE = 'tt-statusbar-roster';

function getExtensions(ctx) {
    if (!ctx?.chatMetadata) return null;
    if (!ctx.chatMetadata.extensions || typeof ctx.chatMetadata.extensions !== 'object') {
        ctx.chatMetadata.extensions = {};
    }
    return ctx.chatMetadata.extensions;
}

function getNamespaceRecord(ctx) {
    const extensions = getExtensions(ctx);
    const record = extensions?.[ROSTER_NAMESPACE];
    return record && typeof record === 'object' ? record : {};
}

function saveMetadata(ctx) {
    try {
        if (typeof ctx?.saveMetadataDebounced === 'function') {
            ctx.saveMetadataDebounced();
        } else if (typeof ctx?.saveMetadata === 'function') {
            void ctx.saveMetadata();
        }
    } catch (error) {
        console.warn('[TT状态栏] 保存角色列表失败。', error);
    }
}

function writeNamespace(ctx, patch) {
    const extensions = getExtensions(ctx);
    if (!extensions) return false;
    const current = getNamespaceRecord(ctx);
    extensions[ROSTER_NAMESPACE] = {
        ...current,
        ...patch,
        updatedAt: Date.now(),
    };
    saveMetadata(ctx);
    return true;
}

function normalizeRosterEntry(entry) {
    const state = normalizeState(entry?.state, createDefaultState());
    const name = String(entry?.name || state.character?.name || state.main?.name || '').trim();
    if (name) {
        if (!state.character.name) state.character.name = name;
        if (!state.main.name || state.main.name === '未命名') state.main.name = name;
    }
    return {
        key: String(entry?.key || name || '').trim(),
        name,
        avatarFile: String(entry?.avatarFile || '').trim(),
        avatar: String(entry?.avatar || state.character?.avatar || state.main?.char || '').trim(),
        description: String(entry?.description || state.character?.description || '').trim(),
        personality: String(entry?.personality || state.character?.personality || '').trim(),
        scenario: String(entry?.scenario || state.character?.scenario || '').trim(),
        firstMessage: String(entry?.firstMessage || state.character?.firstMessage || '').trim(),
        state,
        source: String(entry?.source || 'ai'),
        updatedAt: Number(entry?.updatedAt || Date.now()),
    };
}

export function getChatRoster(ctx) {
    const record = getNamespaceRecord(ctx);
    const list = Array.isArray(record.roster) ? record.roster : [];
    return list
        .map(normalizeRosterEntry)
        .filter(entry => entry.name || entry.key);
}

export function saveChatRoster(ctx, roster) {
    const normalized = (Array.isArray(roster) ? roster : [])
        .map(normalizeRosterEntry)
        .filter(entry => entry.name || entry.key)
        .slice(0, 30);
    return writeNamespace(ctx, { roster: normalized });
}

export function getRosterEntry(ctx, key) {
    const target = String(key || '').trim();
    if (!target) return null;
    return getChatRoster(ctx).find(entry => entry.key === target || entry.name === target) || null;
}

export function upsertRosterEntry(ctx, entry) {
    const normalized = normalizeRosterEntry(entry);
    if (!normalized.key && !normalized.name) return null;
    const roster = getChatRoster(ctx);
    const index = roster.findIndex(item => (
        (normalized.key && item.key === normalized.key)
        || (normalized.name && item.name === normalized.name)
    ));
    if (index >= 0) roster[index] = { ...roster[index], ...normalized };
    else roster.push(normalized);
    saveChatRoster(ctx, roster);
    return normalized;
}

export function updateRosterState(ctx, key, state, source = 'ai') {
    const roster = getChatRoster(ctx);
    const target = String(key || '').trim();
    const index = roster.findIndex(entry => entry.key === target || entry.name === target);
    if (index < 0) return null;
    const normalizedState = normalizeState(state, roster[index].state);
    roster[index] = {
        ...roster[index],
        state: normalizedState,
        source,
        updatedAt: Date.now(),
    };
    saveChatRoster(ctx, roster);
    return roster[index];
}

export function getDiscoveryAttempted(ctx) {
    return getNamespaceRecord(ctx).discoveryAttempted === true;
}

export function setDiscoveryAttempted(ctx, value) {
    return writeNamespace(ctx, { discoveryAttempted: value === true });
}

export { ROSTER_NAMESPACE };

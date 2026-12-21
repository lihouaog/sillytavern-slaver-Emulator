import { APP_NAMESPACE, STATE_VERSION, createDefaultState, normalizeState } from './schema.js';

const STORAGE_PREFIX = 'tt-statusbar:state:';

async function waitHostReady() {
    const host = window.__TAURITAVERN__;
    if (!host) return null;
    try {
        await (host.ready ?? window.__TAURITAVERN_MAIN_READY__);
    } catch {
        // host 初始化失败时仍尝试调用已存在的 API
    }
    return host;
}

async function getChatStore() {
    const host = await waitHostReady();
    const api = host?.api?.chat;
    if (!api?.current?.handle) return null;
    try {
        const handle = await Promise.resolve(api.current.handle());
        return handle?.store ?? null;
    } catch (error) {
        console.warn('[TT状态栏] 无法取得 TauriTavern chat store，将使用回退存储。', error);
        return null;
    }
}

function getChatKey(ctx) {
    return String(
        ctx?.chatId
        || ctx?.chatMetadata?.chat_id
        || ctx?.chatMetadata?.chatId
        || ctx?.groupId
        || ctx?.characterId
        || 'default',
    );
}

function parseRecord(record) {
    if (!record || typeof record !== 'object') {
        return { state: createDefaultState(), updatedAt: 0, source: '', lastError: '' };
    }
    const source = record.state ?? record.status ?? record;
    return {
        state: normalizeState(source, createDefaultState()),
        updatedAt: Number(record.updatedAt || 0) || 0,
        source: String(record.source || ''),
        lastError: String(record.lastError || ''),
    };
}

export async function loadChatState(ctx) {
    const store = await getChatStore();
    if (store) {
        try {
            let value;
            if (typeof store.tryGetJson === 'function') {
                const result = await store.tryGetJson({ namespace: APP_NAMESPACE, key: 'state' });
                if (result?.found) value = result.value;
            } else {
                value = await store.getJson({ namespace: APP_NAMESPACE, key: 'state' });
            }
            if (value) return parseRecord(value);
        } catch (error) {
            console.warn('[TT状态栏] 读取 TauriTavern chat store 失败，尝试回退存储。', error);
        }
    }

    const metadataRecord = ctx?.chatMetadata?.extensions?.[APP_NAMESPACE];
    if (metadataRecord) return parseRecord(metadataRecord);

    try {
        const raw = localStorage.getItem(`${STORAGE_PREFIX}${getChatKey(ctx)}`);
        if (raw) return parseRecord(JSON.parse(raw));
    } catch (error) {
        console.warn('[TT状态栏] 读取 localStorage 状态失败。', error);
    }

    return { state: createDefaultState(), updatedAt: 0, source: '', lastError: '' };
}

export async function saveChatState(ctx, state, meta = {}) {
    const record = {
        version: STATE_VERSION,
        state: normalizeState(state, createDefaultState()),
        updatedAt: Number(meta.updatedAt || Date.now()),
        source: String(meta.source || ''),
        lastError: String(meta.lastError || ''),
    };

    let saved = false;
    const store = await getChatStore();
    if (store) {
        try {
            await store.setJson({ namespace: APP_NAMESPACE, key: 'state', value: record });
            saved = true;
        } catch (error) {
            console.warn('[TT状态栏] 写入 TauriTavern chat store 失败，尝试回退存储。', error);
        }
    }

    if (!saved && ctx?.chatMetadata) {
        try {
            if (!ctx.chatMetadata.extensions || typeof ctx.chatMetadata.extensions !== 'object') {
                ctx.chatMetadata.extensions = {};
            }
            ctx.chatMetadata.extensions[APP_NAMESPACE] = record;
            if (typeof ctx.saveMetadata === 'function') {
                await ctx.saveMetadata();
            }
            saved = true;
        } catch (error) {
            console.warn('[TT状态栏] 写入 chat metadata 失败，尝试 localStorage。', error);
        }
    }

    try {
        localStorage.setItem(`${STORAGE_PREFIX}${getChatKey(ctx)}`, JSON.stringify(record));
    } catch (error) {
        console.warn('[TT状态栏] 写入 localStorage 失败。', error);
    }

    return saved;
}

export async function clearChatState(ctx) {
    const store = await getChatStore();
    if (store) {
        try {
            if (typeof store.deleteJson === 'function') {
                await store.deleteJson({ namespace: APP_NAMESPACE, key: 'state' });
            } else if (typeof store.setJson === 'function') {
                await store.setJson({ namespace: APP_NAMESPACE, key: 'state', value: null });
            }
        } catch (error) {
            console.warn('[TT状态栏] 清除 TauriTavern chat store 失败。', error);
        }
    }

    if (ctx?.chatMetadata?.extensions && Object.prototype.hasOwnProperty.call(ctx.chatMetadata.extensions, APP_NAMESPACE)) {
        delete ctx.chatMetadata.extensions[APP_NAMESPACE];
        try {
            if (typeof ctx.saveMetadata === 'function') await ctx.saveMetadata();
        } catch (error) {
            console.warn('[TT状态栏] 清除 chat metadata 失败。', error);
        }
    }

    try {
        localStorage.removeItem(`${STORAGE_PREFIX}${getChatKey(ctx)}`);
    } catch {
        // ignore
    }
}

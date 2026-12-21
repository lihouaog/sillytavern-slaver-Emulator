import { createDefaultState, normalizeState } from './schema.js';
import { STATUS_DATA_KEY, createMvuStatusSchema, createStatusBarSchema } from './status-schema.js';

const MVU_ZOD_URL = 'https://testingcf.jsdelivr.net/gh/StageDog/tavern_resource/dist/util/mvu_zod.js';
const DEFAULT_SCAN_LIMIT = 200;

let mvuWaitPromise = null;
let zodWaitPromise = null;
let statusSchema = null;
let zodSchemaRegistered = false;

export function getMvu() {
    return globalThis.Mvu ?? null;
}

export function getZod() {
    return globalThis.z ?? null;
}

async function waitForGlobal(name, timeoutMs = 1000) {
    if (typeof globalThis.waitGlobalInitialized !== 'function') return false;
    try {
        await Promise.race([
            globalThis.waitGlobalInitialized(name),
            new Promise(resolve => setTimeout(resolve, timeoutMs)),
        ]);
    } catch {
        // 全局尚未注册，由外层轮询继续等待
    }
    return Boolean(globalThis[name]);
}

export async function waitForMvu(timeoutMs = 15000) {
    if (getMvu()) return getMvu();
    if (!mvuWaitPromise) {
        mvuWaitPromise = (async () => {
            const started = Date.now();
            while (Date.now() - started < timeoutMs) {
                if (getMvu()) return getMvu();
                await waitForGlobal('Mvu', 1000);
                if (getMvu()) return getMvu();
                await new Promise(resolve => setTimeout(resolve, 250));
            }
            return null;
        })();
    }
    try {
        return await mvuWaitPromise;
    } finally {
        if (!getMvu()) mvuWaitPromise = null;
    }
}

export async function waitForZod(timeoutMs = 10000) {
    if (getZod()) return getZod();
    if (!zodWaitPromise) {
        zodWaitPromise = (async () => {
            const started = Date.now();
            while (Date.now() - started < timeoutMs) {
                if (getZod()) return getZod();
                await waitForGlobal('z', 1000);
                if (getZod()) return getZod();
                await new Promise(resolve => setTimeout(resolve, 250));
            }
            return null;
        })();
    }
    try {
        return await zodWaitPromise;
    } finally {
        if (!getZod()) zodWaitPromise = null;
    }
}

export function getMvuData(messageId) {
    const mvu = getMvu();
    if (!mvu?.getMvuData) return null;
    try {
        return mvu.getMvuData({ type: 'message', message_id: messageId });
    } catch {
        return null;
    }
}

export function getStatusFromData(data) {
    const status = data?.stat_data?.[STATUS_DATA_KEY];
    if (!status || typeof status !== 'object' || Array.isArray(status)) return null;
    return status;
}

export function getStatusAtMessage(messageId) {
    const data = getMvuData(messageId);
    const status = getStatusFromData(data);
    if (!status) return null;
    return {
        messageId,
        state: normalizeState(status),
        data,
    };
}

export function findLatestStatusMessage(chatLength, scanLimit = DEFAULT_SCAN_LIMIT) {
    const end = Number(chatLength) - 1;
    if (!Number.isFinite(end) || end < 0) return null;
    const start = Math.max(0, end - scanLimit + 1);
    for (let index = end; index >= start; index--) {
        const hit = getStatusAtMessage(index);
        if (hit) return hit;
    }
    return null;
}

export function findLatestMvuMessage(chatLength, scanLimit = DEFAULT_SCAN_LIMIT) {
    const end = Number(chatLength) - 1;
    if (!Number.isFinite(end) || end < 0) return null;
    const start = Math.max(0, end - scanLimit + 1);
    for (let index = end; index >= start; index--) {
        const data = getMvuData(index);
        if (data?.stat_data && typeof data.stat_data === 'object') {
            return { messageId: index, data };
        }
    }
    return null;
}

export function findLatestAssistantIndex(chat) {
    if (!Array.isArray(chat)) return -1;
    for (let index = chat.length - 1; index >= 0; index--) {
        const message = chat[index];
        if (!message || message.is_user || message.is_system) continue;
        return index;
    }
    return -1;
}

function ensureNativeSchema(data) {
    if (data.schema && typeof data.schema === 'object') {
        if (!data.schema.properties || typeof data.schema.properties !== 'object') {
            data.schema.properties = {};
        }
        if (!data.schema.properties[STATUS_DATA_KEY]) {
            data.schema.properties[STATUS_DATA_KEY] = {
                type: 'object',
                properties: {},
                extensible: true,
                recursiveExtensible: true,
            };
        }
        return;
    }
    if (typeof data.schema === 'string') {
        // mvu_zod 会用这个占位字符串接管 schema；不要覆盖它。
        return;
    }
    data.schema = {
        type: 'object',
        properties: {
            [STATUS_DATA_KEY]: {
                type: 'object',
                properties: {},
                extensible: true,
                recursiveExtensible: true,
            },
        },
        extensible: true,
        recursiveExtensible: true,
    };
}

export async function writeStatusAtMessage(messageId, state) {
    const mvu = getMvu();
    if (!mvu?.getMvuData || !mvu?.replaceMvuData) {
        throw new Error('MVU 变量框架不可用');
    }
    const data = getMvuData(messageId);
    if (!data?.stat_data || typeof data.stat_data !== 'object') {
        throw new Error('这条消息还没有 MVU 变量，请先让 MVU 初始化');
    }
    data.stat_data[STATUS_DATA_KEY] = normalizeState(state);
    ensureNativeSchema(data);
    await mvu.replaceMvuData(data, { type: 'message', message_id: messageId });
    return data;
}

export async function resetStatusAtMessage(messageId) {
    return writeStatusAtMessage(messageId, createDefaultState());
}

export function getStatusSchema() {
    if (statusSchema) return statusSchema;
    const z = getZod();
    if (!z) return null;
    try {
        statusSchema = createStatusBarSchema(z);
        return statusSchema;
    } catch (error) {
        console.warn('[TT状态栏] 无法创建 Zod 状态结构。', error);
        return null;
    }
}

export function validateStatusWithZod(state) {
    const schema = getStatusSchema();
    if (!schema) return normalizeState(state);
    try {
        return normalizeState(schema.parse(state));
    } catch (error) {
        console.warn('[TT状态栏] Zod 校验失败，改用宽松归一化。', error);
        return normalizeState(state);
    }
}

export async function registerMvuZodSchema() {
    if (zodSchemaRegistered) return true;
    const mvu = await waitForMvu();
    const z = await waitForZod();
    if (!mvu || !z) return false;
    try {
        const module = await import(MVU_ZOD_URL);
        if (typeof module.registerMvuSchema !== 'function') {
            throw new Error('mvu_zod.js 没有导出 registerMvuSchema');
        }
        module.registerMvuSchema(createMvuStatusSchema(z));
        zodSchemaRegistered = true;
        return true;
    } catch (error) {
        console.warn('[TT状态栏] 注册 MVU Zod 结构失败，状态栏仍会写入 MVU 变量。', error);
        return false;
    }
}

export function isMvuZodSchemaRegistered() {
    return zodSchemaRegistered;
}

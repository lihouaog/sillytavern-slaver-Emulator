import { isPlainObject, truncate } from './text.js';

function hasHeader(headers, name) {
    const lower = name.toLowerCase();
    return Object.keys(headers).some(key => key.toLowerCase() === lower);
}

function setHeader(headers, name, value) {
    if (hasHeader(headers, name)) return;
    headers[name] = value;
}

export function parseHeaders(input) {
    if (!input) return {};
    if (typeof input === 'object') {
        const headers = {};
        for (const [name, value] of Object.entries(input)) {
            const headerName = String(name).trim();
            const headerValue = String(value ?? '').trim();
            if (!headerName) continue;
            if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(headerName)) {
                throw new Error(`请求头名称无效：${headerName}`);
            }
            if (/[\r\n]/.test(headerValue)) throw new Error(`请求头值不能包含换行：${headerName}`);
            headers[headerName] = headerValue;
        }
        return headers;
    }

    const text = String(input).trim();
    if (!text) return {};
    if (text.startsWith('{')) {
        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            throw new Error('请求头 JSON 格式错误');
        }
        if (!isPlainObject(parsed)) throw new Error('请求头 JSON 必须是对象');
        return parseHeaders(parsed);
    }

    const headers = {};
    for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const colon = trimmed.indexOf(':');
        if (colon <= 0) throw new Error(`请求头格式错误：${trimmed}`);
        const name = trimmed.slice(0, colon).trim();
        const value = trimmed.slice(colon + 1).trim();
        if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) throw new Error(`请求头名称无效：${name}`);
        if (/[\r\n]/.test(value)) throw new Error(`请求头值不能包含换行：${name}`);
        headers[name] = value;
    }
    return headers;
}

export function resolveEndpoint(rawEndpoint, apiMode = 'chat') {
    const value = String(rawEndpoint ?? '').trim();
    if (!value) return '';
    if (!/^https?:\/\//i.test(value)) return value;

    let url;
    try {
        url = new URL(value);
    } catch {
        return value;
    }
    const suffix = apiMode === 'responses' ? 'responses' : 'chat/completions';
    const path = url.pathname.replace(/\/+$/, '');
    if (/\/(?:chat\/completions|responses)$/i.test(path)) {
        url.pathname = path;
        return url.toString();
    }
    if (/\/v1$/i.test(path)) {
        url.pathname = `${path}/${suffix}`;
        return url.toString();
    }
    if (!path || path === '') {
        url.pathname = `/v1/${suffix}`;
        return url.toString();
    }
    return value;
}

export function getRequestUrl(endpoint, useProxy = true) {
    const raw = String(endpoint ?? '').trim();
    if (!raw) return '';
    if (raw.startsWith('/proxy/')) return raw;
    if (typeof location === 'undefined') return raw;

    let target;
    try {
        target = new URL(raw, location.href);
    } catch {
        return raw;
    }
    const currentOrigin = location.origin || new URL(location.href).origin;
    if (target.origin === currentOrigin) return target.href;
    if (useProxy) return `/proxy/${encodeURIComponent(target.href)}`;
    return target.href;
}

export function buildHeaders(settings, endpoint, sessionId) {
    const headers = parseHeaders(settings?.headers);
    setHeader(headers, 'Content-Type', 'application/json');
    setHeader(headers, 'Accept', 'application/json');
    if (settings?.apiKey && !hasHeader(headers, 'Authorization')) {
        headers.Authorization = `Bearer ${String(settings.apiKey).trim()}`;
    }

    try {
        const base = typeof location !== 'undefined' ? location.href : 'http://localhost/';
        const host = new URL(endpoint, base).hostname.toLowerCase();
        if (host === 'opencode.ai' && sessionId && !hasHeader(headers, 'x-opencode-session')) {
            headers['x-opencode-session'] = sessionId;
        }
    } catch {
        // endpoint 不是合法 URL 时由调用方报错
    }

    return headers;
}

export function buildRequestBody(settings, systemPrompt, userPrompt) {
    const apiMode = settings?.apiMode === 'responses' ? 'responses' : 'chat';
    const temperature = Number(settings?.temperature);
    const maxTokens = Number(settings?.maxTokens);
    const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
    ];

    if (apiMode === 'responses') {
        return {
            model: settings.model,
            input: messages,
            stream: false,
            ...(Number.isFinite(temperature) && temperature >= 0 ? { temperature } : {}),
            ...(Number.isFinite(maxTokens) && maxTokens > 0 ? { max_output_tokens: Math.floor(maxTokens) } : {}),
        };
    }

    return {
        model: settings.model,
        messages,
        stream: false,
        ...(Number.isFinite(temperature) && temperature >= 0 ? { temperature } : {}),
        ...(Number.isFinite(maxTokens) && maxTokens > 0 ? { max_tokens: Math.floor(maxTokens) } : {}),
    };
}

function contentFromParts(parts) {
    if (!Array.isArray(parts)) return '';
    return parts.map(part => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
            if (typeof part.text === 'string') return part.text;
            if (typeof part.content === 'string') return part.content;
            if (typeof part.output_text === 'string') return part.output_text;
        }
        return '';
    }).join('');
}

export function extractContent(data, apiMode = 'chat') {
    if (!data || typeof data !== 'object') return '';

    if (apiMode === 'responses') {
        if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text;
        if (Array.isArray(data.output)) {
            const parts = [];
            for (const item of data.output) {
                if (!item || typeof item !== 'object') continue;
                if (typeof item.text === 'string') parts.push(item.text);
                if (Array.isArray(item.content)) parts.push(contentFromParts(item.content));
            }
            const text = parts.join('');
            if (text.trim()) return text;
        }
    }

    const choice = data.choices?.[0];
    if (choice) {
        const content = choice.message?.content ?? choice.text;
        if (typeof content === 'string') return content;
        if (Array.isArray(content)) return contentFromParts(content);
    }

    if (typeof data.output_text === 'string') return data.output_text;
    if (Array.isArray(data.output)) {
        const parts = [];
        for (const item of data.output) {
            if (!item || typeof item !== 'object') continue;
            if (typeof item.text === 'string') parts.push(item.text);
            if (Array.isArray(item.content)) parts.push(contentFromParts(item.content));
        }
        return parts.join('');
    }
    return '';
}

function parseSseText(text) {
    const chunks = String(text ?? '').split(/\r?\n/)
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trim())
        .filter(line => line && line !== '[DONE]');
    let content = '';
    for (const chunk of chunks) {
        try {
            const data = JSON.parse(chunk);
            const delta = data.choices?.[0]?.delta?.content ?? data.delta ?? data.output_text;
            if (typeof delta === 'string') content += delta;
            const message = data.choices?.[0]?.message?.content;
            if (typeof message === 'string') content = message;
        } catch {
            // ignore malformed SSE chunk
        }
    }
    return content;
}

export async function callStatusModel({ settings, systemPrompt, userPrompt, sessionId, fetchImpl = globalThis.fetch }) {
    if (!settings?.endpoint) throw new Error('尚未填写 API 地址');
    if (!settings?.model) throw new Error('尚未填写模型名');
    if (typeof fetchImpl !== 'function') throw new Error('当前环境不支持 fetch');

    const endpoint = resolveEndpoint(settings.endpoint, settings.apiMode);
    const url = getRequestUrl(endpoint, settings.useProxy);
    const headers = buildHeaders(settings, endpoint, sessionId);
    const body = buildRequestBody(settings, systemPrompt, userPrompt);
    const timeoutMs = Math.max(5000, Number(settings.timeoutSeconds || 90) * 1000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response;
    try {
        response = await fetchImpl(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
            signal: controller.signal,
        });
    } catch (error) {
        if (error?.name === 'AbortError') throw new Error(`请求超时（${Math.round(timeoutMs / 1000)} 秒）`);
        throw new Error(`网络请求失败：${error?.message || error}`);
    } finally {
        clearTimeout(timer);
    }

    const text = await response.text();
    if (!response.ok) {
        let message = text;
        try {
            const data = JSON.parse(text);
            message = data?.error?.message || data?.message || data?.error || text;
        } catch {
            // keep raw text
        }
        throw new Error(`API 返回 HTTP ${response.status}：${truncate(String(message || ''), 600)}`);
    }

    let data;
    try {
        data = JSON.parse(text);
    } catch {
        const sse = parseSseText(text);
        if (sse) return sse;
        throw new Error(`API 返回的不是 JSON：${truncate(text, 300)}`);
    }

    const content = extractContent(data, settings.apiMode);
    if (!String(content || '').trim()) throw new Error('API 返回内容为空');
    return content;
}

export function extractJsonObject(text) {
    const source = String(text ?? '');
    const start = source.indexOf('{');
    if (start < 0) throw new Error('模型返回中找不到 JSON 对象');

    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;
    for (let index = start; index < source.length; index++) {
        const character = source[index];
        if (inString) {
            if (escaped) {
                escaped = false;
            } else if (character === '\\') {
                escaped = true;
            } else if (character === '"') {
                inString = false;
            }
            continue;
        }
        if (character === '"') {
            inString = true;
        } else if (character === '{') {
            depth++;
        } else if (character === '}') {
            depth--;
            if (depth === 0) {
                end = index;
                break;
            }
        }
    }
    if (end < 0) throw new Error('模型返回的 JSON 不完整');

    const jsonText = source.slice(start, end + 1);
    try {
        return JSON.parse(jsonText);
    } catch (error) {
        throw new Error(`模型返回的 JSON 解析失败：${error.message}`);
    }
}

export function unwrapModelState(value) {
    if (!isPlainObject(value)) return value;
    if (isPlainObject(value.stat_data?.statusbar)) return value.stat_data.statusbar;
    if (isPlainObject(value.statusbar)) return value.statusbar;
    if (isPlainObject(value.state)) return value.state;
    if (isPlainObject(value.status)) return value.status;
    return value;
}

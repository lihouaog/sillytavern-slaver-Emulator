import { createDefaultState } from './schema.js';
import { extractJsonObject } from './updater.js';

function buildStateShape() {
    const shape = createDefaultState();
    delete shape.character;
    return shape;
}

export function buildCharacterDiscoverySystemPrompt(settings = {}) {
    const shape = buildStateShape();
    const profileMax = Math.max(1, Math.min(50, Number(settings?.reputationProfileMax) || 10));
    return [
        '你是“AI 状态栏”的角色识别助手。',
        '请阅读当前聊天上下文、角色卡信息和群成员信息，找出这个聊天里需要单独显示状态栏的主要角色，并为每个角色生成完整的初始状态栏数据。',
        '',
        '只返回 JSON，不要 Markdown，不要解释。返回格式：',
        '{',
        '  "characters": [',
        '    {',
        '      "name": "角色名",',
        '      "description": "角色描述",',
        '      "personality": "性格",',
        '      "scenario": "场景",',
        '      "firstMessage": "第一印象或开场白",',
        '      "state": { "main": {}, "clothes": {}, "body": {}, "relations": {} }',
        '    }',
        '  ]',
        '}',
        '',
        '规则：',
        '1. 只列主要角色，不要列用户本人、系统、旁白、路人或无关角色。',
        '2. 角色卡或聊天里没有写明的信息，可以合理补全；空白字段不要留空，但不要和已有设定冲突。',
        '3. 每个角色的 state 必须包含 main、clothes、body、relations 四段；字段名和结构参考下面的结构示例。',
        '4. state 里不要返回 character 字段；character 信息由插件根据 name/description 等填充。',
        `5. state.relations.reputationProfiles 是动态风评档案数组，每项包含 title、content、score；必须生成 1 到 ${profileMax} 条。title 必须是社交圈简称（2-8 个字，如“校园”“社会”“家庭”“临江市”“国内”），content 要写该社交圈的整体风评，而不是单个人或单一事件；score 是 1-100 的整数风评指数。`,
        '6. 如果聊天记录为空，也要根据角色卡和群成员信息尽量补全主要角色。',
        '7. 通常返回 1-6 个角色，不要太多。',
        '',
        'state 字段结构示例（只表示字段，不要照抄示例值；请根据聊天上下文填写）：',
        JSON.stringify(shape, null, 2),
    ].join('\n');
}

export function buildCharacterDiscoveryUserPrompt({ history = [], knownCharacters = [], existingRoster = [] } = {}) {
    const lines = [];
    const chatLines = history.map(message => {
        const speaker = message.speaker || (message.role === 'user' ? '用户' : '角色');
        return `[${speaker}] ${message.content || ''}`;
    });
    lines.push('当前聊天上下文：');
    lines.push(chatLines.length ? chatLines.join('\n') : '（当前聊天没有可用的消息记录）');
    lines.push('');
    lines.push('当前角色卡/群成员信息：');
    lines.push(JSON.stringify(knownCharacters, null, 2));
    lines.push('');
    lines.push('已有角色列表：');
    lines.push(existingRoster.length ? existingRoster.join('、') : '（空）');
    lines.push('');
    lines.push('请根据以上内容识别主要角色，并按系统要求只返回 JSON。');
    return lines.join('\n');
}

export function parseCharacterDiscoveryResponse(content) {
    const raw = extractJsonObject(content);
    let list = [];
    if (Array.isArray(raw)) list = raw;
    else if (Array.isArray(raw?.characters)) list = raw.characters;
    else if (Array.isArray(raw?.characterList)) list = raw.characterList;
    else if (Array.isArray(raw?.roles)) list = raw.roles;
    return list.filter(item => item && typeof item === 'object');
}

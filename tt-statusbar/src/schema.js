import { deepClone, isPlainObject, truncate } from './text.js';

export const APP_NAMESPACE = 'tt-statusbar';
export const STATE_VERSION = 1;

export const CHARACTER_TEXT_FIELDS = [
    'name', 'avatar', 'description', 'personality', 'scenario', 'firstMessage', 'capturedAt',
];

export const MAIN_TEXT_FIELDS = [
    'bg', 'char', 'name', 'age', 'time', 'loc', 'weather', 'face', 'head', 'body',
    'lHand', 'rHand', 'groin', 'lLeg', 'rLeg', 'task', 'think', 'loveT', 'obeyT', 'deprT',
];
export const MAIN_PERCENT_FIELDS = ['love', 'obey', 'depr'];

export const CLOTHES_FIELDS = [
    'hair', 'bra', 'top', 'undies', 'bottom', 'socks', 'shoes', 'head', 'neck',
    'lArm', 'rArm', 'waist', 'lLeg', 'rLeg',
    'earP', 'noseP', 'lipP', 'tongueP', 'lNipP', 'rNipP', 'navelP', 'clitP', 'ureP',
    'lLabiaP', 'rLabiaP', 'analP',
    'nostrilToy', 'mouthToy', 'earToy', 'lBreastToy', 'rBreastToy', 'handsToy', 'legsToy',
    'clitToy', 'ureToy', 'vagToy', 'analToy',
];

export const BODY_TEXT_FIELDS = [
    'milkTxt', 'milkVal', 'urineTxt', 'urineVal', 'fecesTxt', 'fecesVal',
    'axilHTxt', 'axilHShape', 'pubicHTxt', 'pubicHShape', 'analHTxt', 'analHShape',
    'period', 'periodDate', 'pregTxt', 'pregVal',
];
export const BODY_PERCENT_FIELDS = [
    'milkP', 'urineP', 'fecesP', 'axilHP', 'pubicHP', 'analHP', 'pregP',
    'nippleP', 'clitP', 'ureP', 'vagP', 'analP',
    'headP', 'torsoP', 'lHandP', 'rHandP', 'lLegP', 'rLegP',
];
export const BODY_TAG_FIELDS = [
    'nippleTxt', 'clitTxt', 'ureTxt', 'vagTxt', 'analTxt',
    'headTxt', 'torsoTxt', 'lHandTxt', 'rHandTxt', 'lLegTxt', 'rLegTxt',
];
export const BODY_LIST_FIELDS = ['abnormal'];

export const RELATION_TEXT_FIELDS = [
    'oralEval', 'nippleEval', 'ureEval', 'vagEval', 'analEval',
];
export const RELATION_COUNT_FIELDS = ['oralCount', 'nippleCount', 'ureCount', 'vagCount', 'analCount'];
export const RELATION_LIST_FIELDS = ['relationList', 'relationListHtml', 'reputationProfiles', 'fetishTags'];

const FIELD_ALIASES = {
    bg: ['background', '背景图', '背景'],
    char: ['character', '角色图', '立绘'],
    name: ['姓名', '角色名'],
    age: ['年龄'],
    time: ['时间'],
    loc: ['location', '地点'],
    weather: ['天气'],
    face: ['表情'],
    head: ['头部'],
    body: ['躯干'],
    lHand: ['左手', 'leftHand'],
    rHand: ['右手', 'rightHand'],
    groin: ['下体'],
    lLeg: ['左腿'],
    rLeg: ['右腿'],
    task: ['任务', '主人任务'],
    think: ['想法', '心理想法'],
    love: ['好感度'],
    obey: ['服从度'],
    depr: ['堕落值'],
    loveT: ['loveText', '好感度描述'],
    obeyT: ['obeyText', '服从度描述'],
    deprT: ['deprText', '堕落值描述'],

    hair: ['发型'],
    bra: ['胸罩'],
    top: ['上衣'],
    undies: ['内裤', 'underwear', 'panties'],
    bottom: ['下装', 'pants'],
    socks: ['袜子'],
    shoes: ['鞋子'],
    neck: ['脖颈'],
    lArm: ['左臂'],
    rArm: ['右臂'],
    waist: ['腰部'],
    earP: ['耳朵穿刺', '耳饰'],
    noseP: ['鼻子穿刺', '鼻饰'],
    lipP: ['嘴唇穿刺', '唇饰'],
    tongueP: ['舌头穿刺', '舌饰'],
    lNipP: ['左乳头穿刺'],
    rNipP: ['右乳头穿刺'],
    navelP: ['肚脐穿刺'],
    clitP: ['阴蒂穿刺', '阴蒂值'],
    ureP: ['尿道穿刺', '尿道值'],
    lLabiaP: ['左阴唇穿刺'],
    rLabiaP: ['右阴唇穿刺'],
    analP: ['肛门穿刺', '肛门值'],
    nostrilToy: ['鼻孔玩具'],
    mouthToy: ['口腔玩具'],
    earToy: ['耳道玩具'],
    lBreastToy: ['左胸玩具'],
    rBreastToy: ['右胸玩具'],
    handsToy: ['双手玩具'],
    legsToy: ['双腿玩具'],
    clitToy: ['阴蒂玩具'],
    ureToy: ['尿道玩具'],
    vagToy: ['阴道玩具'],
    analToy: ['肛门玩具'],

    milkTxt: ['奶水状态', '泌乳状态'],
    milkVal: ['奶水量', '泌乳量'],
    milkP: ['奶水值'],
    urineTxt: ['膀胱状态', '尿意状态'],
    urineVal: ['膀胱量', '尿意量'],
    urineP: ['膀胱值'],
    fecesTxt: ['肠道状态', '便意状态'],
    fecesVal: ['肠道量', '便意量'],
    fecesP: ['肠道值'],
    axilHTxt: ['腋毛状态'],
    axilHShape: ['腋毛形状'],
    axilHP: ['腋毛值'],
    pubicHTxt: ['阴毛状态'],
    pubicHShape: ['阴毛形状'],
    pubicHP: ['阴毛值'],
    analHTxt: ['肛毛状态'],
    analHShape: ['肛毛形状'],
    analHP: ['肛毛值'],
    period: ['生理期', '阶段'],
    periodDate: ['生理期日期', '倒计时'],
    pregTxt: ['受孕状态', '子宫状态'],
    pregP: ['受孕几率', '孕期值'],
    pregVal: ['孕期描述'],
    nippleP: ['乳头值'],
    nippleTxt: ['乳头描述', '乳头标签', 'nippleTags'],
    clitP: ['阴蒂值'],
    clitTxt: ['阴蒂描述', '阴蒂标签', 'clitTags'],
    ureP: ['尿道值'],
    ureTxt: ['尿道描述', '尿道标签', 'ureTags'],
    vagP: ['阴道值'],
    vagTxt: ['阴道描述', '阴道标签', 'vagTags'],
    analP: ['肛门值'],
    analTxt: ['肛门描述', '肛门标签', 'analTags'],
    headP: ['头部值', '头部健康'],
    headTxt: ['头部描述', '头部标签', 'headTags'],
    torsoP: ['躯干值', '躯干健康', 'bodyHealth'],
    torsoTxt: ['躯干描述', '躯干标签', 'bodyTags', 'torsoTags'],
    lHandP: ['左手值', '左手健康'],
    lHandTxt: ['左手描述', '左手标签', 'leftHandTags'],
    rHandP: ['右手值', '右手健康'],
    rHandTxt: ['右手描述', '右手标签', 'rightHandTags'],
    lLegP: ['左腿值', '左腿健康'],
    lLegTxt: ['左腿描述', '左腿标签', 'leftLegTags'],
    rLegP: ['右腿值', '右腿健康'],
    rLegTxt: ['右腿描述', '右腿标签', 'rightLegTags'],
    abnormal: ['异常状态', '异常'],

    relationList: ['relation_list', 'list', '人物关系', '关系列表'],
    relationListHtml: ['relationListHTML', 'relationListRaw'],
    reputationProfiles: ['风评档案', '风评', 'profiles', 'reputation', 'reputationList'],
    schoolRep: ['在校风评'],
    socialRep: ['社交风评'],
    netRep: ['网络风评'],
    familyRep: ['家庭风评'],
    oralCount: ['口交次数'],
    oralEval: ['口交评价'],
    nippleCount: ['乳头交次数'],
    nippleEval: ['乳头交评价'],
    ureCount: ['尿道交次数'],
    ureEval: ['尿道交评价'],
    vagCount: ['性交次数'],
    vagEval: ['性交评价'],
    analCount: ['肛交次数'],
    analEval: ['肛交评价'],
    fetishTags: ['性癖绝活', '性癖', 'fetish'],
};

const DEFAULT_STATE = {
    character: {
        name: '',
        avatar: '',
        description: '',
        personality: '',
        scenario: '',
        firstMessage: '',
        capturedAt: '',
    },
    main: {
        bg: '',
        char: '',
        name: '未命名',
        age: '—',
        time: '—',
        loc: '—',
        weather: '—',
        face: '—',
        head: '—',
        body: '—',
        lHand: '—',
        rHand: '—',
        groin: '—',
        lLeg: '—',
        rLeg: '—',
        task: '暂无任务',
        think: '暂无想法',
        love: 0,
        obey: 0,
        depr: 0,
        loveT: '—',
        obeyT: '—',
        deprT: '—',
    },
    clothes: {
        hair: '—',
        bra: '—',
        top: '—',
        undies: '—',
        bottom: '—',
        socks: '—',
        shoes: '—',
        head: '—',
        neck: '—',
        lArm: '—',
        rArm: '—',
        waist: '—',
        lLeg: '—',
        rLeg: '—',
        earP: '—',
        noseP: '—',
        lipP: '—',
        tongueP: '—',
        lNipP: '—',
        rNipP: '—',
        navelP: '—',
        clitP: '—',
        ureP: '—',
        lLabiaP: '—',
        rLabiaP: '—',
        analP: '—',
        nostrilToy: '—',
        mouthToy: '—',
        earToy: '—',
        lBreastToy: '—',
        rBreastToy: '—',
        handsToy: '—',
        legsToy: '—',
        clitToy: '—',
        ureToy: '—',
        vagToy: '—',
        analToy: '—',
    },
    body: {
        milkTxt: '—',
        milkVal: '—',
        milkP: 0,
        urineTxt: '—',
        urineVal: '—',
        urineP: 0,
        fecesTxt: '—',
        fecesVal: '—',
        fecesP: 0,
        axilHTxt: '—',
        axilHShape: '—',
        axilHP: 0,
        pubicHTxt: '—',
        pubicHShape: '—',
        pubicHP: 0,
        analHTxt: '—',
        analHShape: '—',
        analHP: 0,
        period: '未知',
        periodDate: '—',
        pregTxt: '未受孕',
        pregP: 0,
        pregVal: '—',
        nippleP: 0,
        nippleTxt: [],
        clitP: 0,
        clitTxt: [],
        ureP: 0,
        ureTxt: [],
        vagP: 0,
        vagTxt: [],
        analP: 0,
        analTxt: [],
        headP: 0,
        headTxt: [],
        torsoP: 0,
        torsoTxt: [],
        lHandP: 0,
        lHandTxt: [],
        rHandP: 0,
        rHandTxt: [],
        lLegP: 0,
        lLegTxt: [],
        rLegP: 0,
        rLegTxt: [],
        abnormal: [],
    },
    relations: {
        relationList: [],
        relationListHtml: '',
        reputationProfiles: [{ title: '综合风评', content: '暂无风评档案', score: 50 }],
        oralCount: 0,
        oralEval: '—',
        nippleCount: 0,
        nippleEval: '—',
        ureCount: 0,
        ureEval: '—',
        vagCount: 0,
        vagEval: '—',
        analCount: 0,
        analEval: '—',
        fetishTags: [],
    },
};

const SAMPLE_STATE = {
    character: {
        name: '林晚',
        avatar: '',
        description: '示例角色描述：一个在雨夜公寓里等待主人的年轻女性。',
        personality: '安静、敏感、容易害羞。',
        scenario: '雨夜的公寓客厅。',
        firstMessage: '她抬头看了你一眼，又很快低下头。',
        capturedAt: '2026-01-01T00:00:00.000Z',
    },
    main: {
        bg: '',
        char: '',
        name: '林晚',
        age: '22',
        time: '夜晚 21:30',
        loc: '公寓客厅',
        weather: '小雨',
        face: '脸颊微红，目光躲闪',
        head: '微微低头',
        body: '靠在沙发扶手边',
        lHand: '握着温热的杯柄',
        rHand: '放在膝上',
        groin: '并拢',
        lLeg: '屈起',
        rLeg: '伸直',
        task: '把泡好的茶端过去',
        think: '不想让他看出自己其实很紧张',
        love: 62,
        obey: 48,
        depr: 35,
        loveT: '心动',
        obeyT: '勉强顺从',
        deprT: '羞耻',
    },
    clothes: {
        hair: '黑色长发，半扎',
        bra: '白色蕾丝胸罩',
        top: '宽松针织衫',
        undies: '白色蕾丝内裤',
        bottom: '灰色短裤',
        socks: '白色短袜',
        shoes: '室内拖鞋',
        head: '无',
        neck: '细银项链',
        lArm: '无',
        rArm: '无',
        waist: '无',
        lLeg: '无',
        rLeg: '无',
        earP: '银色耳钉',
        noseP: '无',
        lipP: '无',
        tongueP: '无',
        lNipP: '无',
        rNipP: '无',
        navelP: '无',
        clitP: '无',
        ureP: '无',
        lLabiaP: '无',
        rLabiaP: '无',
        analP: '无',
        nostrilToy: '无',
        mouthToy: '无',
        earToy: '无',
        lBreastToy: '无',
        rBreastToy: '无',
        handsToy: '无',
        legsToy: '无',
        clitToy: '无',
        ureToy: '无',
        vagToy: '无',
        analToy: '无',
    },
    body: {
        milkTxt: '轻微涨感',
        milkVal: '少量',
        milkP: 30,
        urineTxt: '有尿意',
        urineVal: '中等',
        urineP: 55,
        fecesTxt: '无便意',
        fecesVal: '正常',
        fecesP: 10,
        axilHTxt: '已修剪',
        axilHShape: '稀疏',
        axilHP: 20,
        pubicHTxt: '已修剪',
        pubicHShape: '整齐',
        pubicHP: 30,
        analHTxt: '无',
        analHShape: '无',
        analHP: 0,
        period: '黄体期',
        periodDate: '距下次月经约 9 天',
        pregTxt: '未受孕',
        pregP: 0,
        pregVal: '未受孕',
        nippleP: 40,
        nippleTxt: ['轻微敏感', '偶尔发胀'],
        clitP: 25,
        clitTxt: ['安静'],
        ureP: 30,
        ureTxt: ['轻微尿意'],
        vagP: 35,
        vagTxt: ['湿润'],
        analP: 10,
        analTxt: ['无异常'],
        headP: 8,
        headTxt: ['清醒', '轻微眩晕'],
        torsoP: 18,
        torsoTxt: ['轻微发冷'],
        lHandP: 12,
        lHandTxt: ['手指微凉'],
        rHandP: 10,
        rHandTxt: ['稳定'],
        lLegP: 16,
        lLegTxt: ['有些发软'],
        rLegP: 14,
        rLegTxt: ['正常'],
        abnormal: ['无异常'],
    },
    relations: {
        relationList: [
            {
                name: '林晚',
                relation: '本人',
                love: 78,
                summary: '雨夜公寓里的等待者。',
                selfEval: '有些疲惫但还能坚持',
                otherEval: '被主人关注着',
                links: ['陈默'],
            },
            {
                name: '陈默',
                relation: '主人',
                love: 64,
                summary: '与林晚保持若即若离的依赖关系。',
                selfEval: '既害怕又依赖',
                otherEval: '觉得她今晚格外安静',
                links: ['林晚'],
            },
        ],
        relationListHtml: '',
        reputationProfiles: [
            { title: '雨夜公寓', content: '邻居觉得她最近很少出门，偶尔能在深夜听到低低的说话声。', score: 72 },
            { title: '社交圈', content: '朋友不多，但都认为她安静、敏感，不太会主动求助。', score: 64 },
        ],
        oralCount: 2,
        oralEval: '生疏但记得要领',
        nippleCount: 0,
        nippleEval: '几乎没有经验',
        ureCount: 0,
        ureEval: '完全陌生',
        vagCount: 1,
        vagEval: '仅有一次经历',
        analCount: 0,
        analEval: '没有经验',
        fetishTags: ['被注视', '轻微束缚', '羞耻感'],
    },
};

export function createDefaultState() {
    return deepClone(DEFAULT_STATE);
}

export function createSampleState() {
    return deepClone(SAMPLE_STATE);
}

export function readField(object, key, aliases = []) {
    if (!isPlainObject(object)) return undefined;
    const candidates = [key, ...(Array.isArray(aliases) ? aliases : [aliases])].filter(item => item !== undefined && item !== null);
    for (const candidate of candidates) {
        if (Object.prototype.hasOwnProperty.call(object, candidate) && object[candidate] !== undefined) {
            return object[candidate];
        }
    }
    const lowerCandidates = new Set(candidates.map(candidate => String(candidate).toLowerCase()));
    for (const [objectKey, value] of Object.entries(object)) {
        if (lowerCandidates.has(objectKey.toLowerCase())) return value;
    }
    return undefined;
}

function readSection(source, names) {
    const value = readField(source, names[0], names.slice(1));
    return isPlainObject(value) ? value : {};
}

export function toStringValue(value, fallback = '', maxLength = 2000, options = {}) {
    const allowEmpty = options.allowEmpty === true;
    if (value === undefined || value === null) return fallback;
    if (typeof value === 'string') {
        const text = value.replace(/\r\n?/g, '\n').trim();
        if (!text) return allowEmpty ? '' : fallback;
        return truncate(text, maxLength);
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
        return truncate(String(value), maxLength);
    }
    if (Array.isArray(value)) {
        const text = value
            .map(item => toStringValue(item, '', Math.max(50, Math.floor(maxLength / 2)), { allowEmpty: true }))
            .filter(Boolean)
            .join('、');
        if (!text) return allowEmpty ? '' : fallback;
        return truncate(text, maxLength);
    }
    if (isPlainObject(value)) {
        const inner = readField(value, 'text') ?? readField(value, 'value') ?? readField(value, 'label') ?? readField(value, 'name');
        if (inner !== undefined) return toStringValue(inner, fallback, maxLength, options);
        try {
            return truncate(JSON.stringify(value), maxLength);
        } catch {
            return fallback;
        }
    }
    return fallback;
}

export function toStringList(value, fallback = [], maxItems = 30, maxLength = 200) {
    if (value === undefined || value === null) return deepClone(fallback);
    let items;
    if (Array.isArray(value)) {
        items = value;
    } else if (typeof value === 'string') {
        const text = /<[a-z][\s\S]*>/i.test(value)
            ? value
                .replace(/<[^>]+>/g, '\n')
                .replace(/&nbsp;/gi, ' ')
                .replace(/&amp;/gi, '&')
                .replace(/&lt;/gi, '<')
                .replace(/&gt;/gi, '>')
                .replace(/&quot;/gi, '"')
                .replace(/&#39;/gi, "'")
            : value;
        items = text.split(/[、,，;；|\n\r]+/);
    } else if (isPlainObject(value)) {
        const inner = readField(value, 'text') ?? readField(value, 'value') ?? readField(value, 'label') ?? readField(value, 'name');
        items = inner !== undefined ? [inner] : [];
    } else if (typeof value === 'number' || typeof value === 'boolean') {
        items = [String(value)];
    } else {
        return deepClone(fallback);
    }

    const result = [];
    for (const item of items) {
        const text = toStringValue(item, '', maxLength, { allowEmpty: true }).replace(/\s+/g, ' ').trim();
        if (!text) continue;
        if (!result.includes(text)) result.push(text);
        if (result.length >= maxItems) break;
    }
    return result;
}

export function toPercent(value, fallback = 0) {
    if (value === undefined || value === null) return fallback;
    let number;
    if (typeof value === 'number') {
        number = value;
    } else if (typeof value === 'string') {
        const match = value.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
        if (!match) return fallback;
        number = Number(match[0]);
    } else {
        return fallback;
    }
    if (!Number.isFinite(number)) return fallback;
    return Math.max(0, Math.min(100, Math.round(number)));
}

export function toCount(value, fallback = 0) {
    if (value === undefined || value === null) return fallback;
    let number;
    if (typeof value === 'number') {
        number = value;
    } else if (typeof value === 'string') {
        const match = value.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
        if (!match) return fallback;
        number = Number(match[0]);
    } else {
        return fallback;
    }
    if (!Number.isFinite(number)) return fallback;
    return Math.max(0, Math.min(10000000, Math.floor(number)));
}

export function toRelationList(value) {
    let items = value;
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return [];
        if (trimmed.startsWith('[')) {
            try {
                items = JSON.parse(trimmed);
            } catch {
                return undefined;
            }
        } else {
            items = trimmed.split(/\n+/).map(line => line.split(/[|｜]/).map(part => part.trim())).filter(parts => parts.length > 0);
        }
    }
    if (!Array.isArray(items)) return undefined;

    const result = [];
    for (const item of items) {
        let name = '';
        let relation = '';
        let selfEval = '';
        let otherEval = '';
        let summary = '';
        let love = 0;
        let links = [];

        if (Array.isArray(item)) {
            [name = '', relation = '', selfEval = '', otherEval = ''] = item;
        } else if (isPlainObject(item)) {
            name = readField(item, 'name', ['姓名', '角色']) ?? '';
            relation = readField(item, 'relation', ['关系']) ?? '';
            selfEval = readField(item, 'selfEval', ['selfEvaluation', 'evalSelf', 'myEval', '评价', '芷奴的评价', '角色评价']) ?? '';
            otherEval = readField(item, 'otherEval', ['otherEvaluation', 'evalOther', 'theirEval', '对方的评价', '对方评价']) ?? '';
            summary = readField(item, 'summary', ['relationSummary', '关系简述', '简述', '描述', 'desc']) ?? '';
            love = readField(item, 'love', ['affection', 'favor', '好感', '好感度']) ?? 0;
            links = readField(item, 'links', ['related', 'relations', '连接', '关联']) ?? [];
        } else if (typeof item === 'string') {
            [name = '', relation = '', selfEval = '', otherEval = ''] = item.split(/[|｜]/).map(part => part.trim());
        } else {
            continue;
        }

        const cleanName = toStringValue(name, '', 80, { allowEmpty: true });
        if (!cleanName) continue;
        result.push({
            name: cleanName,
            relation: toStringValue(relation, '—', 80),
            love: toPercent(love, 0),
            summary: toStringValue(summary, '—', 300),
            selfEval: toStringValue(selfEval, '—', 300),
            otherEval: toStringValue(otherEval, '—', 300),
            links: toStringList(links, [], 20, 80),
        });
        if (result.length >= 50) break;
    }
    return result;
}

export function toReputationProfiles(value) {
    let items = value;
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return [];
        if (trimmed.startsWith('[')) {
            try {
                items = JSON.parse(trimmed);
            } catch {
                return [];
            }
        } else {
            items = trimmed.split(/\n+/).map(line => line.trim()).filter(Boolean);
        }
    }
    if (!Array.isArray(items)) return [];

    const result = [];
    for (const item of items) {
        let title = '';
        let content = '';
        let rawScore = 50;
        if (isPlainObject(item)) {
            title = readField(item, 'title', ['标题', '名称', '类别', 'category', 'type']) ?? '';
            content = readField(item, 'content', ['内容', '评价', 'text', 'desc', 'description']) ?? '';
            rawScore = readField(item, 'score', ['风评指数', '指数', 'rating', 'value', 'reputationScore']) ?? 50;
        } else if (typeof item === 'string') {
            content = item;
        } else {
            continue;
        }
        const cleanContent = toStringValue(content, '', 1000, { allowEmpty: true });
        if (!cleanContent) continue;
        const cleanTitle = toStringValue(title, `风评档案 ${result.length + 1}`, 80);
        const numericScore = Number(rawScore);
        const score = Number.isFinite(numericScore)
            ? Math.max(1, Math.min(100, Math.round(numericScore)))
            : 50;
        result.push({ title: cleanTitle, content: cleanContent, score });
        if (result.length >= 50) break;
    }
    return result;
}

export function normalizeState(input, base = createDefaultState()) {
    const source = isPlainObject(input) ? input : {};
    const fallback = isPlainObject(base) ? base : createDefaultState();
    const out = deepClone(fallback);

    // 保证四个分区始终存在，并且旧数据缺字段时也能正常渲染。
    const defaults = createDefaultState();
    out.character = { ...defaults.character, ...(isPlainObject(out.character) ? out.character : {}) };
    out.main = { ...defaults.main, ...(isPlainObject(out.main) ? out.main : {}) };
    out.clothes = { ...defaults.clothes, ...(isPlainObject(out.clothes) ? out.clothes : {}) };
    out.body = { ...defaults.body, ...(isPlainObject(out.body) ? out.body : {}) };
    out.relations = { ...defaults.relations, ...(isPlainObject(out.relations) ? out.relations : {}) };

    const characterSource = readSection(source, ['character', 'characterInfo', '角色信息']);
    for (const key of CHARACTER_TEXT_FIELDS) {
        const value = readField(characterSource, key);
        if (value !== undefined && value !== null) {
            out.character[key] = toStringValue(value, out.character[key], 4000);
        }
    }

    const mainSource = readSection(source, ['main', 'mainStatus', '主要状态', '主要', 'core']);
    for (const key of MAIN_TEXT_FIELDS) {
        const value = readField(mainSource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) {
            out.main[key] = toStringValue(value, out.main[key], key === 'bg' || key === 'char' ? 4000 : 2000, {
                allowEmpty: key === 'bg' || key === 'char',
            });
        }
    }
    for (const key of MAIN_PERCENT_FIELDS) {
        const value = readField(mainSource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) out.main[key] = toPercent(value, out.main[key]);
    }

    const clothesSource = readSection(source, ['clothes', 'clothing', 'outfit', '衣饰状态', '衣饰']);
    for (const key of CLOTHES_FIELDS) {
        const value = readField(clothesSource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) out.clothes[key] = toStringValue(value, out.clothes[key], 1000);
    }

    const bodySource = readSection(source, ['body', 'physical', '肉体状态', '肉体']);
    for (const key of BODY_TEXT_FIELDS) {
        const value = readField(bodySource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) out.body[key] = toStringValue(value, out.body[key], 2000);
    }
    for (const key of BODY_PERCENT_FIELDS) {
        const value = readField(bodySource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) out.body[key] = toPercent(value, out.body[key]);
    }
    for (const key of BODY_TAG_FIELDS) {
        const value = readField(bodySource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) out.body[key] = toStringList(value, out.body[key], 30, 200);
    }
    for (const key of BODY_LIST_FIELDS) {
        const value = readField(bodySource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) out.body[key] = toStringList(value, out.body[key], 30, 300);
    }

    const relationsSource = readSection(source, ['relations', 'relationship', 'relationships', '关系状态', '关系']);
    for (const key of RELATION_TEXT_FIELDS) {
        const value = readField(relationsSource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) out.relations[key] = toStringValue(value, out.relations[key], 2000);
    }
    for (const key of RELATION_COUNT_FIELDS) {
        const value = readField(relationsSource, key, FIELD_ALIASES[key]);
        if (value !== undefined && value !== null) out.relations[key] = toCount(value, out.relations[key]);
    }

    const rawRelationList = readField(relationsSource, 'relationList', FIELD_ALIASES.relationList);
    const rawRelationListHtml = readField(relationsSource, 'relationListHtml', FIELD_ALIASES.relationListHtml);
    const hasRelationListHtml = rawRelationListHtml !== undefined && rawRelationListHtml !== null;
    const hasRelationList = rawRelationList !== undefined && rawRelationList !== null;
    if (hasRelationListHtml) {
        out.relations.relationListHtml = toStringValue(rawRelationListHtml, out.relations.relationListHtml, 30000, { allowEmpty: true });
    }
    if (hasRelationList) {
        if (typeof rawRelationList === 'string' && /<[a-z][\s\S]*>/i.test(rawRelationList)) {
            out.relations.relationListHtml = toStringValue(rawRelationList, out.relations.relationListHtml, 30000, { allowEmpty: true });
        } else {
            const parsed = toRelationList(rawRelationList);
            if (parsed !== undefined) {
                out.relations.relationList = parsed;
                if (!hasRelationListHtml) out.relations.relationListHtml = '';
            }
        }
    }

    out.relations.reputationProfiles = toReputationProfiles(out.relations.reputationProfiles);
    const rawProfiles = readField(relationsSource, 'reputationProfiles', FIELD_ALIASES.reputationProfiles);
    if (rawProfiles !== undefined && rawProfiles !== null) {
        const parsedProfiles = toReputationProfiles(rawProfiles);
        if (parsedProfiles.length) out.relations.reputationProfiles = parsedProfiles;
    }
    const hasMeaningfulProfile = out.relations.reputationProfiles.some(item => (
        item?.content && item.content !== '暂无风评档案'
    ));
    if (!hasMeaningfulProfile) {
        const legacyProfiles = [
            ['在校风评', readField(relationsSource, 'schoolRep', FIELD_ALIASES.schoolRep)],
            ['社交风评', readField(relationsSource, 'socialRep', FIELD_ALIASES.socialRep)],
            ['网络风评', readField(relationsSource, 'netRep', FIELD_ALIASES.netRep)],
            ['家庭风评', readField(relationsSource, 'familyRep', FIELD_ALIASES.familyRep)],
        ]
            .map(([title, content]) => ({ title, content: toStringValue(content, '', 1000, { allowEmpty: true }), score: 50 }))
            .filter(item => item.content && item.content !== '—');
        if (legacyProfiles.length) out.relations.reputationProfiles = legacyProfiles;
    }
    if (!Array.isArray(out.relations.reputationProfiles) || out.relations.reputationProfiles.length === 0) {
        out.relations.reputationProfiles = [{ title: '综合风评', content: '暂无风评档案', score: 50 }];
    }
    out.relations.reputationProfiles = out.relations.reputationProfiles.slice(0, 50);
    delete out.relations.schoolRep;
    delete out.relations.socialRep;
    delete out.relations.netRep;
    delete out.relations.familyRep;

    const rawFetishTags = readField(relationsSource, 'fetishTags', FIELD_ALIASES.fetishTags);
    if (rawFetishTags !== undefined && rawFetishTags !== null) {
        out.relations.fetishTags = toStringList(rawFetishTags, out.relations.fetishTags, 30, 120);
    }

    return out;
}

export function mergeState(base, patch) {
    return normalizeState(patch, base);
}

export function stateToPromptJson(state) {
    return JSON.stringify(state, null, 2);
}

export function buildDefaultSystemPrompt(settings = {}) {
    const sampleState = createSampleState();
    delete sampleState.relations.relationListHtml;
    const sample = stateToPromptJson(sampleState);
    const profileMax = Math.max(1, Math.min(50, Number(settings?.reputationProfileMax) || 10));
    return [
        '你是角色扮演聊天里的“状态栏变量改写器”。你的任务是根据最近的剧情，更新角色当前的状态变量。',
        '只输出一个 JSON 对象，不要输出 Markdown 代码块、解释、前后缀或多余文字。',
        '',
        '规则：',
        '1. 只根据给出的最近对话和当前状态更新；没有在剧情中发生的变化不要凭空编造。',
        '2. 当前状态中已有的字段，如果剧情没有涉及，请原样保留。',
        '3. 四个分区必须全部返回：main、clothes、body、relations。每个分区里的字段也要完整返回。',
        '4. 百分比字段（love、obey、depr、*P）是 0 到 100 的整数。次数（*Count）是非负整数。',
        '5. body.nippleTxt、clitTxt、ureTxt、vagTxt、analTxt、headTxt、torsoTxt、lHandTxt、rHandTxt、lLegTxt、rLegTxt、abnormal 是字符串数组；relations.fetishTags 也是字符串数组。',
        '6. relations.relationList 是对象数组，每项包含 name、relation、love、summary、selfEval、otherEval、links 字段；love 是 0-100 的好感度，links 是关联角色名字符串数组。保留没有发生变化的人物。',
        `7. relations.reputationProfiles 是动态风评档案数组，每项包含 title、content、score 三个字段；必须生成 1 到 ${profileMax} 条。title 必须是社交圈简称（2-8 个字，如“校园”“社会”“家庭”“临江市”“国内”），content 要写该社交圈的整体风评，而不是单个人或单一事件；score 是 1-100 的整数风评指数。至少保留 1 条。`,
        '8. main.bg 和 main.char 是图片 URL。只有剧情明确提供了新 URL 时才修改；否则保留当前值。',
        '9. 所有描述使用简体中文，简洁但具体。数组元素不要太长。',
        '10. 这些字段最终保存在 MVU 的 stat_data.statusbar 下；你只需要返回 statusbar 对象本身。',
        '11. character 是已经截获记录的角色卡信息（姓名、头像、描述等），只作为上下文参考，必须原样保留，不要修改。',
        '',
        '返回结构示例（值只是示例，请按实际剧情更新）：',
        sample,
    ].join('\n');
}

export function buildUserPrompt(state, messages) {
    const promptState = deepClone(state);
    if (isPlainObject(promptState.relations)) {
        // 原始关系 HTML 只用于标签模式显示，不发给改写模型，避免模型原样回显旧 HTML。
        promptState.relations.relationListHtml = '';
    }
    const stateJson = JSON.stringify(promptState);
    const dialogue = (messages || []).map(message => {
        const speaker = message.speaker || message.name || (message.role === 'user' ? '用户' : '角色');
        return `[${speaker}] ${message.content}`;
    }).join('\n');
    return [
        '【当前状态 JSON】',
        stateJson,
        '',
        '【最近对话】',
        dialogue || '（暂无对话）',
        '',
        '请根据以上最近对话更新状态，返回完整的四分区 JSON。只输出 JSON。',
    ].join('\n');
}

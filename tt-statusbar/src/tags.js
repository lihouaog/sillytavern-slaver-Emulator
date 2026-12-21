import { createDefaultState, normalizeState } from './schema.js';

const MAIN_RE = /\[性奴主要状态\s+Bg=([\s\S]*?)\s+Char=([\s\S]*?)\s+Name=([\s\S]*?)\s+Age=([\s\S]*?)\s+Time=([\s\S]*?)\s+Loc=([\s\S]*?)\s+Weather=([\s\S]*?)\s+Face=([\s\S]*?)\s+Head=([\s\S]*?)\s+Body=([\s\S]*?)\s+LHand=([\s\S]*?)\s+RHand=([\s\S]*?)\s+Groin=([\s\S]*?)\s+LLeg=([\s\S]*?)\s+RLeg=([\s\S]*?)\s+Task=([\s\S]*?)\s+Think=([\s\S]*?)\s+Love=(\d+)\s+Obey=(\d+)\s+Depr=(\d+)\s+LoveT=([\s\S]*?)\s+ObeyT=([\s\S]*?)\s+DeprT=([\s\S]*?)\s*\]/;
const CLOTHES_RE = /\[性奴衣饰状态\s+Hair=([\s\S]*?)\s+Bra=([\s\S]*?)\s+Top=([\s\S]*?)\s+Undies=([\s\S]*?)\s+Bottom=([\s\S]*?)\s+Socks=([\s\S]*?)\s+Shoes=([\s\S]*?)\s+Head=([\s\S]*?)\s+Neck=([\s\S]*?)\s+LArm=([\s\S]*?)\s+RArm=([\s\S]*?)\s+Waist=([\s\S]*?)\s+LLeg=([\s\S]*?)\s+RLeg=([\s\S]*?)\s+EarP=([\s\S]*?)\s+NoseP=([\s\S]*?)\s+LipP=([\s\S]*?)\s+TongueP=([\s\S]*?)\s+LNipP=([\s\S]*?)\s+RNipP=([\s\S]*?)\s+NavelP=([\s\S]*?)\s+ClitP=([\s\S]*?)\s+UreP=([\s\S]*?)\s+LLabiaP=([\s\S]*?)\s+RLabiaP=([\s\S]*?)\s+AnalP=([\s\S]*?)\s+NostrilToy=([\s\S]*?)\s+MouthToy=([\s\S]*?)\s+EarToy=([\s\S]*?)\s+LBreasToy=([\s\S]*?)\s+RBreasToy=([\s\S]*?)\s+HandsToy=([\s\S]*?)\s+LegsToy=([\s\S]*?)\s+ClitToy=([\s\S]*?)\s+UreToy=([\s\S]*?)\s+VagToy=([\s\S]*?)\s+AnalToy=([\s\S]*?)\s*\]/;
const BODY_RE = /\[性奴肉体状态\s+MilkTxt=(.*?)\s+MilkVal=(.*?)\s+MilkP=(\d+)\s+UrineTxt=(.*?)\s+UrineVal=(.*?)\s+UrineP=(\d+)\s+FecesTxt=(.*?)\s+FecesVal=(.*?)\s+FecesP=(\d+)\s+AxilHTxt=(.*?)\s+AxilHShape=(.*?)\s+AxilHP=(\d+)\s+PubicHTxt=(.*?)\s+PubicHShape=(.*?)\s+PubicHP=(\d+)\s+AnalHTxt=(.*?)\s+AnalHShape=(.*?)\s+AnalHP=(\d+)\s+Period=(.*?)\s+PeriodDate=(.*?)\s+PregTxt=(.*?)\s+PregP=(\d+)\s+PregVal=(.*?)\s+NippleP=(\d+)\s+NippleTxt=([\s\S]*?)\s+ClitP=(\d+)\s+ClitTxt=([\s\S]*?)\s+UreP=(\d+)\s+UreTxt=([\s\S]*?)\s+VagP=(\d+)\s+VagTxt=([\s\S]*?)\s+AnalP=(\d+)\s+AnalTxt=([\s\S]*?)\s+Abnormal=([\s\S]*?)\s*\]/;
const RELATIONS_RE = /\[性奴关系状态\s+RelationList=([\s\S]*?)\s+SchoolRep=(.*?)\s+SocialRep=(.*?)\s+NetRep=(.*?)\s+FamilyRep=(.*?)\s+OralCount=(\d+)\s+OralEval=(.*?)\s+NippleCount=(\d+)\s+NippleEval=(.*?)\s+UreCount=(\d+)\s+UreEval=(.*?)\s+VagCount=(\d+)\s+VagEval=(.*?)\s+AnalCount=(\d+)\s+AnalEval=(.*?)\s+FetishTags=([\s\S]*?)\s*\]/;

const GLOBAL_PATTERNS = [
    new RegExp(MAIN_RE.source, 'g'),
    new RegExp(CLOTHES_RE.source, 'g'),
    new RegExp(BODY_RE.source, 'g'),
    new RegExp(RELATIONS_RE.source, 'g'),
];

const MAIN_KEYS = [
    'bg', 'char', 'name', 'age', 'time', 'loc', 'weather', 'face', 'head', 'body',
    'lHand', 'rHand', 'groin', 'lLeg', 'rLeg', 'task', 'think', 'love', 'obey', 'depr',
    'loveT', 'obeyT', 'deprT',
];
const CLOTHES_KEYS = [
    'hair', 'bra', 'top', 'undies', 'bottom', 'socks', 'shoes', 'head', 'neck',
    'lArm', 'rArm', 'waist', 'lLeg', 'rLeg',
    'earP', 'noseP', 'lipP', 'tongueP', 'lNipP', 'rNipP', 'navelP', 'clitP', 'ureP',
    'lLabiaP', 'rLabiaP', 'analP',
    'nostrilToy', 'mouthToy', 'earToy', 'lBreastToy', 'rBreastToy', 'handsToy', 'legsToy',
    'clitToy', 'ureToy', 'vagToy', 'analToy',
];
const BODY_KEYS = [
    'milkTxt', 'milkVal', 'milkP', 'urineTxt', 'urineVal', 'urineP', 'fecesTxt', 'fecesVal', 'fecesP',
    'axilHTxt', 'axilHShape', 'axilHP', 'pubicHTxt', 'pubicHShape', 'pubicHP',
    'analHTxt', 'analHShape', 'analHP', 'period', 'periodDate', 'pregTxt', 'pregP', 'pregVal',
    'nippleP', 'nippleTxt', 'clitP', 'clitTxt', 'ureP', 'ureTxt', 'vagP', 'vagTxt', 'analP', 'analTxt',
    'abnormal',
];
const RELATIONS_KEYS = [
    'relationListHtml', 'schoolRep', 'socialRep', 'netRep', 'familyRep',
    'oralCount', 'oralEval', 'nippleCount', 'nippleEval', 'ureCount', 'ureEval',
    'vagCount', 'vagEval', 'analCount', 'analEval', 'fetishTags',
];

function groupValues(match, keys) {
    const section = {};
    for (let index = 0; index < keys.length; index++) {
        const value = match[index + 1];
        if (value !== undefined) section[keys[index]] = value;
    }
    return section;
}

export function stripStatusTags(text) {
    let result = String(text ?? '');
    for (const pattern of GLOBAL_PATTERNS) {
        result = result.replace(pattern, '');
    }
    return result.replace(/\n{3,}/g, '\n\n').trim();
}

export function parseStatusTags(text, base = createDefaultState()) {
    const source = String(text ?? '');
    const main = MAIN_RE.exec(source);
    const clothes = CLOTHES_RE.exec(source);
    const body = BODY_RE.exec(source);
    const relations = RELATIONS_RE.exec(source);

    const found = {
        main: Boolean(main),
        clothes: Boolean(clothes),
        body: Boolean(body),
        relations: Boolean(relations),
    };
    const foundAny = Object.values(found).some(Boolean);
    const foundAll = found.main && found.clothes && found.body && found.relations;

    if (!foundAny) {
        return { found: false, foundAll: false, state: normalizeState({}, base), patch: null, sections: found };
    }

    const patch = {};
    if (main) patch.main = groupValues(main, MAIN_KEYS);
    if (clothes) patch.clothes = groupValues(clothes, CLOTHES_KEYS);
    if (body) patch.body = groupValues(body, BODY_KEYS);
    if (relations) patch.relations = groupValues(relations, RELATIONS_KEYS);

    return {
        found: true,
        foundAll,
        state: normalizeState(patch, base),
        patch,
        sections: found,
    };
}

export function findLatestAssistantMessageWithTags(messages) {
    for (let index = messages.length - 1; index >= 0; index--) {
        const message = messages[index];
        if (!message || message.is_user || message.is_system) continue;
        const parsed = parseStatusTags(message.mes || message.text || '');
        if (parsed.found) return { message, index, parsed };
    }
    return null;
}

export const STATUS_DATA_KEY = 'statusbar';

/**
 * 用 Zod 4 定义状态栏变量。
 *
 * 这里只描述 `stat_data.statusbar` 这一层；外层 `stat_data` 由 MVU 的
 * `registerMvuSchema` 用 loose object 包住，所以角色卡自己的变量不会被吞掉。
 *
 * 用法（角色卡 schema）：
 *   import { createStatusBarSchema } from '/scripts/extensions/third-party/tt-statusbar/src/status-schema.js';
 *   export const Schema = z.object({
 *     ...已有字段,
 *     statusbar: createStatusBarSchema(z),
 *   });
 */
export function createStatusBarSchema(z) {
    if (!z || typeof z.object !== 'function') {
        throw new Error('createStatusBarSchema 需要传入 Zod 4 的 z');
    }

    const text = (fallback = '—') => z.string().prefault(fallback);
    const percent = () => z.coerce.number()
        .transform(value => {
            const number = Number(value);
            if (!Number.isFinite(number)) return 0;
            return Math.max(0, Math.min(100, Math.round(number)));
        })
        .prefault(0);
    const count = () => z.coerce.number()
        .transform(value => {
            const number = Number(value);
            if (!Number.isFinite(number)) return 0;
            return Math.max(0, Math.floor(number));
        })
        .prefault(0);
    const score = () => z.coerce.number()
        .transform(value => {
            const number = Number(value);
            if (!Number.isFinite(number)) return 50;
            return Math.max(1, Math.min(100, Math.round(number)));
        })
        .prefault(50);
    const stringList = () => z.array(z.string()).prefault([]);

    const character = z.object({
        name: text(''),
        avatar: text(''),
        description: text(''),
        personality: text(''),
        scenario: text(''),
        firstMessage: text(''),
        capturedAt: text(''),
    }).prefault({});

    const main = z.object({
        bg: text(''),
        char: text(''),
        name: text('未命名'),
        age: text('—'),
        time: text('—'),
        loc: text('—'),
        weather: text('—'),
        face: text('—'),
        head: text('—'),
        body: text('—'),
        lHand: text('—'),
        rHand: text('—'),
        groin: text('—'),
        lLeg: text('—'),
        rLeg: text('—'),
        task: text('暂无任务'),
        think: text('暂无想法'),
        love: percent(),
        obey: percent(),
        depr: percent(),
        loveT: text('—'),
        obeyT: text('—'),
        deprT: text('—'),
    }).prefault({});

    const clothes = z.object({
        hair: text('—'),
        bra: text('—'),
        top: text('—'),
        undies: text('—'),
        bottom: text('—'),
        socks: text('—'),
        shoes: text('—'),
        head: text('—'),
        neck: text('—'),
        lArm: text('—'),
        rArm: text('—'),
        waist: text('—'),
        lLeg: text('—'),
        rLeg: text('—'),
        earP: text('—'),
        noseP: text('—'),
        lipP: text('—'),
        tongueP: text('—'),
        lNipP: text('—'),
        rNipP: text('—'),
        navelP: text('—'),
        clitP: text('—'),
        ureP: text('—'),
        lLabiaP: text('—'),
        rLabiaP: text('—'),
        analP: text('—'),
        nostrilToy: text('—'),
        mouthToy: text('—'),
        earToy: text('—'),
        lBreastToy: text('—'),
        rBreastToy: text('—'),
        handsToy: text('—'),
        legsToy: text('—'),
        clitToy: text('—'),
        ureToy: text('—'),
        vagToy: text('—'),
        analToy: text('—'),
    }).prefault({});

    const body = z.object({
        milkTxt: text('—'),
        milkVal: text('—'),
        milkP: percent(),
        urineTxt: text('—'),
        urineVal: text('—'),
        urineP: percent(),
        fecesTxt: text('—'),
        fecesVal: text('—'),
        fecesP: percent(),
        axilHTxt: text('—'),
        axilHShape: text('—'),
        axilHP: percent(),
        pubicHTxt: text('—'),
        pubicHShape: text('—'),
        pubicHP: percent(),
        analHTxt: text('—'),
        analHShape: text('—'),
        analHP: percent(),
        period: text('未知'),
        periodDate: text('—'),
        pregTxt: text('未受孕'),
        pregP: percent(),
        pregVal: text('—'),
        nippleP: percent(),
        nippleTxt: stringList(),
        clitP: percent(),
        clitTxt: stringList(),
        ureP: percent(),
        ureTxt: stringList(),
        vagP: percent(),
        vagTxt: stringList(),
        analP: percent(),
        analTxt: stringList(),
        headP: percent(),
        headTxt: stringList(),
        torsoP: percent(),
        torsoTxt: stringList(),
        lHandP: percent(),
        lHandTxt: stringList(),
        rHandP: percent(),
        rHandTxt: stringList(),
        lLegP: percent(),
        lLegTxt: stringList(),
        rLegP: percent(),
        rLegTxt: stringList(),
        abnormal: stringList(),
    }).prefault({});

    const relationEntry = z.object({
        name: text(''),
        relation: text('—'),
        love: percent(),
        summary: text('—'),
        selfEval: text('—'),
        otherEval: text('—'),
        links: stringList(),
    }).prefault({});

    const reputationProfileEntry = z.object({
        title: text(''),
        content: text(''),
        score: score(),
    }).prefault({});

    const relations = z.object({
        relationList: z.array(relationEntry).prefault([]),
        relationListHtml: text(''),
        reputationProfiles: z.array(reputationProfileEntry).prefault([]),
        oralCount: count(),
        oralEval: text('—'),
        nippleCount: count(),
        nippleEval: text('—'),
        ureCount: count(),
        ureEval: text('—'),
        vagCount: count(),
        vagEval: text('—'),
        analCount: count(),
        analEval: text('—'),
        fetishTags: stringList(),
    }).prefault({});

    return z.object({
        character,
        main,
        clothes,
        body,
        relations,
    }).prefault({});
}

/**
 * MVU 外层结构：stat_data.statusbar。
 * 传给 registerMvuSchema 时，工具会把它转成 loose object，保留角色卡其他变量。
 */
export function createMvuStatusSchema(z) {
    const schema = {
        [STATUS_DATA_KEY]: createStatusBarSchema(z),
    };
    // 顶层保持宽松：状态栏只是 MVU stat_data 的一部分，不能吞掉角色卡自己的变量。
    return typeof z.looseObject === 'function' ? z.looseObject(schema) : z.object(schema);
}

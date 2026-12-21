import {
    bodyPanelTemplate,
    clothesPanelTemplate,
    containerTemplate,
    mainPanelTemplate,
    relationsPanelTemplate,
} from './templates.js';
import { CLOTHES_FIELDS, normalizeState } from './schema.js';
import { escapeAttr, escapeHtml } from './text.js';

const PLACEHOLDER_BG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="288" height="432">'
    + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
    + '<stop offset="0" stop-color="#1a202c"/><stop offset="1" stop-color="#2d3748"/>'
    + '</linearGradient></defs>'
    + '<rect width="288" height="432" fill="url(#g)"/>'
    + '<text x="144" y="216" fill="#4a5568" font-size="18" text-anchor="middle" font-family="sans-serif">BG</text>'
    + '</svg>',
)}`;

const PLACEHOLDER_CHAR = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="288" height="432">'
    + '<rect width="288" height="432" fill="#141821"/>'
    + '<circle cx="144" cy="154" r="48" fill="#2d3748"/>'
    + '<rect x="84" y="224" width="120" height="152" rx="60" fill="#2d3748"/>'
    + '</svg>',
)}`;

function fillTemplate(template, values) {
    return template.replace(/\$(\d+)/g, (_match, index) => {
        const value = values[Number(index) - 1];
        return value === undefined || value === null ? '' : String(value);
    });
}

function escapeText(value) {
    return escapeHtml(value);
}

function numeric(value, max = 100) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0';
    return String(Math.max(0, Math.min(max, Math.round(number))));
}

function safeImageUrl(value, fallback) {
    const raw = String(value ?? '').trim();
    if (!raw) return fallback;
    if (/^(?:https?:|data:image\/|blob:|\/)/i.test(raw)) return escapeAttr(raw);
    if (/^[a-z0-9._~\-]+(?:\/|$)/i.test(raw)) return escapeAttr(raw);
    return fallback;
}

function healthLevel(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 1;
    return Math.max(1, Math.min(5, Math.ceil(Math.max(0, Math.min(100, number)) / 20)));
}

function tagsHtml(tags, level) {
    const list = Array.isArray(tags) ? tags : [];
    if (!list.length) return '<span class="h1">无异常</span>';
    const cssClass = `h${healthLevel(level)}`;
    return list.map(tag => `<span class="${cssClass}">${escapeText(tag)}</span>`).join('');
}

function abnormalHtml(items) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return '<li>无异常</li>';
    return list.map(item => `<li>${escapeText(item)}</li>`).join('');
}

function relationBubbleChartHtml(relations, mainName) {
    const list = Array.isArray(relations.relationList) ? relations.relationList : [];
    const nodes = list
        .map(entry => ({
            name: String(entry.name || ''),
            relation: String(entry.relation || ''),
            love: Number(entry.love) || 0,
            summary: String(entry.summary || ''),
            selfEval: String(entry.selfEval || ''),
            otherEval: String(entry.otherEval || ''),
            links: Array.isArray(entry.links) ? entry.links.map(String) : [],
        }))
        .filter(node => node.name);
    const data = { mainName: String(mainName || ''), nodes };
    return `<div class="ttsb-relation-bubble-chart" data-ttsb-relation-chart data-relations="${escapeAttr(JSON.stringify(data))}">
        <div class="ttsb-relation-bubble-head">
            <span class="ttsb-relation-bubble-title">关系动态气泡</span>
            <span class="ttsb-relation-bubble-legend">颜色越暖，好感越高</span>
        </div>
        <div class="ttsb-relation-bubble-canvas" data-ttsb-relation-canvas>
            <svg class="ttsb-relation-bubble-lines" aria-hidden="true"></svg>
            <div class="ttsb-relation-bubble-nodes"></div>
            <div class="ttsb-relation-tooltip" data-ttsb-relation-tooltip></div>
        </div>
        <div class="ttsb-relation-bubble-hint">长按拖拽气泡 · 点击查看关系详情</div>
        <div class="ttsb-relation-bubble-detail" data-ttsb-relation-detail>
            <div class="ttsb-relation-detail-empty">点击一个气泡查看关系简述、角色评价和对方评价。</div>
        </div>
    </div>`;
}

function reputationProfilesHtml(relations) {
    const list = Array.isArray(relations.reputationProfiles) ? relations.reputationProfiles : [];
    if (!list.length) return '<div class="ttsb-reputation-empty">暂无风评档案</div>';
    return `<div class="ttsb-reputation-profiles">${list.map((profile, index) => {
        const rawScore = Number(profile.score);
        const score = Number.isFinite(rawScore) ? Math.max(1, Math.min(100, Math.round(rawScore))) : 50;
        return `<div class="ttsb-reputation-profile">
            <div class="ttsb-reputation-head">
                <div class="ttsb-reputation-title">${escapeText(profile.title || `风评档案 ${index + 1}`)}</div>
                <div class="ttsb-reputation-score">风评 ${score}</div>
            </div>
            <div class="ttsb-reputation-content">${escapeText(profile.content || '')}</div>
        </div>`;
    }).join('')}</div>`;
}

function fetishHtml(tags) {
    const list = Array.isArray(tags) ? tags : [];
    if (!list.length) return '<span style="color: #718096;">暂无</span>';
    return list.map(tag => (
        '<span style="display: inline-block; padding: 2px 8px; border: 1px solid rgba(159, 122, 234, 0.6);'
        + ' border-radius: 12px; background: rgba(159, 122, 234, 0.15); color: #d6bcfa;">'
        + `${escapeText(tag)}</span>`
    )).join('');
}

function isSafeLink(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return false;
    if (/^(?:https?:|mailto:|#|\/)/i.test(raw)) return true;
    return /^[a-z0-9._~\-]+(?:\/|$)/i.test(raw);
}

function sanitizeHtml(html) {
    const source = String(html ?? '');
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
        return escapeHtml(source);
    }

    const template = document.createElement('template');
    template.innerHTML = source;

    const allowedTags = new Set([
        'DIV', 'SPAN', 'P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SMALL',
        'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'IMG', 'A', 'HR',
        'DETAILS', 'SUMMARY',
    ]);

    const visit = node => {
        for (const child of Array.from(node.children)) {
            if (!allowedTags.has(child.tagName)) {
                child.remove();
                continue;
            }
            for (const attribute of Array.from(child.attributes)) {
                const name = attribute.name.toLowerCase();
                const value = attribute.value;
                if (name.startsWith('on') || ['srcdoc', 'srcset', 'formaction', 'poster', 'background', 'xlink:href'].includes(name)) {
                    child.removeAttribute(attribute.name);
                    continue;
                }
                if ((name === 'href' || name === 'src') && !isSafeLink(value)) {
                    child.removeAttribute(attribute.name);
                    continue;
                }
                if (name === 'style' && /expression\s*\(|url\s*\(\s*['"]?\s*javascript:/i.test(value)) {
                    child.removeAttribute(attribute.name);
                    continue;
                }
                if (name === 'id') {
                    child.removeAttribute(attribute.name);
                }
            }
            visit(child);
        }
    };

    visit(template.content);
    return template.innerHTML;
}

function sexTrendChartHtml(relations, sexTrends, characterName) {
    const fallback = {
        characterName: String(characterName || ''),
        now: Date.now(),
        acts: {
            oral: { label: '口腔', count: Number(relations.oralCount) || 0, eval: String(relations.oralEval || '—'), points: [] },
            nipple: { label: '乳房', count: Number(relations.nippleCount) || 0, eval: String(relations.nippleEval || '—'), points: [] },
            ure: { label: '尿道', count: Number(relations.ureCount) || 0, eval: String(relations.ureEval || '—'), points: [] },
            vag: { label: '阴道', count: Number(relations.vagCount) || 0, eval: String(relations.vagEval || '—'), points: [] },
            anal: { label: '肛门', count: Number(relations.analCount) || 0, eval: String(relations.analEval || '—'), points: [] },
        },
    };
    const data = sexTrends && typeof sexTrends === 'object' ? sexTrends : fallback;
    return `<div class="ttsb-sex-trend-chart" data-ttsb-sex-trend data-trends="${escapeAttr(JSON.stringify(data))}">
        <div class="ttsb-sex-trend-empty">性经验趋势加载中…</div>
    </div>`;
}

export function renderStatusHtml(inputState, options = {}) {
    const state = normalizeState(inputState);
    const shellId = String(options.shellId || 'default').replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
    const main = state.main;
    const clothes = state.clothes;
    const body = state.body;
    const relations = state.relations;

    const mainValues = [
        safeImageUrl(main.bg, PLACEHOLDER_BG),
        safeImageUrl(main.char, PLACEHOLDER_CHAR),
        escapeText(main.name),
        escapeText(main.age),
        escapeText(main.time),
        escapeText(main.loc),
        escapeText(main.weather),
        escapeText(main.face),
        escapeText(main.head),
        escapeText(main.body),
        escapeText(main.lHand),
        escapeText(main.rHand),
        escapeText(main.groin),
        escapeText(main.lLeg),
        escapeText(main.rLeg),
        escapeText(main.task),
        escapeText(main.think),
        numeric(main.love),
        numeric(main.obey),
        numeric(main.depr),
        escapeText(main.loveT),
        escapeText(main.obeyT),
        escapeText(main.deprT),
    ];

    const clothesValues = CLOTHES_FIELDS.map(key => escapeText(clothes[key]));

    const bodyValues = [
        escapeText(body.milkTxt), escapeText(body.milkVal), numeric(body.milkP),
        escapeText(body.urineTxt), escapeText(body.urineVal), numeric(body.urineP),
        escapeText(body.fecesTxt), escapeText(body.fecesVal), numeric(body.fecesP),
        escapeText(body.axilHTxt), escapeText(body.axilHShape), numeric(body.axilHP),
        escapeText(body.pubicHTxt), escapeText(body.pubicHShape), numeric(body.pubicHP),
        escapeText(body.analHTxt), escapeText(body.analHShape), numeric(body.analHP),
        escapeText(body.period), escapeText(body.periodDate), escapeText(body.pregTxt),
        numeric(body.pregP), escapeText(body.pregVal),
        numeric(body.nippleP), tagsHtml(body.nippleTxt, body.nippleP),
        numeric(body.clitP), tagsHtml(body.clitTxt, body.clitP),
        numeric(body.ureP), tagsHtml(body.ureTxt, body.ureP),
        numeric(body.vagP), tagsHtml(body.vagTxt, body.vagP),
        numeric(body.analP), tagsHtml(body.analTxt, body.analP),
        abnormalHtml(body.abnormal),
        numeric(body.headP), tagsHtml(body.headTxt, body.headP),
        numeric(body.torsoP), tagsHtml(body.torsoTxt, body.torsoP),
        numeric(body.lHandP), tagsHtml(body.lHandTxt, body.lHandP),
        numeric(body.rHandP), tagsHtml(body.rHandTxt, body.rHandP),
        numeric(body.lLegP), tagsHtml(body.lLegTxt, body.lLegP),
        numeric(body.rLegP), tagsHtml(body.rLegTxt, body.rLegP),
    ];

    const relationsValues = [
        relationBubbleChartHtml(relations, main.name),
        reputationProfilesHtml(relations),
        sexTrendChartHtml(relations, options.sexTrends, main.name),
        fetishHtml(relations.fetishTags),
    ];

    const panels = [
        fillTemplate(mainPanelTemplate, mainValues),
        fillTemplate(clothesPanelTemplate, clothesValues),
        fillTemplate(bodyPanelTemplate, bodyValues),
        fillTemplate(relationsPanelTemplate, relationsValues),
    ].join('\n');

    return containerTemplate
        .replace('<!--TT_STATUS_PANELS-->', panels)
        .replaceAll('__TT_SHELL_ID__', shellId);
}

export { sanitizeHtml };

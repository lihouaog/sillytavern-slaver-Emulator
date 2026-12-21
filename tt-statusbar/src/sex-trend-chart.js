import { escapeHtml } from './text.js';

const CHART_SELECTOR = '[data-ttsb-sex-trend]';
const ACT_ORDER = ['oral', 'nipple', 'ure', 'vag', 'anal'];
const RANGES = [
    { key: '24h', label: '近24h', ms: 24 * 60 * 60 * 1000 },
    { key: '7d', label: '近1周', ms: 7 * 24 * 60 * 60 * 1000 },
    { key: '30d', label: '近1月', ms: 30 * 24 * 60 * 60 * 1000 },
];

let chartCounter = 0;

function formatTime(timestamp, rangeKey) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '';
    if (rangeKey === '24h') {
        return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    }
    return `${date.getMonth() + 1}/${date.getDate()}`;
}

function buildSvg(act, rangeKey, now) {
    const range = RANGES.find(item => item.key === rangeKey) || RANGES[0];
    const start = now - range.ms;
    const total = Number(act.count) || 0;
    const points = (Array.isArray(act.points) ? act.points : [])
        .map(point => ({ t: Number(point.t), count: Number(point.count) || 0 }))
        .filter(point => Number.isFinite(point.t))
        .sort((a, b) => a.t - b.t);
    const beforeRange = points.filter(point => point.t < start);
    const startCount = beforeRange.length ? beforeRange[beforeRange.length - 1].count : 0;
    const inRangeRaw = points.filter(point => point.t >= start && point.t <= now);
    const inRange = [{ t: start, count: startCount }, ...inRangeRaw];
    const rangeCount = Math.max(0, (inRangeRaw.length ? inRangeRaw[inRangeRaw.length - 1].count : startCount) - startCount);
    const hasRangeData = inRangeRaw.length > 0;
    const maxCount = Math.max(1, total, ...inRange.map(point => point.count));
    const width = 600;
    const height = 240;
    const padLeft = 42;
    const padRight = 16;
    const padTop = 18;
    const padBottom = 34;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;
    const x = timestamp => padLeft + ((timestamp - start) / Math.max(1, now - start)) * plotWidth;
    const y = count => padTop + (1 - count / maxCount) * plotHeight;
    const path = inRange.map((point, index) => (
        `${index === 0 ? 'M' : 'L'} ${x(point.t).toFixed(1)} ${y(point.count).toFixed(1)}`
    )).join(' ');
    const areaPath = inRange.length
        ? `${path} L ${x(inRange[inRange.length - 1].t).toFixed(1)} ${y(0).toFixed(1)} L ${x(inRange[0].t).toFixed(1)} ${y(0).toFixed(1)} Z`
        : '';
    const gradientId = `ttsb-sex-fill-${++chartCounter}`;

    const gridLines = Array.from({ length: 5 }, (_, index) => {
        const ratio = index / 4;
        const lineY = padTop + plotHeight * ratio;
        const value = Math.round(maxCount * (1 - ratio));
        return `<line class="ttsb-sex-trend-grid-line" x1="${padLeft}" y1="${lineY.toFixed(1)}" x2="${width - padRight}" y2="${lineY.toFixed(1)}"></line>`
            + `<text class="ttsb-sex-trend-axis-label" x="${padLeft - 7}" y="${(lineY + 3).toFixed(1)}" text-anchor="end">${value}</text>`;
    }).join('');

    const xLabels = [
        { t: start, anchor: 'start' },
        { t: start + (now - start) / 2, anchor: 'middle' },
        { t: now, anchor: 'end' },
    ].map(item => (
        `<text class="ttsb-sex-trend-axis-label" x="${x(item.t).toFixed(1)}" y="${height - 10}" text-anchor="${item.anchor}">${formatTime(item.t, rangeKey)}</text>`
    )).join('');

    const dots = hasRangeData && inRange.length <= 40
        ? inRange.map(point => (
            `<circle class="ttsb-sex-trend-dot" cx="${x(point.t).toFixed(1)}" cy="${y(point.count).toFixed(1)}" r="3"></circle>`
        )).join('')
        : '';

    const emptyLabel = hasRangeData
        ? ''
        : '<text class="ttsb-sex-trend-empty-label" x="300" y="125" text-anchor="middle">该区间暂无记录</text>';

    return {
        rangeCount,
        svg: `<svg class="ttsb-sex-trend-svg" viewBox="0 0 600 240" role="img" aria-label="${escapeHtml(act.label || '性经验')}趋势图">
            <defs>
                <linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#f687b3" stop-opacity="0.35"></stop>
                    <stop offset="100%" stop-color="#f687b3" stop-opacity="0"></stop>
                </linearGradient>
            </defs>
            <g class="ttsb-sex-trend-grid">${gridLines}</g>
            ${areaPath ? `<path class="ttsb-sex-trend-area" d="${areaPath}" fill="url(#${gradientId})"></path>` : ''}
            ${path ? `<path class="ttsb-sex-trend-line" d="${path}" fill="none"></path>` : ''}
            ${dots}
            <g class="ttsb-sex-trend-xlabels">${xLabels}</g>
            ${emptyLabel}
        </svg>`,
    };
}

function setupSexTrendChart(container) {
    if (container.dataset.ttsbSexChartReady === 'true') return;
    container.dataset.ttsbSexChartReady = 'true';

    let data = {};
    try {
        data = JSON.parse(container.dataset.trends || '{}');
    } catch {
        data = {};
    }

    const acts = data.acts && typeof data.acts === 'object' ? data.acts : {};
    const available = ACT_ORDER.filter(key => acts[key]);
    if (!available.length) {
        container.innerHTML = '<div class="ttsb-sex-trend-empty">暂无性经验趋势数据。</div>';
        return;
    }

    let currentAct = available[0];
    let currentRange = RANGES[0].key;

    container.innerHTML = `
        <div class="ttsb-sex-trend-layout">
            <div class="ttsb-sex-trend-tabs" role="tablist">
                ${available.map(key => `<button type="button" class="ttsb-sex-trend-tab" data-ttsb-sex-act="${key}">${escapeHtml(acts[key].label || key)}</button>`).join('')}
            </div>
            <div class="ttsb-sex-trend-main">
                <div class="ttsb-sex-trend-ranges" role="tablist">
                    ${RANGES.map(range => `<button type="button" class="ttsb-sex-trend-range" data-ttsb-sex-range="${range.key}">${range.label}</button>`).join('')}
                </div>
                <div class="ttsb-sex-trend-corners">
                    <div class="ttsb-sex-trend-corner">
                        <span>总次数</span>
                        <strong data-ttsb-sex-total>0</strong>
                    </div>
                    <div class="ttsb-sex-trend-corner ttsb-sex-trend-corner-right">
                        <span data-ttsb-sex-range-label>近24h</span>
                        <strong data-ttsb-sex-range-count>0</strong>
                    </div>
                </div>
                <div class="ttsb-sex-trend-chart" data-ttsb-sex-chart></div>
                <div class="ttsb-sex-trend-eval" data-ttsb-sex-eval></div>
            </div>
        </div>
    `;

    const totalEl = container.querySelector('[data-ttsb-sex-total]');
    const rangeCountEl = container.querySelector('[data-ttsb-sex-range-count]');
    const rangeLabelEl = container.querySelector('[data-ttsb-sex-range-label]');
    const chartEl = container.querySelector('[data-ttsb-sex-chart]');
    const evalEl = container.querySelector('[data-ttsb-sex-eval]');

    function render() {
        const act = acts[currentAct];
        if (!act) return;
        const now = Number(data.now) || Date.now();
        const range = RANGES.find(item => item.key === currentRange) || RANGES[0];
        const { rangeCount, svg } = buildSvg(act, currentRange, now);
        if (totalEl) totalEl.textContent = String(Number(act.count) || 0);
        if (rangeCountEl) rangeCountEl.textContent = String(rangeCount);
        if (rangeLabelEl) rangeLabelEl.textContent = range.label;
        if (chartEl) chartEl.innerHTML = svg;
        if (evalEl) evalEl.textContent = String(act.eval || '—');
        for (const button of container.querySelectorAll('[data-ttsb-sex-act]')) {
            button.classList.toggle('active', button.dataset.ttsbSexAct === currentAct);
        }
        for (const button of container.querySelectorAll('[data-ttsb-sex-range]')) {
            button.classList.toggle('active', button.dataset.ttsbSexRange === currentRange);
        }
    }

    container.addEventListener('click', event => {
        const actButton = event.target.closest?.('[data-ttsb-sex-act]');
        if (actButton) {
            currentAct = actButton.dataset.ttsbSexAct;
            render();
            return;
        }
        const rangeButton = event.target.closest?.('[data-ttsb-sex-range]');
        if (rangeButton) {
            currentRange = rangeButton.dataset.ttsbSexRange;
            render();
        }
    });

    render();
}

export function initSexTrendCharts(root = document) {
    if (!root?.querySelectorAll) return;
    for (const container of root.querySelectorAll(CHART_SELECTOR)) {
        setupSexTrendChart(container);
    }
}

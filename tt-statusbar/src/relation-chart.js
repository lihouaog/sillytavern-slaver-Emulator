const CHART_SELECTOR = '[data-ttsb-relation-chart]';
const LONG_PRESS_MS = 220;

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function loveColor(love) {
    const value = clamp(Number(love) || 0, 0, 100);
    const hue = 210 - value * 1.8;
    return {
        background: `hsl(${hue} 68% 48%)`,
        border: `hsl(${hue} 78% 68%)`,
        glow: `hsla(${hue}, 85%, 60%, 0.55)`,
    };
}

function setText(element, text) {
    if (element) element.textContent = text ?? '';
}

function showDetail(container, node) {
    const detail = container.querySelector('[data-ttsb-relation-detail]');
    if (!detail) return;
    detail.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'ttsb-relation-detail-head';
    const name = document.createElement('span');
    name.className = 'ttsb-relation-detail-name';
    name.textContent = node.name || '未命名角色';
    const relation = document.createElement('span');
    relation.className = 'ttsb-relation-detail-relation';
    relation.textContent = node.relation || '—';
    const love = document.createElement('span');
    love.className = 'ttsb-relation-detail-love';
    love.textContent = `好感 ${Math.round(clamp(node.love, 0, 100))}`;
    head.append(name, relation, love);

    const row = (label, value) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'ttsb-relation-detail-row';
        const labelEl = document.createElement('span');
        labelEl.className = 'ttsb-relation-detail-label';
        labelEl.textContent = label;
        const textEl = document.createElement('p');
        textEl.className = 'ttsb-relation-detail-text';
        textEl.textContent = value || '—';
        wrapper.append(labelEl, textEl);
        return wrapper;
    };

    detail.append(
        head,
        row('关系简述', node.summary),
        row('角色评价', node.selfEval),
        row('对方评价', node.otherEval),
    );
}

function buildEdges(nodes, mainName) {
    const byName = new Map(nodes.map(node => [node.name, node]));
    const edges = [];
    const seen = new Set();
    const addEdge = (a, b) => {
        if (!a || !b || a === b) return;
        const key = a.name < b.name ? `${a.name}\u0000${b.name}` : `${b.name}\u0000${a.name}`;
        if (seen.has(key)) return;
        seen.add(key);
        edges.push({ a, b });
    };

    const hub = nodes.find(node => node.name === mainName)
        || nodes.find(node => node.relation === '本人')
        || nodes[0];
    if (hub) {
        for (const node of nodes) {
            if (node !== hub) addEdge(hub, node);
        }
    }
    for (const node of nodes) {
        for (const linkName of node.links || []) {
            const target = byName.get(linkName);
            if (target) addEdge(node, target);
        }
    }
    return edges;
}

function setupChart(container) {
    if (container.dataset.ttsbChartReady === 'true') return;
    container.dataset.ttsbChartReady = 'true';

    let data = { mainName: '', nodes: [] };
    try {
        data = JSON.parse(container.dataset.relations || '{}');
    } catch {
        data = { mainName: '', nodes: [] };
    }

    const canvas = container.querySelector('[data-ttsb-relation-canvas]');
    const nodesLayer = container.querySelector('.ttsb-relation-bubble-nodes');
    const svg = container.querySelector('.ttsb-relation-bubble-lines');
    const tooltip = container.querySelector('[data-ttsb-relation-tooltip]');
    const detail = container.querySelector('[data-ttsb-relation-detail]');
    if (!canvas || !nodesLayer || !svg) return;

    const rawNodes = Array.isArray(data.nodes) ? data.nodes : [];
    if (!rawNodes.length) {
        nodesLayer.innerHTML = '<div class="ttsb-relation-bubble-empty">暂无人物关系</div>';
        if (detail) detail.innerHTML = '<div class="ttsb-relation-detail-empty">当前还没有可显示的关系数据。</div>';
        return;
    }

    canvas.style.height = `${clamp(220 + rawNodes.length * 26, 320, 720)}px`;
    const nodes = rawNodes.map((raw, index) => {
        const love = clamp(Number(raw.love) || 0, 0, 100);
        const base = rawNodes.length > 16 ? 22 : rawNodes.length > 9 ? 26 : 30;
        const radius = base + love * 0.06;
        const color = loveColor(love);
        const el = document.createElement('div');
        el.className = 'ttsb-relation-bubble';
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `${raw.name || '角色'}，关系 ${raw.relation || '—'}，好感 ${Math.round(love)}`);
        el.dataset.nodeIndex = String(index);
        el.style.width = `${radius * 2}px`;
        el.style.height = `${radius * 2}px`;
        el.style.background = color.background;
        el.style.borderColor = color.border;
        el.style.setProperty('--ttsb-bubble-glow', color.glow);
        const label = document.createElement('span');
        label.className = 'ttsb-relation-bubble-label';
        label.textContent = raw.name || '角色';
        el.appendChild(label);
        nodesLayer.appendChild(el);
        return {
            ...raw,
            name: String(raw.name || ''),
            relation: String(raw.relation || ''),
            love,
            summary: String(raw.summary || ''),
            selfEval: String(raw.selfEval || ''),
            otherEval: String(raw.otherEval || ''),
            links: Array.isArray(raw.links) ? raw.links.map(String) : [],
            radius,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            fixed: false,
            el,
        };
    });

    const edges = buildEdges(nodes, String(data.mainName || ''));
    const lineElements = edges.map(edge => {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('class', 'ttsb-relation-line');
        svg.appendChild(line);
        return { edge, line };
    });

    let width = 0;
    let height = 0;
    let running = false;
    let frames = 0;
    let rafId = 0;
    let press = null;
    let selected = null;

    const centerX = () => width / 2;
    const centerY = () => height / 2;

    function resize() {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        if (!width || !height) return false;
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.setAttribute('width', String(width));
        svg.setAttribute('height', String(height));
        const cx = centerX();
        const cy = centerY();
        const spread = Math.min(width, height) * 0.32;
        nodes.forEach((node, index) => {
            if (!node.x && !node.y) {
                const angle = (Math.PI * 2 * index) / Math.max(1, nodes.length);
                node.x = cx + Math.cos(angle) * spread;
                node.y = cy + Math.sin(angle) * spread;
            } else {
                node.x = clamp(node.x, node.radius + 8, width - node.radius - 8);
                node.y = clamp(node.y, node.radius + 8, height - node.radius - 8);
            }
        });
        updateDom();
        return true;
    }

    function updateDom() {
        for (const node of nodes) {
            node.el.style.transform = `translate(${node.x - node.radius}px, ${node.y - node.radius}px)`;
        }
        for (const { edge, line } of lineElements) {
            line.setAttribute('x1', String(edge.a.x));
            line.setAttribute('y1', String(edge.a.y));
            line.setAttribute('x2', String(edge.b.x));
            line.setAttribute('y2', String(edge.b.y));
        }
    }

    function step() {
        if (!running) return;
        if (!width || !height) {
            running = false;
            return;
        }
        frames += 1;
        const cx = centerX();
        const cy = centerY();
        const count = nodes.length;
        const repulsionDistance = Math.max(120, Math.min(220, Math.sqrt(width * height / Math.max(1, count)) * 0.85));

        for (let i = 0; i < count; i++) {
            const node = nodes[i];
            if (node.fixed) continue;
            node.vx += (cx - node.x) * 0.0018;
            node.vy += (cy - node.y) * 0.0018;
            for (let j = i + 1; j < count; j++) {
                const other = nodes[j];
                let dx = other.x - node.x;
                let dy = other.y - node.y;
                let distance = Math.hypot(dx, dy) || 1;
                if (distance < repulsionDistance) {
                    const force = (repulsionDistance - distance) * 0.0009;
                    dx /= distance;
                    dy /= distance;
                    node.vx -= dx * force;
                    node.vy -= dy * force;
                    if (!other.fixed) {
                        other.vx += dx * force;
                        other.vy += dy * force;
                    }
                }
                const minDistance = node.radius + other.radius + 6;
                if (distance < minDistance) {
                    const push = (minDistance - distance) * 0.12;
                    dx /= distance;
                    dy /= distance;
                    node.x -= dx * push;
                    node.y -= dy * push;
                    if (!other.fixed) {
                        other.x += dx * push;
                        other.y += dy * push;
                    }
                }
            }
        }

        for (const { edge } of lineElements) {
            const { a, b } = edge;
            if (a.fixed && b.fixed) continue;
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            const distance = Math.hypot(dx, dy) || 1;
            const target = Math.min(repulsionDistance, 150);
            const force = (distance - target) * 0.0014;
            dx /= distance;
            dy /= distance;
            if (!a.fixed) {
                a.vx += dx * force;
                a.vy += dy * force;
            }
            if (!b.fixed) {
                b.vx -= dx * force;
                b.vy -= dy * force;
            }
        }

        let energy = 0;
        for (const node of nodes) {
            if (node.fixed) {
                node.vx = 0;
                node.vy = 0;
                continue;
            }
            node.vx *= 0.86;
            node.vy *= 0.86;
            node.x = clamp(node.x + node.vx, node.radius + 8, width - node.radius - 8);
            node.y = clamp(node.y + node.vy, node.radius + 8, height - node.radius - 8);
            energy += Math.abs(node.vx) + Math.abs(node.vy);
        }
        updateDom();

        if (energy < 0.06 && frames > 30 && !press?.dragging) {
            running = false;
            return;
        }
        rafId = requestAnimationFrame(step);
    }

    function startSimulation() {
        if (running) return;
        running = true;
        frames = 0;
        rafId = requestAnimationFrame(step);
    }

    function stopSimulation() {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
    }

    function showTooltip(node, event) {
        if (!tooltip) return;
        tooltip.textContent = `${node.name} · ${node.relation || '—'} · 好感 ${Math.round(node.love)}`;
        tooltip.classList.add('visible');
        const rect = canvas.getBoundingClientRect();
        tooltip.style.left = `${clamp(node.x, 70, width - 70)}px`;
        tooltip.style.top = `${clamp(node.y - node.radius - 8, 28, height)}px`;
    }

    function hideTooltip() {
        tooltip?.classList.remove('visible');
    }

    function selectNode(node) {
        if (selected) selected.el.classList.remove('ttsb-selected');
        selected = node;
        node.el.classList.add('ttsb-selected');
        showDetail(container, node);
    }

    function bindNode(node) {
        node.el.addEventListener('pointerenter', event => {
            if (!press?.dragging) showTooltip(node, event);
        });
        node.el.addEventListener('pointerleave', () => {
            if (!press?.dragging) hideTooltip();
        });
        node.el.addEventListener('pointerdown', event => {
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            if (!event.isPrimary) return;
            press = {
                node,
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                dragging: false,
                moved: false,
                timer: setTimeout(() => {
                    if (!press || press.node !== node) return;
                    press.dragging = true;
                    node.fixed = true;
                    node.el.classList.add('ttsb-dragging');
                    hideTooltip();
                    startSimulation();
                }, LONG_PRESS_MS),
            };
            try { node.el.setPointerCapture?.(event.pointerId); } catch { /* ignore */ }
            event.preventDefault();
        });
        node.el.addEventListener('pointermove', event => {
            if (!press || press.pointerId !== event.pointerId || press.node !== node) return;
            const dx = event.clientX - press.startX;
            const dy = event.clientY - press.startY;
            if (!press.dragging) {
                if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
                    press.moved = true;
                    clearTimeout(press.timer);
                }
                return;
            }
            event.preventDefault();
            node.x = clamp(node.x + dx, node.radius + 8, width - node.radius - 8);
            node.y = clamp(node.y + dy, node.radius + 8, height - node.radius - 8);
            press.startX = event.clientX;
            press.startY = event.clientY;
            node.vx = 0;
            node.vy = 0;
            updateDom();
        });
        const finish = event => {
            if (!press || press.pointerId !== event.pointerId || press.node !== node) return;
            clearTimeout(press.timer);
            const wasDragging = press.dragging;
            const wasMoved = press.moved;
            press = null;
            node.el.classList.remove('ttsb-dragging');
            node.fixed = false;
            try { node.el.releasePointerCapture?.(event.pointerId); } catch { /* ignore */ }
            if (wasDragging) {
                startSimulation();
            } else if (!wasMoved) {
                selectNode(node);
            }
        };
        node.el.addEventListener('pointerup', finish);
        node.el.addEventListener('pointercancel', event => {
            if (!press || press.pointerId !== event.pointerId) return;
            clearTimeout(press.timer);
            press.node?.el.classList.remove('ttsb-dragging');
            if (press.node) press.node.fixed = false;
            press = null;
            startSimulation();
        });
        node.el.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                selectNode(node);
            }
        });
    }

    nodes.forEach(bindNode);

    const observer = typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            if (!container.isConnected) {
                stopSimulation();
                observer.disconnect();
                return;
            }
            if (resize()) startSimulation();
        })
        : null;
    observer?.observe(canvas);
    window.addEventListener('resize', () => {
        if (resize()) startSimulation();
    });

    if (resize()) startSimulation();
}

export function initRelationBubbleCharts(root = document) {
    if (!root?.querySelectorAll) return;
    for (const container of root.querySelectorAll(CHART_SELECTOR)) {
        setupChart(container);
    }
}

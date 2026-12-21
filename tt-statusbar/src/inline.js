import { createPanelShell, renderPanelShell } from './panel.js';

const HOST_CLASS = 'ttsb-inline-host';

function findMessageElement(messageId) {
    return document.querySelector(`#chat .mes[mesid="${messageId}"]`);
}

function ensureInlineHost(messageId) {
    const mes = findMessageElement(messageId);
    if (!mes) return null;
    const block = mes.querySelector('.mes_block') || mes;
    const text = block.querySelector('.mes_text');
    if (!text) return null;

    let host = Array.from(block.children).find(child => (
        child.classList.contains(HOST_CLASS)
        && child.dataset.ttsbMessageId === String(messageId)
    ));
    if (!host) {
        host = document.createElement('div');
        host.className = HOST_CLASS;
        host.dataset.ttsbMessageId = String(messageId);
    }
    if (host.previousElementSibling !== text) {
        text.insertAdjacentElement('afterend', host);
    }
    return host;
}

export function renderInlinePanels(items) {
    const wanted = new Map((items || []).map(item => [String(item.messageId), item]));

    for (const host of document.querySelectorAll(`#chat .${HOST_CLASS}`)) {
        if (!wanted.has(host.dataset.ttsbMessageId)) host.remove();
    }

    for (const [messageId, item] of wanted) {
        const host = ensureInlineHost(item.messageId);
        if (!host) continue;
        let shell = Array.from(host.children).find(child => child.classList.contains('ttsb-panel-shell'));
        if (!shell) {
            shell = createPanelShell({ variant: 'inline', messageId: item.messageId });
            host.appendChild(shell);
        }
        renderPanelShell(shell, item.state);
    }
}

export function removeInlinePanels() {
    for (const host of document.querySelectorAll(`#chat .${HOST_CLASS}`)) {
        host.remove();
    }
}

export function getInlineHostCount() {
    return document.querySelectorAll(`#chat .${HOST_CLASS}`).length;
}

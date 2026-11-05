/*
* @author: potemk.in
* @brief: SVG icon factories — settings, chevron, close, info.
* @desc: Pure factories. Shared styles + keyframes injected once.
*/

const STYLE_ID = 'kmod-icons-styles';
const NS = 'http://www.w3.org/2000/svg';

const CSS = `
.kmod-icon{transition:transform .2s ease,stroke .2s ease;transform-origin:center;display:block}
.kmod-icon-settings:hover{transform:rotate(60deg) scale(1.08);stroke:#ffd700}
.kmod-icon-chevron:hover{transform:translateX(3px);stroke:#ffd700}
.kmod-icon-close:hover{transform:rotate(90deg);stroke:#ff6b6b}
.kmod-icon-info:hover{transform:scale(1.1);stroke:#4ade80}
`;

function ensureStyles(): void {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
}

function root(size: number, color: string, cls: string): SVGSVGElement {
    ensureStyles();
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', String(size));
    s.setAttribute('height', String(size));
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', color);
    s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.classList.add('kmod-icon');
    if (cls) s.classList.add(cls);
    return s;
}

function path(d: string): SVGPathElement {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    return p;
}

function line(x1: string, y1: string, x2: string, y2: string): SVGLineElement {
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1);
    l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    return l;
}

function circle(cx: string, cy: string, r: string): SVGCircleElement {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', r);
    return c;
}

function polyline(points: string): SVGPolylineElement {
    const p = document.createElementNS(NS, 'polyline');
    p.setAttribute('points', points);
    return p;
}

export function createSettingsIcon(size = 24, color = 'currentColor', cls = ''): SVGSVGElement {
    const s = root(size, color, cls);
    s.classList.add('kmod-icon-settings');
    s.appendChild(path('M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z'));
    s.appendChild(circle('12', '12', '4'));
    return s;
}

export function createChevronIcon(size = 24, color = 'currentColor', cls = ''): SVGSVGElement {
    const s = root(size, color, cls);
    s.classList.add('kmod-icon-chevron');
    s.appendChild(polyline('9 18 15 12 9 6'));
    return s;
}

export function createCloseIcon(size = 24, color = 'currentColor', cls = ''): SVGSVGElement {
    const s = root(size, color, cls);
    s.classList.add('kmod-icon-close');
    s.appendChild(line('18', '6', '6', '18'));
    s.appendChild(line('6', '6', '18', '18'));
    return s;
}

export function createInfoIcon(size = 24, color = 'currentColor', cls = ''): SVGSVGElement {
    const s = root(size, color, cls);
    s.classList.add('kmod-icon-info');
    s.appendChild(circle('12', '12', '10'));
    s.appendChild(line('12', '16', '12', '12'));
    s.appendChild(line('12', '8', '12.01', '8'));
    return s;
}

export const icons = {
    settings: createSettingsIcon,
    chevron: createChevronIcon,
    close: createCloseIcon,
    info: createInfoIcon,
};

export default icons;
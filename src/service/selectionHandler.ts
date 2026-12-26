import { calculateMenuPosition } from '../utils/dom';

export function isSelectionValid(selection: Selection | null): boolean {
    if (!selection || selection.isCollapsed || !selection.rangeCount) return false;
    return selection.getRangeAt(0).toString().trim().length > 0;
}

function lastUsableRect(rects: DOMRectList | ArrayLike<DOMRect>): DOMRect | null {
    let fallback: DOMRect | null = null;
    for (let i = rects.length - 1; i >= 0; i--) {
        const rect = rects[i];
        if (!rect || rect.height <= 0) continue;
        if (rect.width > 0) return rect;
        if (!fallback) fallback = rect;
    }
    return fallback;
}

/** Place the menu at the selection's end point. Returns false when there is nowhere to put it. */
export function updateMenuPosition(
    range: Range,
    element: HTMLElement,
    rootElement: HTMLElement | null,
): boolean {
    if (!rootElement) return false;

    const endRange = document.createRange();
    endRange.setStart(range.endContainer, range.endOffset);
    endRange.collapse(true);

    let finalRect: DOMRect | null = lastUsableRect(endRange.getClientRects());

    // If the collapsed endpoint range didn't produce a visible rect (common at
    // inline/block boundaries or triple-clicks), fall back to the last usable
    // line box of the selection's getClientRects() so the menu still sits at
    // the selection endpoint rather than disappearing.
    if (!finalRect) {
        finalRect = lastUsableRect(range.getClientRects());
    }

    if (!finalRect) {
        const box = range.getBoundingClientRect();
        if (box && box.height > 0) finalRect = box;
    }

    if (!finalRect || finalRect.height <= 0) return false;
    calculateMenuPosition(element, finalRect, rootElement);
    return true;
}

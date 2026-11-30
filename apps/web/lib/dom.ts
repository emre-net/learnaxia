/**
 * Returns true when a global keyboard shortcut should be skipped because the user
 * holds a modifier key or is focused inside an editable form field / editor.
 */
export function shouldIgnoreKeyboardShortcut(e: KeyboardEvent): boolean {
    if (e.metaKey || e.ctrlKey || e.altKey) return true;
    const target = e.target;
    if (!(target instanceof HTMLElement)) return false;
    return (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable ||
        Boolean(target.closest('[contenteditable="true"]'))
    );
}

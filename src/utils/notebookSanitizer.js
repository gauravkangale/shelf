import createDOMPurify from 'dompurify';

// Rich-text notes retain formatting, tables and images, but never active markup.
export function makeNotebookSanitizer(window) {
    const purifier = createDOMPurify(window);
    purifier.addHook('uponSanitizeAttribute', (_, data) => {
        if (data.attrName === 'style' && /(?:url\s*\(|expression\s*\(|@import|behavior\s*:|-moz-binding|\\)/i.test(data.attrValue)) data.keepAttr = false;
        if (data.attrName === 'href' && !/^(?:https?:\/\/|mailto:|#|\/[^/])/i.test(data.attrValue.trim())) data.keepAttr = false;
    });
    return html => typeof html !== 'string' ? '' : purifier.sanitize(html, {
        FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'base', 'meta', 'link', 'style', 'foreignobject', 'animate', 'set'],
        FORBID_ATTR: ['srcdoc', 'formaction', 'action', 'form', 'autofocus', 'srcset'],
        ADD_ATTR: ['contenteditable', 'target'],
        ALLOW_UNKNOWN_PROTOCOLS: false
    });
}
let sanitizer;
export function sanitizeNotebookHtml(html) {
    sanitizer ||= makeNotebookSanitizer(window);
    return sanitizer(html);
}

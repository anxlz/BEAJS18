// Text Smileys
(function () {
    const gradient = (a, b, c) =>
        `<defs><radialGradient id="g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient></defs>`;

    const face = (inner, colors = ["#fff9a8", "#ffd93a", "#e59a0a"]) =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${gradient(...colors)}` +
        `<circle cx="12" cy="12" r="10.5" fill="url(#g)" stroke="#c98a10" stroke-width="1"/>${inner}</svg>`;

    const eyes = '<ellipse cx="8.4" cy="9.4" rx="1.3" ry="1.9" fill="#4a3000"/><ellipse cx="15.6" cy="9.4" rx="1.3" ry="1.9" fill="#4a3000"/>';
    const line = (d, w = 1.8) => `<path d="${d}" fill="none" stroke="#5a3a00" stroke-width="${w}" stroke-linecap="round"/>`;

    const LIST = [
        { codes: [":)", ":-)"], svg: face(eyes + line("M6.5 14 Q12 19.5 17.5 14")) },
        {
            codes: [":D", ":-D"],
            svg: face(eyes + '<path d="M6 13.3 Q12 23 18 13.3 Z" fill="#7a1d00" stroke="#5a3a00" stroke-width="1"/><path d="M7.6 14.2 Q12 16 16.4 14.2" fill="none" stroke="#fff" stroke-width="1.6"/>')
        },
        { codes: [":(", ":-("], svg: face(eyes + line("M7 17.5 Q12 12.5 17 17.5")) },
        {
            codes: [";)", ";-)"],
            svg: face(line("M6.8 9.8 Q8.5 7.8 10.2 9.8", 1.6) + '<ellipse cx="15.6" cy="9.4" rx="1.3" ry="1.9" fill="#4a3000"/>' + line("M6.5 14 Q12 19.5 17.5 14"))
        },
        {
            codes: [":P", ":-P"],
            svg: face(eyes + line("M6.5 14 Q12 18 17.5 14") + '<path d="M10 15.6 L10 19.6 Q12 21.4 14 19.6 L14 15.6 Z" fill="#ff7a8a" stroke="#b03a4a" stroke-width=".8"/>')
        },
        { codes: [":O", ":-O"], svg: face(eyes + '<ellipse cx="12" cy="16.4" rx="2.4" ry="3" fill="#7a1d00" stroke="#5a3a00" stroke-width="1"/>') },
        { codes: [":|", ":-|"], svg: face(eyes + line("M7.5 16 L16.5 16")) },
        {
            codes: ["8)", "8-)"],
            svg: face('<path d="M3.8 8 L20.2 8 L19 12 Q16.5 13.6 14 12 L13 10.2 L11 10.2 L10 12 Q7.5 13.6 5 12 Z" fill="#1d1d1d"/>' + line("M6.5 15 Q12 20 17.5 15"))
        },
        {
            codes: [":'("],
            svg: face(eyes + line("M7 18 Q12 13 17 18") + '<path d="M7.2 11.6 Q5.8 14.2 7.2 15.4 Q8.6 14.2 7.2 11.6Z" fill="#4aa8ff" stroke="#1f6fc8" stroke-width=".6"/>')
        },
        {
            codes: [":@"],
            svg: face(line("M5.8 7 L10.4 9", 1.8) + line("M18.2 7 L13.6 9", 1.8) + '<ellipse cx="8.4" cy="11" rx="1.2" ry="1.6" fill="#4a0000"/><ellipse cx="15.6" cy="11" rx="1.2" ry="1.6" fill="#4a0000"/>' + line("M7 18 Q12 13.5 17 18"), ["#ffb59a", "#ff5a3c", "#b81c0a"])
        },
        {
            codes: [":$"],
            svg: face(eyes + '<circle cx="5.6" cy="13.4" r="2.2" fill="#ff7a8a" opacity=".75"/><circle cx="18.4" cy="13.4" r="2.2" fill="#ff7a8a" opacity=".75"/>' + line("M8 16.6 Q12 18.6 16 16.6"))
        },
        {
            codes: ["(L)"],
            svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><radialGradient id="h" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#ff9aa8"/><stop offset=".6" stop-color="#e51c3a"/><stop offset="1" stop-color="#9c0d24"/></radialGradient></defs><path d="M12 21 C4 14.5 2 10.6 2 7.6 C2 4.8 4.2 3 6.7 3 C8.9 3 10.9 4.2 12 6.2 C13.1 4.2 15.1 3 17.3 3 C19.8 3 22 4.8 22 7.6 C22 10.6 20 14.5 12 21 Z" fill="url(#h)" stroke="#8a0a20" stroke-width="1"/></svg>'
        }
    ];

    const toUri = (svg) => "data:image/svg+xml;utf8," + encodeURIComponent(svg);
    LIST.forEach((emo) => (emo.uri = toUri(emo.svg)));

    // Code To Picture
    const byCode = {};
    LIST.forEach((emo) => emo.codes.forEach((code) => (byCode[code.toUpperCase()] = emo)));

    const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const codes = Object.keys(byCode).sort((a, b) => b.length - a.length);
    const emoRegex = new RegExp("(?<![A-Za-z0-9])(" + codes.map(escapeRegex).join("|") + ")", "gi");
    const urlRegex = /(https?:\/\/[^\s<>"']+)/g;

    const escapeHtml = (text) =>
        String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

    // Plain Text Part
    const withSmileys = (text) => {
        let html = "";
        let last = 0;
        text.replace(emoRegex, (match, code, offset) => {
            html += escapeHtml(text.slice(last, offset));
            const emo = byCode[code.toUpperCase()];
            html += `<img class="emo" src="${emo.uri}" alt="${escapeHtml(code)}" title="${escapeHtml(code)}">`;
            last = offset + match.length;
            return match;
        });
        return html + escapeHtml(text.slice(last));
    };

    // Safe Message Html
    const render = (text) =>
        String(text)
            .split(urlRegex)
            .map((part, index) =>
                index % 2 === 1
                    ? `<a href="${escapeHtml(part)}" target="_blank" rel="noopener noreferrer">${escapeHtml(part)}</a>`
                    : withSmileys(part)
            )
            .join("");

    window.Emoticons = { list: LIST, render, escapeHtml };
})();

// Windows And Icons
(function () {
    const desktop = document.getElementById("desktop");
    const taskButtons = document.getElementById("taskButtons");
    const toasts = document.getElementById("toasts");

    // ---------- Icons ----------
    const person = (head, body) =>
        `<svg viewBox="0 0 16 16"><circle cx="8" cy="4.6" r="3.1" fill="${head}"/><path d="M2 15c0-4.2 2.6-6 6-6s6 1.8 6 6z" fill="${body}"/></svg>`;

    const ICONS = {
        online: person("#8fd36a", "#3f9a2b"),
        offline: person("#c9c9c9", "#8d8d8d"),
        group:
            '<svg viewBox="0 0 16 16"><circle cx="5.4" cy="5" r="2.5" fill="#8fb8f2"/><path d="M0.8 14c0-3.4 1.9-5 4.6-5s4.6 1.6 4.6 5z" fill="#2f66cf"/><circle cx="11" cy="5.4" r="2.3" fill="#8fd36a"/><path d="M7.6 14c0-3 1.5-4.6 3.4-4.6s4 1.6 4 4.6z" fill="#3f9a2b"/></svg>',
        brand:
            '<svg viewBox="0 0 48 48"><circle cx="17" cy="14" r="8" fill="#8fd36a" stroke="#2f7d1d" stroke-width="1.5"/><path d="M2 43c0-12 6-17 15-17s15 5 15 17z" fill="#3f9a2b" stroke="#2f7d1d" stroke-width="1.5"/><circle cx="32" cy="17" r="7" fill="#a9c8f7" stroke="#1d4fb5" stroke-width="1.5"/><path d="M19 44c0-10 5-14.5 13-14.5S46 34 46 44z" fill="#2f66cf" stroke="#1d4fb5" stroke-width="1.5"/></svg>',
        invite:
            '<svg viewBox="0 0 24 24"><circle cx="9" cy="7.5" r="4" fill="#8fd36a" stroke="#2f7d1d"/><path d="M1.5 21c0-6 3.4-8.6 7.5-8.6s7.5 2.6 7.5 8.6z" fill="#3f9a2b" stroke="#2f7d1d"/><circle cx="18" cy="16" r="5" fill="#ffd23a" stroke="#b58400"/><path d="M18 13v6M15 16h6" stroke="#6a4a00" stroke-width="1.8"/></svg>',
        smile:
            '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffd93a" stroke="#c98a10"/><circle cx="8.6" cy="9.5" r="1.4" fill="#4a3000"/><circle cx="15.4" cy="9.5" r="1.4" fill="#4a3000"/><path d="M6.5 14Q12 20 17.5 14" fill="none" stroke="#5a3a00" stroke-width="1.8" stroke-linecap="round"/></svg>',
        soundOn:
            '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z" fill="#7a8fb8" stroke="#2f4a8c"/><path d="M15.5 8.5q3 3.5 0 7M18 6q5 6 0 12" fill="none" stroke="#2f66cf" stroke-width="1.8" stroke-linecap="round"/></svg>',
        soundOff:
            '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z" fill="#b5b5b5" stroke="#6a6a6a"/><path d="M16 9l6 6M22 9l-6 6" stroke="#d9402a" stroke-width="2" stroke-linecap="round"/></svg>',
        clear:
            '<svg viewBox="0 0 24 24"><path d="M5 20l5-12 8 3-5 12z" fill="#f4c542" stroke="#9a7600"/><path d="M10 8l3-5 5 2-2 6" fill="#c8cdd8" stroke="#667"/></svg>',
        signout:
            '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="10" height="16" rx="1" fill="#e8eefb" stroke="#2f4a8c"/><path d="M10 12h11M17 8l4 4-4 4" fill="none" stroke="#d9402a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        newgroup:
            '<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3.6" fill="#a9c8f7" stroke="#1d4fb5"/><path d="M1.2 20c0-5.4 3-7.6 6.8-7.6s6.8 2.2 6.8 7.6z" fill="#2f66cf" stroke="#1d4fb5"/><circle cx="17.5" cy="9" r="3" fill="#8fd36a" stroke="#2f7d1d"/><path d="M13.6 20c0-4.4 1.8-6.4 4.4-6.4s4.8 2 4.8 6.4z" fill="#3f9a2b" stroke="#2f7d1d"/></svg>',
        search:
            '<svg viewBox="0 0 16 16"><circle cx="6.5" cy="6.5" r="4.5" fill="#fff" stroke="#2f4a8c" stroke-width="1.6"/><path d="M10 10l5 5" stroke="#2f4a8c" stroke-width="2" stroke-linecap="round"/></svg>',
        mail:
            '<svg viewBox="0 0 16 16"><rect x="1" y="3" width="14" height="10" rx="1" fill="#fff" stroke="#2f4a8c"/><path d="M1.5 3.8L8 9l6.5-5.2" fill="none" stroke="#2f4a8c"/></svg>'
    };

    // ---------- Windows ----------
    let zTop = 100;
    let cascade = 0;
    const wins = new Map();

    function focusWindow(win) {
        wins.forEach((other) => {
            other.el.classList.toggle("inactive", other !== win);
            other.button.classList.toggle("active", other === win && !win.el.classList.contains("hidden"));
        });
        win.el.classList.remove("hidden");
        win.el.style.zIndex = ++zTop;
        win.button.classList.remove("flash");
        if (win.onFocus) win.onFocus();
    }

    function createWindow(opts) {
        const el = document.createElement("div");
        el.className = "win" + (opts.resizable ? " resizable" : "") + (opts.className ? " " + opts.className : "");
        const w = opts.width || 320;
        const h = opts.height || 400;
        const x = opts.x ?? 60 + (cascade % 6) * 28;
        const y = opts.y ?? 24 + (cascade % 6) * 28;
        cascade++;
        el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;

        el.innerHTML = `
            <div class="titlebar">
                <span class="ico">${opts.icon || ""}</span>
                <span class="title"></span>
                <button class="tbtn min" title="Minimize"></button>
                <button class="tbtn max" title="Maximize"></button>
                <button class="tbtn close" title="Close"></button>
            </div>
            <div class="win-body"></div>`;
        el.querySelector(".title").textContent = opts.title || "";
        desktop.appendChild(el);

        const button = document.createElement("button");
        button.className = "task-btn";
        button.innerHTML = `${opts.icon || ""}<span></span>`;
        button.querySelector("span").textContent = opts.title || "";
        if (!opts.modal) taskButtons.appendChild(button);

        const win = {
            id: opts.id,
            el,
            button,
            body: el.querySelector(".win-body"),
            titleEl: el.querySelector(".title"),
            onClose: opts.onClose,
            onFocus: opts.onFocus,
            setTitle(text) {
                win.titleEl.textContent = text;
                button.querySelector("span").textContent = text;
            },
            focus: () => focusWindow(win),
            flash() {
                if (el.classList.contains("inactive") || el.classList.contains("hidden")) button.classList.add("flash");
            },
            minimize() {
                el.classList.add("hidden");
                button.classList.remove("active");
                // Focus Next Window
                const next = [...wins.values()].filter((o) => o !== win && !o.el.classList.contains("hidden")).pop();
                if (next) focusWindow(next);
            },
            isActive: () => !el.classList.contains("inactive") && !el.classList.contains("hidden"),
            close() {
                if (win.onClose && win.onClose() === false) return;
                el.remove();
                button.remove();
                wins.delete(win.id);
                const next = [...wins.values()].filter((o) => !o.el.classList.contains("hidden")).pop();
                if (next) focusWindow(next);
            }
        };
        wins.set(win.id, win);

        const maxBtn = el.querySelector(".max");
        if (!opts.resizable) maxBtn.disabled = true;
        maxBtn.addEventListener("click", () => el.classList.toggle("maxed"));
        el.querySelector(".min").addEventListener("click", () => win.minimize());
        el.querySelector(".close").addEventListener("click", () => win.close());
        el.querySelector(".titlebar").addEventListener("dblclick", (event) => {
            if (opts.resizable && !event.target.closest(".tbtn")) el.classList.toggle("maxed");
        });
        el.addEventListener("pointerdown", () => {
            if (!win.isActive()) focusWindow(win);
        });
        button.addEventListener("click", () => {
            if (win.isActive()) win.minimize();
            else focusWindow(win);
        });

        // Drag By Title
        const bar = el.querySelector(".titlebar");
        bar.addEventListener("pointerdown", (event) => {
            if (event.target.closest(".tbtn") || el.classList.contains("maxed")) return;
            const startX = event.clientX - el.offsetLeft;
            const startY = event.clientY - el.offsetTop;
            bar.setPointerCapture(event.pointerId);
            const move = (e) => {
                const maxX = desktop.clientWidth - 80;
                const maxY = desktop.clientHeight - 30;
                el.style.left = Math.min(Math.max(e.clientX - startX, 80 - el.offsetWidth), maxX) + "px";
                el.style.top = Math.min(Math.max(e.clientY - startY, 0), maxY) + "px";
            };
            const up = () => {
                bar.removeEventListener("pointermove", move);
                bar.removeEventListener("pointerup", up);
            };
            bar.addEventListener("pointermove", move);
            bar.addEventListener("pointerup", up);
        });

        focusWindow(win);
        return win;
    }

    // ---------- Menu bar ----------
    // Menu Items
    function createMenuBar(items) {
        const bar = document.createElement("div");
        bar.className = "menubar";
        let openItem = null;

        const close = () => {
            if (openItem) {
                openItem.classList.remove("open");
                openItem.querySelector(".dropdown")?.remove();
                openItem = null;
            }
        };

        items.forEach((menu) => {
            const item = document.createElement("div");
            item.className = "mi";
            item.textContent = menu.label;
            item.addEventListener("click", (event) => {
                event.stopPropagation();
                if (openItem === item) return close();
                close();
                item.classList.add("open");
                openItem = item;
                const list = document.createElement("div");
                list.className = "dropdown";
                const entries = typeof menu.entries === "function" ? menu.entries() : menu.entries;
                entries.forEach((entry) => {
                    const row = document.createElement("div");
                    row.className = "it" + (entry.sep ? " sep" : "") + (entry.checked ? " checked" : "");
                    if (!entry.sep) {
                        row.textContent = entry.label;
                        row.addEventListener("click", (e) => {
                            e.stopPropagation();
                            close();
                            entry.action();
                        });
                    }
                    list.appendChild(row);
                });
                item.appendChild(list);
            });
            item.addEventListener("mouseenter", () => {
                if (openItem && openItem !== item) item.click();
            });
            bar.appendChild(item);
        });

        document.addEventListener("click", close);
        return bar;
    }

    // ---------- Toast ----------
    function showToast({ title, text, image, onClick }) {
        const toast = document.createElement("div");
        toast.className = "toast";
        toast.innerHTML = `<div class="th">${ICONS.brand}<span></span></div>
            <div class="tb"><div class="dp"><img alt=""></div><div class="tx"><b></b><span></span></div></div>`;
        toast.querySelector(".th span").textContent = "BEAJS Messenger";
        toast.querySelector("b").textContent = title;
        toast.querySelector(".tx span").textContent = text || "";
        if (image) image(toast.querySelector("img"));
        toast.addEventListener("click", () => {
            toast.remove();
            if (onClick) onClick();
        });
        toasts.appendChild(toast);
        setTimeout(() => toast.remove(), 6000);
    }

    // ---------- Dialog ----------
    function openDialog({ title, content, buttons }) {
        const overlay = document.createElement("div");
        overlay.className = "overlay";
        desktop.appendChild(overlay);

        const win = createWindow({
            id: "dialog-" + Date.now(),
            title,
            icon: ICONS.brand,
            width: 340,
            height: opts_height(content),
            x: Math.max(20, (desktop.clientWidth - 340) / 2),
            y: 60,
            modal: true,
            className: "dialog",
            onClose: () => overlay.remove()
        });
        win.el.querySelector(".min").disabled = true;
        win.el.querySelector(".max").disabled = true;
        win.el.style.zIndex = 3100;
        win.body.className = "win-body dialog-body";
        win.body.appendChild(content);

        const actions = document.createElement("div");
        actions.className = "dialog-actions";
        buttons.forEach((def) => {
            const btn = document.createElement("button");
            btn.className = "btn" + (def.primary ? " primary" : "");
            btn.textContent = def.label;
            btn.addEventListener("click", () => def.action(win, btn));
            actions.appendChild(btn);
        });
        win.body.appendChild(actions);
        // Fit Content
        win.el.style.height = "auto";
        return win;
    }

    function opts_height(content) {
        return Number(content.dataset.height || 360);
    }

    // ---------- Clock ----------
    const clock = document.getElementById("clock");
    const tick = () => (clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    tick();
    setInterval(tick, 20000);

    window.UI = { ICONS, createWindow, createMenuBar, showToast, openDialog, desktop, wins };
})();

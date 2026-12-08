// Messenger App
(function () {
    const { ICONS, createWindow, createMenuBar, showToast, openDialog, desktop, wins } = window.UI;
    const { render: renderText, list: emoticons } = window.Emoticons;

    const DEFAULT_AVATAR = "./avatar/Avatar-No-Background.png";
    const APP_NAME = "BEAJS Messenger";
    const MAX_LENGTH = 2000;
    const PAGE_SIZE = 20;

    // ---------- Storage ----------
    const store = {
        get(key, area = localStorage) {
            try {
                return area.getItem(key);
            } catch {
                return null;
            }
        },
        set(key, value, area = localStorage) {
            try {
                area.setItem(key, value);
            } catch {
                /* Blocked Storage */
            }
        },
        del(key) {
            try {
                localStorage.removeItem(key);
                sessionStorage.removeItem(key);
            } catch {
                /* Blocked Storage */
            }
        }
    };

    // ---------- Server Address ----------
    const fromQuery = new URLSearchParams(location.search).get("api");
    if (fromQuery) store.set("beajs.api", fromQuery);
    const cleanUrl = (url) => String(url).trim().replace(/\/+$/, "");

    // ---------- State ----------
    const state = {
        api: cleanUrl(store.get("beajs.api") || window.APP_CONFIG.API_URL),
        tokens: null,
        me: null,
        friends: new Map(),
        groups: new Map(),
        users: new Map(),
        chats: new Map(),
        socket: null,
        joined: new Set(),
        sound: store.get("beajs.sound") !== "off",
        showOffline: store.get("beajs.offline") !== "hide",
        filter: "",
        collapsed: {},
        selected: null,
        ui: null,
        pollTimer: null,
        everConnected: false
    };

    // ---------- Helpers ----------
    const byName = (a, b) => a.username.localeCompare(b.username, undefined, { sensitivity: "base" });
    const timeText = (date) => new Date(date).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const dayText = (date) => new Date(date).toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
    const shortText = (text) => (text.length > 70 ? text.slice(0, 67) + "..." : text);

    const notifySound = new Audio("./sounds/notify.wav");
    const playSound = () => {
        if (!state.sound) return;
        notifySound.currentTime = 0;
        notifySound.play().catch(() => {});
    };

    // ---------- Api ----------
    class ApiError extends Error {
        constructor(message, status, issues) {
            super(message);
            this.status = status;
            this.issues = issues;
        }
    }

    const errorText = (error) => {
        const detail = error.issues && error.issues[0] && error.issues[0].message;
        return detail ? `${error.message}: ${detail}` : error.message || "Something went wrong";
    };

    const saveTokens = (tokens, remember) => {
        state.tokens = tokens;
        const keep = remember ?? store.get("beajs.auto") === "yes";
        store.del("beajs.tokens");
        store.set("beajs.tokens", JSON.stringify(tokens), keep ? localStorage : sessionStorage);
    };

    const loadTokens = () => {
        const raw = store.get("beajs.tokens", localStorage) || store.get("beajs.tokens", sessionStorage);
        try {
            const tokens = JSON.parse(raw);
            return tokens && tokens.access ? tokens : null;
        } catch {
            return null;
        }
    };

    // Single Flight
    let refreshing = null;
    function refreshTokens() {
        if (!state.tokens || !state.tokens.refresh) return Promise.resolve(false);
        if (!refreshing) {
            refreshing = (async () => {
                try {
                    const res = await fetch(state.api + "/auth/rotate-token", {
                        method: "POST",
                        headers: { Authorization: "Bearer " + state.tokens.refresh }
                    });
                    const payload = await res.json();
                    const data = payload && payload.data;
                    if (!res.ok || !data || !data.access_token) return false;
                    saveTokens({ access: data.access_token, refresh: data.refresh_token || state.tokens.refresh });
                    return true;
                } catch {
                    return false;
                } finally {
                    refreshing = null;
                }
            })();
        }
        return refreshing;
    }

    async function request(path, { method = "GET", json, form, auth = true, retry = true, raw = false } = {}) {
        const headers = {};
        let body;
        if (auth && state.tokens) headers.Authorization = "Bearer " + state.tokens.access;
        if (json !== undefined) {
            headers["Content-Type"] = "application/json";
            body = JSON.stringify(json);
        } else if (form) {
            body = form;
        }

        let res;
        try {
            res = await fetch(state.api + path, { method, headers, body });
        } catch {
            throw new ApiError(`Could not reach the server at ${state.api}`, 0);
        }

        let payload = null;
        try {
            payload = await res.json();
        } catch {
            /* Empty Body */
        }

        if (res.status === 401 && auth && retry && (await refreshTokens())) {
            return request(path, { method, json, form, auth, retry: false, raw });
        }
        if (!res.ok) {
            if (res.status === 401 && auth) expireSession();
            throw new ApiError((payload && payload.message) || `Request failed (${res.status})`, res.status, payload && payload.issues);
        }
        return raw ? payload : payload && payload.data;
    }

    // ---------- Pictures ----------
    const imageCache = new Map();

    function pictureUrl(key) {
        if (!key) return Promise.resolve(DEFAULT_AVATAR);
        if (/^https?:\/\//i.test(key)) return Promise.resolve(key);
        const hit = imageCache.get(key);
        if (hit && Date.now() - hit.at < 8 * 60 * 1000) return hit.promise;

        const path = key.split("/").map(encodeURIComponent).join("/");
        const promise = request("/uploads/pre-signed/" + path).then((data) => data.url);
        imageCache.set(key, { at: Date.now(), promise });
        promise.catch(() => imageCache.delete(key));
        return promise;
    }

    function setPicture(img, key) {
        img.src = DEFAULT_AVATAR;
        if (!key) return;
        img.onerror = () => {
            img.onerror = null;
            img.src = DEFAULT_AVATAR;
        };
        pictureUrl(key)
            .then((url) => (img.src = url))
            .catch(() => {});
    }

    function makeDp({ image, group = false, size = "", offline = false }) {
        const dp = document.createElement("div");
        dp.className = "dp" + (size ? " " + size : "") + (offline ? " offline" : "");
        if (group && !image) {
            dp.innerHTML = ICONS.group;
        } else {
            const img = document.createElement("img");
            img.alt = "";
            dp.appendChild(img);
            setPicture(img, image);
        }
        return dp;
    }

    // ---------- People ----------
    const toPerson = (item) => ({ id: item.id, username: item.username, image: item.image || null });

    async function loadFriends() {
        const old = state.friends;
        const next = new Map();
        let page = 1;
        let total = 0;
        do {
            const data = await request(`/user/friends?page=${page}&limit=50`);
            total = data.total;
            data.items.forEach((item) => {
                const before = old.get(item.id);
                next.set(item.id, { ...toPerson(item), online: before ? before.online : false, lastSeen: before ? before.lastSeen : null });
            });
            page++;
        } while (next.size < total && page <= 20);
        state.friends = next;
    }

    // Shared Load
    let friendsLoading = null;
    function reloadFriends() {
        if (!friendsLoading) {
            friendsLoading = loadFriends()
                .then(() => {
                    renderContacts();
                    return loadPresence();
                })
                .catch(() => {})
                .finally(() => (friendsLoading = null));
        }
        return friendsLoading;
    }

    async function loadGroups() {
        const list = await request("/chat/groups");
        const next = new Map();
        const fresh = [];
        list.forEach((group) => {
            if (!state.groups.has(group.id)) fresh.push(group);
            next.set(group.id, group);
        });
        state.groups = next;
        return fresh;
    }

    async function pollGroups() {
        if (!state.me) return;
        try {
            const fresh = await loadGroups();
            joinRooms();
            renderContacts();
            fresh
                .filter((group) => group.createdBy !== state.me.id)
                .forEach((group) =>
                    showToast({
                        title: "Added to a group",
                        text: group.groupName,
                        image: (img) => setPicture(img, group.groupImage),
                        onClick: () => openChat("group", group.id)
                    })
                );
            if (fresh.some((group) => group.createdBy !== state.me.id)) playSound();
        } catch {
            /* Next Poll Retries */
        }
    }

    async function personName(id) {
        if (id === state.me.id) return state.me.username;
        const friend = state.friends.get(id);
        if (friend) return friend.username;
        if (state.users.has(id)) return state.users.get(id).username;
        try {
            const user = await request("/user/" + id);
            state.users.set(id, toPerson(user));
            return user.username;
        } catch {
            return "Unknown member";
        }
    }

    const nameNow = (id) => {
        if (state.me && id === state.me.id) return state.me.username;
        const known = state.friends.get(id) || state.users.get(id);
        return known ? known.username : "Unknown";
    };

    // ---------- Presence ----------
    async function loadPresence() {
        const ids = [...state.friends.keys()];
        for (let start = 0; start < ids.length; start += 25) {
            const chunk = ids.slice(start, start + 25);
            const variables = {};
            const defs = [];
            const fields = [];
            chunk.forEach((id, index) => {
                variables["u" + index] = id;
                defs.push(`$u${index}: ID!`);
                fields.push(`p${index}: profile(userId: $u${index}) { isOnline }`);
            });
            try {
                const payload = await request("/graphql", {
                    method: "POST",
                    json: { query: `query Presence(${defs.join(", ")}) { ${fields.join(" ")} }`, variables },
                    raw: true
                });
                const data = (payload && payload.data) || {};
                chunk.forEach((id, index) => {
                    const friend = state.friends.get(id);
                    if (friend) friend.online = !!(data["p" + index] && data["p" + index].isOnline);
                });
            } catch {
                /* Keep Old State */
            }
        }
        renderContacts();
        state.chats.forEach(updateChatHeader);
    }

    function setPresence(userId, online, lastSeen) {
        const friend = state.friends.get(userId);
        if (!friend) return;
        const changed = friend.online !== online;
        friend.online = online;
        if (lastSeen) friend.lastSeen = lastSeen;
        renderContacts();
        const chat = state.chats.get("u:" + userId);
        if (chat) {
            updateChatHeader(chat);
            if (!online) setTyping(chat, false);
        }
        if (online && changed) {
            playSound();
            showToast({
                title: friend.username,
                text: "has just signed in.",
                image: (img) => setPicture(img, friend.image),
                onClick: () => openChat("user", userId)
            });
        }
    }

    // ---------- Connection State ----------
    function setConnection(kind) {
        const ui = state.ui;
        const tray = document.getElementById("trayDot");
        const label = { online: "Online", connecting: "Connecting...", offline: "Offline" }[kind];
        tray.className = kind === "online" ? "on" : kind === "offline" ? "off" : "";
        if (!ui) return;
        ui.meStatus.textContent = `(${label})`;
        ui.dot.className = "dot " + (kind === "online" ? "on" : kind === "offline" ? "off" : "");
        ui.statusText.textContent = kind === "online" ? "Connected to " + state.api : kind === "connecting" ? "Connecting to " + state.api + "..." : "Not connected. Trying again...";
    }

    // ---------- Socket ----------
    function connectSocket() {
        disconnectSocket();
        setConnection("connecting");
        const socket = io(state.api, { auth: (cb) => cb({ token: state.tokens && state.tokens.access }), reconnectionDelayMax: 5000 });
        state.socket = socket;

        socket.on("connect", () => {
            setConnection("online");
            state.joined.clear();
            joinRooms();
            const again = state.everConnected;
            state.everConnected = true;
            loadPresence();
            if (again) refreshChats();
        });

        socket.on("disconnect", () => setConnection("offline"));

        socket.on("connect_error", async (error) => {
            setConnection("offline");
            const status = error.data && error.data.status;
            if (status === 401 || /token|unauthor/i.test(error.message || "")) {
                if (await refreshTokens()) socket.connect();
                else expireSession();
            }
        });

        socket.on("new_message", (message) => acceptMessage(message));
        socket.on("success_message", (message) => acceptMessage(message));
        socket.on("user_typing", ({ userId, isTyping }) => {
            const chat = state.chats.get("u:" + userId);
            if (chat) setTyping(chat, !!isTyping);
        });
        socket.on("user_online", ({ userId }) => setPresence(userId, true));
        socket.on("user_offline", ({ userId, lastSeen }) => setPresence(userId, false, lastSeen));
        socket.on("custom_error", (error) => {
            showToast({ title: "Server message", text: (error && error.message) || "Something went wrong" });
        });
    }

    function disconnectSocket() {
        if (state.socket) {
            state.socket.removeAllListeners();
            state.socket.disconnect();
            state.socket = null;
        }
        state.joined.clear();
    }

    function joinRooms() {
        const socket = state.socket;
        if (!socket || !socket.connected) return;
        state.groups.forEach((group) => {
            if (state.joined.has(group.id)) return;
            state.joined.add(group.id);
            socket.emit("join_room", { roomId: group.id }, (response) => {
                if (!response || response.status !== 200) state.joined.delete(group.id);
            });
        });
    }

    // ---------- Messages ----------
    function normalize(raw) {
        return {
            id: raw.id,
            chatId: raw.chatId,
            senderId: raw.senderId,
            receiverId: raw.receiverId || null,
            groupId: raw.groupId || null,
            content: raw.content,
            createdAt: raw.createdAt,
            sender: raw.sender || null
        };
    }

    function getChat(kind, id) {
        const key = (kind === "group" ? "g:" : "u:") + id;
        let chat = state.chats.get(key);
        if (!chat) {
            chat = {
                key,
                kind,
                id,
                messages: [],
                seen: new Set(),
                page: 1,
                hasMore: false,
                loaded: false,
                loading: false,
                win: null,
                unread: 0,
                lastBlock: null,
                lastSender: null,
                lastDate: null,
                lastReceived: "",
                typingOn: false,
                typingSent: 0
            };
            state.chats.set(key, chat);
        }
        return chat;
    }

    const chatName = (chat) => (chat.kind === "group" ? (state.groups.get(chat.id) || {}).groupName || "Group" : nameNow(chat.id));

    function senderName(chat, message) {
        if (message.senderId === state.me.id) return state.me.username;
        if (message.sender && message.sender.username) return message.sender.username;
        return nameNow(message.senderId);
    }

    function mergeIn(chat, items) {
        let added = 0;
        items.forEach((raw) => {
            const message = normalize(raw);
            if (chat.seen.has(message.id)) return;
            chat.seen.add(message.id);
            chat.messages.push(message);
            added++;
        });
        if (added) {
            chat.messages.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        }
        return added;
    }

    // Live Message Arrives
    async function acceptMessage(raw) {
        const message = normalize(raw);
        const mine = message.senderId === state.me.id;
        const kind = message.groupId ? "group" : "user";
        const id = message.groupId || (mine ? message.receiverId : message.senderId);
        if (!id) return;

        // Unknown Friend
        if (kind === "user" && !state.friends.has(id)) await reloadFriends();
        const chat = getChat(kind, id);
        if (chat.seen.has(message.id)) return;

        chat.seen.add(message.id);
        chat.messages.push(message);
        if (!mine) setTyping(chat, false);

        if (chat.win) appendLine(chat, message, true);
        if (mine) return;

        chat.lastReceived = `Last message received at ${timeText(message.createdAt)} on ${dayText(message.createdAt)}.`;
        const viewing = chat.win && chat.win.isActive() && !document.hidden;
        if (viewing) {
            setStatusLine(chat);
            return;
        }

        // Background Window
        if (!chat.win) openChat(kind, id, { background: true });
        chat.unread++;
        chat.win.flash();
        setStatusLine(chat);
        renderContacts();
        updateTitle();
        playSound();
        const from = senderName(chat, message);
        showToast({
            title: kind === "group" ? `${from} (${chatName(chat)})` : from,
            text: shortText(message.content),
            image: (img) => {
                if (kind === "group") setPicture(img, message.sender && message.sender.image);
                else setPicture(img, (state.friends.get(id) || {}).image);
            },
            onClick: () => openChat(kind, id)
        });
    }

    function updateTitle() {
        let total = 0;
        state.chats.forEach((chat) => (total += chat.unread));
        document.title = total ? `(${total}) ${APP_NAME}` : APP_NAME;
    }

    function clearUnread(chat) {
        if (!chat.unread) return;
        chat.unread = 0;
        renderContacts();
        updateTitle();
    }

    // ---------- History ----------
    const historyPath = (chat, page) =>
        chat.kind === "group"
            ? `/chat/group?groupId=${chat.id}&limit=${PAGE_SIZE}&page=${page}`
            : `/chat?friendId=${chat.id}&limit=${PAGE_SIZE}&page=${page}`;

    async function loadHistory(chat) {
        if (chat.loading) return;
        chat.loading = true;
        try {
            const data = await request(historyPath(chat, 1));
            mergeIn(chat, data.items);
            if (!chat.loaded) {
                chat.page = 1;
                chat.hasMore = data.hasMore;
            }
            chat.loaded = true;
            const last = [...chat.messages].reverse().find((message) => message.senderId !== state.me.id);
            if (last && !chat.lastReceived) {
                chat.lastReceived = `Last message received at ${timeText(last.createdAt)} on ${dayText(last.createdAt)}.`;
            }
        } catch (error) {
            chat.loading = false;
            if (chat.win) systemLine(chat, "Could not load the conversation: " + errorText(error), true);
            return;
        }
        chat.loading = false;
        if (chat.win) {
            renderHistory(chat);
            setStatusLine(chat);
        }
    }

    async function loadEarlier(chat) {
        if (chat.loading || !chat.hasMore) return;
        chat.loading = true;
        try {
            const data = await request(historyPath(chat, chat.page + 1));
            chat.page++;
            chat.hasMore = data.hasMore;
            mergeIn(chat, data.items);
        } catch (error) {
            systemLine(chat, "Could not load earlier messages: " + errorText(error), true);
        }
        chat.loading = false;
        const box = chat.history;
        const before = box.scrollHeight - box.scrollTop;
        renderHistory(chat, false);
        box.scrollTop = box.scrollHeight - before;
    }

    // After A Break
    function refreshChats() {
        state.chats.forEach((chat) => {
            if (chat.win) loadHistory(chat);
            else chat.loaded = false;
        });
    }

    // ---------- Rendering Messages ----------
    function resetBlocks(chat) {
        chat.lastBlock = null;
        chat.lastSender = null;
        chat.lastDate = null;
    }

    function appendLine(chat, message, stick) {
        const box = chat.history;
        const nearEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;

        if (!chat.lastDate || !sameDay(chat.lastDate, message.createdAt)) {
            const day = document.createElement("div");
            day.className = "sys-line";
            day.textContent = dayText(message.createdAt);
            box.appendChild(day);
            chat.lastBlock = null;
        }
        chat.lastDate = message.createdAt;

        if (!chat.lastBlock || chat.lastSender !== message.senderId) {
            const block = document.createElement("div");
            block.className = "msg-block";
            const from = document.createElement("div");
            from.className = "msg-from";
            from.textContent = senderName(chat, message) + " says:";
            block.appendChild(from);
            box.appendChild(block);
            chat.lastBlock = block;
            chat.lastSender = message.senderId;
        }

        const line = document.createElement("div");
        line.className = "msg-line";
        line.title = `${timeText(message.createdAt)} - ${dayText(message.createdAt)}`;
        line.innerHTML = renderText(message.content);
        chat.lastBlock.appendChild(line);

        if (stick || nearEnd) box.scrollTop = box.scrollHeight;
    }

    function renderHistory(chat, toEnd = true) {
        const box = chat.history;
        box.textContent = "";
        resetBlocks(chat);
        if (chat.hasMore) {
            const more = document.createElement("a");
            more.className = "more";
            more.href = "#";
            more.textContent = "Show earlier messages";
            more.addEventListener("click", (event) => {
                event.preventDefault();
                loadEarlier(chat);
            });
            box.appendChild(more);
        }
        chat.messages.forEach((message) => appendLine(chat, message, false));
        if (toEnd) box.scrollTop = box.scrollHeight;
    }

    function systemLine(chat, text, isError) {
        if (!chat.history) return;
        const line = document.createElement("div");
        line.className = "sys-line";
        if (isError) line.style.color = "#a00000";
        line.textContent = text;
        chat.history.appendChild(line);
        resetBlocks(chat);
        chat.history.scrollTop = chat.history.scrollHeight;
    }

    function setStatusLine(chat) {
        if (!chat.statusEl) return;
        if (chat.typingName) {
            chat.statusEl.className = "chat-status typing";
            chat.statusEl.textContent = chat.typingName + " is typing a message.";
        } else {
            chat.statusEl.className = "chat-status";
            chat.statusEl.textContent = chat.lastReceived;
        }
    }

    function setTyping(chat, on) {
        clearTimeout(chat.typingTimer);
        chat.typingName = on ? nameNow(chat.id) : "";
        if (on) chat.typingTimer = setTimeout(() => setTyping(chat, false), 6000);
        setStatusLine(chat);
    }

    // ---------- Sending ----------
    function stopTyping(chat) {
        clearTimeout(chat.typingIdle);
        if (chat.typingOn && state.socket) {
            state.socket.emit("typing", { receiverId: chat.id, isTyping: false });
        }
        chat.typingOn = false;
        chat.typingSent = 0;
    }

    function noteTyping(chat) {
        if (chat.kind !== "user" || !state.socket || !state.socket.connected) return;
        if (!chat.input.value.trim()) return stopTyping(chat);
        const now = Date.now();
        if (now - chat.typingSent > 2500) {
            state.socket.emit("typing", { receiverId: chat.id, isTyping: true });
            chat.typingSent = now;
            chat.typingOn = true;
        }
        clearTimeout(chat.typingIdle);
        chat.typingIdle = setTimeout(() => stopTyping(chat), 2500);
    }

    function sendMessage(chat) {
        const text = chat.input.value.trim();
        if (!text) return;
        if (!state.socket || !state.socket.connected) {
            systemLine(chat, "Your message could not be sent because you are not connected to the server.", true);
            return;
        }

        chat.input.value = "";
        chat.sendBtn.disabled = true;
        stopTyping(chat);
        chat.input.focus();

        const event = chat.kind === "group" ? "send_group_message" : "send_message";
        const payload = chat.kind === "group" ? { groupId: chat.id, content: text } : { receiverId: chat.id, content: text };

        state.socket.timeout(10000).emit(event, payload, (error, response) => {
            if (!error && response && response.status === 201 && response.data) {
                acceptMessage(response.data);
                return;
            }
            const reason = error ? "The server did not answer." : (response && response.message) || "Unknown error.";
            systemLine(chat, `The following message could not be delivered: ${shortText(text)} (${reason})`, true);
        });
    }

    // ---------- Chat Windows ----------
    function updateChatHeader(chat) {
        if (!chat.toEl) return;
        const name = chatName(chat);
        chat.toEl.textContent = "";
        const label = document.createElement("span");
        const bold = document.createElement("b");
        bold.textContent = name;
        const status = document.createElement("span");
        status.className = "st";

        if (chat.kind === "group") {
            const group = state.groups.get(chat.id);
            label.textContent = "Group: ";
            status.textContent = ` (${group ? group.participants.length : 0} members)`;
        } else {
            const friend = state.friends.get(chat.id);
            label.textContent = "To: ";
            status.textContent = friend && friend.online ? " (Online)" : friend && friend.lastSeen ? ` (Offline - last seen ${timeText(friend.lastSeen)})` : " (Offline)";
        }
        chat.toEl.append(label, bold, status);
        chat.win.setTitle(`${name} - ${chat.kind === "group" ? "Group Conversation" : "Conversation"}`);
        if (chat.themCaption) chat.themCaption.textContent = name;
    }

    function insertAtCaret(input, text) {
        const start = input.selectionStart;
        const end = input.selectionEnd;
        input.value = input.value.slice(0, start) + text + input.value.slice(end);
        input.selectionStart = input.selectionEnd = start + text.length;
        input.dispatchEvent(new Event("input"));
        input.focus();
    }

    function openChat(kind, id, { background = false } = {}) {
        const chat = getChat(kind, id);
        if (chat.win) {
            if (!background) chat.win.focus();
            return chat;
        }

        const win = createWindow({
            id: chat.key,
            title: chatName(chat),
            icon: kind === "group" ? ICONS.group : ICONS.online,
            width: 600,
            height: 470,
            resizable: true,
            onFocus: () => {
                clearUnread(chat);
                if (chat.input) chat.input.focus();
            },
            onClose: () => {
                stopTyping(chat);
                chat.win = null;
                chat.history = chat.input = chat.statusEl = chat.toEl = null;
                resetBlocks(chat);
            }
        });
        chat.win = win;

        const bar = createMenuBar([
            {
                label: "File",
                entries: () => [{ label: "Close", action: () => win.close() }]
            },
            {
                label: "Actions",
                entries: () => [
                    ...(kind === "group" ? [{ label: "Show Members...", action: () => showMembers(chat) }] : []),
                    { label: "Clear Conversation", action: () => clearConversation(chat) },
                    { label: "Sounds", checked: state.sound, action: toggleSound }
                ]
            },
            {
                label: "Help",
                entries: () => [{ label: "About " + APP_NAME, action: showAbout }]
            }
        ]);

        const members = kind === "group" ? `<button class="tbk" data-act="members">${ICONS.newgroup}<span>Members</span></button>` : "";
        const body = document.createElement("div");
        body.style.cssText = "display:flex;flex-direction:column;flex:1;min-height:0";
        body.innerHTML = `
            <div class="chat-to"></div>
            <div class="chat-toolbar">
                ${members}
                <button class="tbk" data-act="sound">${ICONS.soundOn}<span>Sounds</span></button>
                <button class="tbk" data-act="clear">${ICONS.clear}<span>Clear</span></button>
            </div>
            <div class="chat-body">
                <div class="chat-left">
                    <div class="history"></div>
                    <div class="chat-status"></div>
                    <div class="compose">
                        <div class="compose-box">
                            <div class="compose-tools"><button type="button" class="ctool" data-act="emo" title="Emoticons">${ICONS.smile}</button></div>
                            <div class="emo-pop"></div>
                            <textarea maxlength="${MAX_LENGTH}" aria-label="Message"></textarea>
                        </div>
                        <button class="btn-send" disabled>Send</button>
                    </div>
                </div>
                <div class="chat-right"><div class="them"></div><div class="you"></div></div>
            </div>`;
        win.body.append(bar, body);

        chat.toEl = body.querySelector(".chat-to");
        chat.history = body.querySelector(".history");
        chat.statusEl = body.querySelector(".chat-status");
        chat.input = body.querySelector("textarea");
        chat.sendBtn = body.querySelector(".btn-send");
        const pop = body.querySelector(".emo-pop");

        // Side Pictures
        const themImage = kind === "group" ? (state.groups.get(id) || {}).groupImage : (state.friends.get(id) || {}).image;
        const them = body.querySelector(".them");
        const you = body.querySelector(".you");
        them.append(makeDp({ image: themImage, group: kind === "group", size: "mid" }));
        chat.themCaption = document.createElement("div");
        chat.themCaption.className = "cap";
        them.appendChild(chat.themCaption);
        you.append(makeDp({ image: state.me.image, size: "mid" }));
        const mine = document.createElement("div");
        mine.className = "cap";
        mine.textContent = state.me.username;
        you.appendChild(mine);

        // Emoticon Picker
        emoticons.forEach((emo) => {
            const button = document.createElement("button");
            button.type = "button";
            button.title = emo.codes[0];
            const img = document.createElement("img");
            img.src = emo.uri;
            img.alt = emo.codes[0];
            button.appendChild(img);
            button.addEventListener("click", () => {
                pop.classList.remove("show");
                insertAtCaret(chat.input, emo.codes[0] + " ");
            });
            pop.appendChild(button);
        });
        body.querySelector('[data-act="emo"]').addEventListener("click", (event) => {
            event.stopPropagation();
            pop.classList.toggle("show");
        });
        body.addEventListener("click", (event) => {
            if (!event.target.closest(".emo-pop") && !event.target.closest('[data-act="emo"]')) pop.classList.remove("show");
        });

        // Toolbar
        const soundButton = body.querySelector('[data-act="sound"]');
        const paintSound = () => {
            soundButton.classList.toggle("off", !state.sound);
            soundButton.querySelector("svg").outerHTML = state.sound ? ICONS.soundOn : ICONS.soundOff;
        };
        paintSound();
        soundButton.addEventListener("click", () => {
            toggleSound();
            paintSound();
        });
        body.querySelector('[data-act="clear"]').addEventListener("click", () => clearConversation(chat));
        const membersButton = body.querySelector('[data-act="members"]');
        if (membersButton) membersButton.addEventListener("click", () => showMembers(chat));

        // Typing And Sending
        chat.input.addEventListener("input", () => {
            chat.sendBtn.disabled = !chat.input.value.trim();
            noteTyping(chat);
        });
        chat.input.addEventListener("keydown", (event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
                event.preventDefault();
                sendMessage(chat);
            }
        });
        chat.sendBtn.addEventListener("click", () => sendMessage(chat));

        updateChatHeader(chat);
        setStatusLine(chat);
        renderHistory(chat);
        if (!chat.loaded) loadHistory(chat);

        if (background) win.minimize();
        return chat;
    }

    function clearConversation(chat) {
        chat.messages = [];
        chat.hasMore = false;
        if (chat.history) {
            chat.history.textContent = "";
            resetBlocks(chat);
            systemLine(chat, "Conversation cleared on this screen.");
        }
    }

    async function showMembers(chat) {
        const group = state.groups.get(chat.id);
        if (!group) return;
        const content = document.createElement("div");
        content.dataset.height = "340";
        const list = document.createElement("div");
        list.className = "pick";
        list.style.maxHeight = "230px";
        content.append(list);
        const names = await Promise.all(group.participants.map((id) => personName(id)));
        names.forEach((name, index) => {
            const row = document.createElement("label");
            const icon = document.createElement("span");
            icon.innerHTML = ICONS[state.friends.get(group.participants[index]) && state.friends.get(group.participants[index]).online ? "online" : "offline"];
            icon.style.cssText = "width:16px;height:16px;display:inline-flex";
            const text = document.createElement("span");
            text.textContent = name + (group.participants[index] === group.createdBy ? " (creator)" : "");
            row.append(icon, text);
            list.appendChild(row);
        });
        openDialog({
            title: `${group.groupName} - Members`,
            content,
            buttons: [{ label: "Close", primary: true, action: (win) => win.close() }]
        });
    }

    // ---------- Contact List ----------
    function renderContacts() {
        const ui = state.ui;
        if (!ui) return;
        const box = ui.contacts;
        const scroll = box.scrollTop;
        box.textContent = "";

        const needle = state.filter.trim().toLowerCase();
        const match = (text) => !needle || text.toLowerCase().includes(needle);
        const friends = [...state.friends.values()].filter((friend) => match(friend.username)).sort(byName);
        const online = friends.filter((friend) => friend.online);
        const offline = friends.filter((friend) => !friend.online);
        const groups = [...state.groups.values()].filter((group) => match(group.groupName)).sort((a, b) => a.groupName.localeCompare(b.groupName));

        const section = (key, label, items, makeRow) => {
            const head = document.createElement("div");
            head.className = "cl-group" + (state.collapsed[key] ? " collapsed" : "");
            head.innerHTML = '<span class="arrow"></span><span class="label"></span><span class="count"></span>';
            head.querySelector(".label").textContent = label;
            head.querySelector(".count").textContent = `(${items.length})`;
            head.addEventListener("click", () => {
                state.collapsed[key] = !state.collapsed[key];
                renderContacts();
            });
            box.appendChild(head);
            if (!state.collapsed[key]) items.forEach((item) => box.appendChild(makeRow(item)));
        };

        const row = (key, icon, name, count, offlineLook, title, open) => {
            const el = document.createElement("div");
            el.className = "cl-row" + (offlineLook ? " offline" : "") + (count ? " unread" : "") + (state.selected === key ? " sel" : "");
            el.innerHTML = icon + '<span class="nm"></span>';
            el.querySelector(".nm").textContent = name;
            if (title) el.title = title;
            if (count) {
                const badge = document.createElement("span");
                badge.className = "badge";
                badge.textContent = count;
                el.appendChild(badge);
            }
            const small = window.matchMedia("(max-width: 760px)").matches;
            el.addEventListener("click", () => {
                state.selected = key;
                box.querySelectorAll(".cl-row.sel").forEach((other) => other.classList.remove("sel"));
                el.classList.add("sel");
                if (small) open();
            });
            el.addEventListener("dblclick", open);
            return el;
        };

        const friendRow = (friend) => {
            const chat = state.chats.get("u:" + friend.id);
            return row(
                "u:" + friend.id,
                friend.online ? ICONS.online : ICONS.offline,
                friend.username + (friend.online ? "" : " (Offline)"),
                chat ? chat.unread : 0,
                !friend.online,
                friend.online ? "Online" : friend.lastSeen ? "Last seen " + timeText(friend.lastSeen) : "Offline",
                () => openChat("user", friend.id)
            );
        };

        const groupRow = (group) => {
            const chat = state.chats.get("g:" + group.id);
            return row("g:" + group.id, ICONS.group, group.groupName, chat ? chat.unread : 0, false, `${group.participants.length} members`, () => openChat("group", group.id));
        };

        if (!state.friends.size && !state.groups.size) {
            const empty = document.createElement("div");
            empty.className = "cl-empty";
            empty.textContent = "No contacts yet. Accept a friend request in the Social App, then choose Contacts > Refresh.";
            box.appendChild(empty);
        } else {
            section("groups", "Groups", groups, groupRow);
            section("online", "Online", online, friendRow);
            if (state.showOffline) section("offline", "Offline", offline, friendRow);
            if (needle && !groups.length && !friends.length) {
                const none = document.createElement("div");
                none.className = "cl-empty";
                none.textContent = "No contact matches your search.";
                box.appendChild(none);
            }
        }
        box.scrollTop = scroll;
    }

    // ---------- Dialogs ----------
    function showAbout() {
        const content = document.createElement("div");
        content.dataset.height = "230";
        const title = document.createElement("div");
        title.style.cssText = "font:bold 14px Tahoma, Verdana, sans-serif;color:#1c3b8a";
        title.textContent = APP_NAME;
        const text = document.createElement("div");
        text.textContent = "A retro desktop chat client for the BEAJS Social App API, built with plain JavaScript and Socket.io. It is a student project and has no connection with any other messenger.";
        content.append(title, text);
        openDialog({ title: "About " + APP_NAME, content, buttons: [{ label: "OK", primary: true, action: (win) => win.close() }] });
    }

    function toggleSound() {
        state.sound = !state.sound;
        store.set("beajs.sound", state.sound ? "on" : "off");
    }

    function showCreateGroup() {
        if (!state.friends.size) {
            showToast({ title: "No friends yet", text: "Groups can only include your friends." });
            return;
        }
        const content = document.createElement("div");
        content.dataset.height = "440";
        content.style.cssText = "display:flex;flex-direction:column;gap:8px;min-height:0";
        content.innerHTML = `
            <label>Group name:</label>
            <input type="text" class="g-name" maxlength="40" />
            <label>Pick friends:</label>
            <div class="pick"></div>
            <label>Group picture (optional, png/jpg/webp, max 2 MB):</label>
            <input type="file" class="g-file" accept="image/png,image/jpeg,image/webp" />
            <div class="err"></div>`;
        const pick = content.querySelector(".pick");
        [...state.friends.values()].sort(byName).forEach((friend) => {
            const label = document.createElement("label");
            const check = document.createElement("input");
            check.type = "checkbox";
            check.value = friend.id;
            const name = document.createElement("span");
            name.textContent = friend.username;
            label.append(check, name);
            pick.appendChild(label);
        });
        const err = content.querySelector(".err");
        const fail = (text) => {
            err.textContent = text;
            err.classList.add("show");
        };

        const dialog = openDialog({
            title: "Create a Group Conversation",
            content,
            buttons: [
                {
                    label: "Create",
                    primary: true,
                    action: async (win, button) => {
                        err.classList.remove("show");
                        const name = content.querySelector(".g-name").value.trim();
                        const ids = [...pick.querySelectorAll("input:checked")].map((box) => box.value);
                        const file = content.querySelector(".g-file").files[0];
                        if (name.length < 2) return fail("Type a group name (at least 2 characters).");
                        if (!ids.length) return fail("Pick at least one friend.");
                        if (file && !/^image\/(png|jpeg|webp)$/.test(file.type)) return fail("The picture must be a png, jpg or webp file.");
                        if (file && file.size > 2 * 1024 * 1024) return fail("The picture is bigger than 2 MB.");

                        const form = new FormData();
                        form.append("groupName", name);
                        ids.forEach((id) => form.append("participants", id));
                        if (file) form.append("image", file);

                        button.disabled = true;
                        try {
                            const group = await request("/chat/group", { method: "POST", form });
                            state.groups.set(group.id, group);
                            joinRooms();
                            renderContacts();
                            win.close();
                            openChat("group", group.id);
                        } catch (error) {
                            fail(errorText(error));
                            button.disabled = false;
                        }
                    }
                },
                { label: "Cancel", action: (win) => win.close() }
            ]
        });
        dialog.el.querySelector(".g-name").focus();
    }

    function showServerDialog(after) {
        const content = document.createElement("div");
        content.dataset.height = "200";
        content.innerHTML = '<label>Server address:</label><input type="text" class="s-url" /><div class="err"></div>';
        const input = content.querySelector(".s-url");
        input.value = state.api;
        const err = content.querySelector(".err");
        openDialog({
            title: "Change Server",
            content,
            buttons: [
                {
                    label: "Save",
                    primary: true,
                    action: (win) => {
                        const url = cleanUrl(input.value);
                        if (!/^https?:\/\/[^\s/]+/i.test(url)) {
                            err.textContent = "Use an address like http://localhost:3000";
                            err.classList.add("show");
                            return;
                        }
                        state.api = url;
                        store.set("beajs.api", url);
                        win.close();
                        if (after) after();
                    }
                },
                { label: "Cancel", action: (win) => win.close() }
            ]
        });
        input.focus();
    }

    // ---------- Sign In ----------
    let signinWin = null;

    function placeDesktopIcon() {
        if (document.getElementById("deskIcon")) return;
        const icon = document.createElement("div");
        icon.id = "deskIcon";
        icon.innerHTML = ICONS.brand + "<span></span>";
        icon.querySelector("span").textContent = APP_NAME;
        icon.addEventListener("dblclick", () => {
            icon.remove();
            showSignIn();
        });
        desktop.appendChild(icon);
    }

    function showSignIn(message) {
        if (signinWin) return signinWin.focus();
        const icon = document.getElementById("deskIcon");
        if (icon) icon.remove();
        const win = createWindow({
            id: "signin",
            title: APP_NAME,
            icon: ICONS.brand,
            width: 340,
            height: 468,
            x: Math.max(10, (desktop.clientWidth - 340) / 2),
            y: 36,
            onClose: () => {
                signinWin = null;
                // Closed By User
                if (!state.me) placeDesktopIcon();
            }
        });
        signinWin = win;
        win.body.classList.add("signin");
        win.body.innerHTML = `
            <div class="signin-head">${ICONS.brand}<div class="brand">${APP_NAME}<small>Sign in to chat with your friends</small></div></div>
            <form class="signin-form" autocomplete="on">
                <div class="dp big"><img alt=""></div>
                <label for="si-email">E-mail address:</label>
                <input id="si-email" type="email" name="email" required autocomplete="username" />
                <label for="si-pass">Password:</label>
                <input id="si-pass" type="password" name="password" required autocomplete="current-password" />
                <label class="check"><input type="checkbox" id="si-auto" /> Sign me in automatically</label>
                <div class="signin-error"></div>
                <button class="btn primary big" type="submit">Sign In</button>
            </form>
            <div class="signin-foot">Server: <b class="si-server"></b><br /><a class="si-change">Change server...</a></div>`;
        win.body.querySelector(".dp img").src = DEFAULT_AVATAR;

        const form = win.body.querySelector("form");
        const email = win.body.querySelector("#si-email");
        const pass = win.body.querySelector("#si-pass");
        const auto = win.body.querySelector("#si-auto");
        const error = win.body.querySelector(".signin-error");
        const server = win.body.querySelector(".si-server");
        const submit = win.body.querySelector("button[type=submit]");

        const showError = (text) => {
            error.textContent = text;
            error.classList.toggle("show", !!text);
        };
        server.textContent = state.api;
        email.value = store.get("beajs.email") || "";
        auto.checked = store.get("beajs.auto") === "yes";
        showError(message || "");

        win.body.querySelector(".si-change").addEventListener("click", () => showServerDialog(() => (server.textContent = state.api)));

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            showError("");
            submit.disabled = true;
            submit.textContent = "Signing in...";
            try {
                const data = await request("/auth/login", { method: "POST", json: { email: email.value.trim(), password: pass.value }, auth: false });
                store.set("beajs.email", email.value.trim());
                store.set("beajs.auto", auto.checked ? "yes" : "no");
                saveTokens({ access: data.access_token, refresh: data.refresh_token }, auto.checked);
                pass.value = "";
                await startSession();
            } catch (failure) {
                showError(errorText(failure));
                submit.disabled = false;
                submit.textContent = "Sign In";
            }
        });

        (email.value ? pass : email).focus();
        return win;
    }

    // ---------- Main Window ----------
    function buildMain() {
        const width = 310;
        const win = createWindow({
            id: "main",
            title: APP_NAME,
            icon: ICONS.brand,
            width,
            height: Math.min(600, desktop.clientHeight - 24),
            x: Math.max(10, desktop.clientWidth - width - 40),
            y: 12,
            resizable: true,
            onClose: () => {
                win.minimize();
                return false;
            }
        });
        win.el.style.minWidth = "260px";
        win.el.style.minHeight = "340px";

        const bar = createMenuBar([
            {
                label: "File",
                entries: () => [
                    { label: "Create Group Conversation...", action: showCreateGroup },
                    { sep: true },
                    { label: "Sign Out", action: () => signOut() }
                ]
            },
            {
                label: "Contacts",
                entries: () => [
                    { label: "Refresh Contacts", action: refreshAll },
                    { label: "Show Offline Contacts", checked: state.showOffline, action: toggleOffline }
                ]
            },
            {
                label: "Actions",
                entries: () => [
                    { label: "Create Group Conversation...", action: showCreateGroup },
                    { label: "Sounds", checked: state.sound, action: toggleSound }
                ]
            },
            { label: "Help", entries: () => [{ label: "About " + APP_NAME, action: showAbout }] }
        ]);

        const body = document.createElement("div");
        body.style.cssText = "display:flex;flex-direction:column;flex:1;min-height:0";
        body.innerHTML = `
            <div class="msn-head">
                <div class="me-dp"></div>
                <div class="msn-me"><div class="me-name"></div><div class="me-status">(Connecting...)</div><div class="me-sub"></div></div>
            </div>
            <div class="msn-tools">
                <button class="tool" data-act="group" title="Create a group conversation">${ICONS.newgroup}</button>
                <button class="tool" data-act="sound" title="Sounds">${ICONS.soundOn}</button>
                <button class="tool" data-act="refresh" title="Refresh contacts">${ICONS.mail}</button>
                <button class="tool" data-act="out" title="Sign out">${ICONS.signout}</button>
            </div>
            <div class="search">${ICONS.search}<input type="text" placeholder="Search contacts or groups" aria-label="Search contacts" /></div>
            <div class="contacts"></div>
            <div class="statusbar"><span class="dot"></span><span class="status-text"></span></div>`;
        win.body.append(bar, body);

        body.querySelector(".me-dp").replaceWith(makeDp({ image: state.me.image }));
        body.querySelector(".me-name").textContent = state.me.username;
        body.querySelector(".me-sub").textContent = state.me.email || "";

        const ui = {
            win,
            contacts: body.querySelector(".contacts"),
            meStatus: body.querySelector(".me-status"),
            dot: body.querySelector(".statusbar .dot"),
            statusText: body.querySelector(".status-text")
        };
        state.ui = ui;

        const soundTool = body.querySelector('[data-act="sound"]');
        const paintSound = () => {
            soundTool.innerHTML = state.sound ? ICONS.soundOn : ICONS.soundOff;
            soundTool.title = state.sound ? "Sounds are on" : "Sounds are off";
        };
        paintSound();
        soundTool.addEventListener("click", () => {
            toggleSound();
            paintSound();
        });
        body.querySelector('[data-act="group"]').addEventListener("click", showCreateGroup);
        body.querySelector('[data-act="refresh"]').addEventListener("click", refreshAll);
        body.querySelector('[data-act="out"]').addEventListener("click", () => signOut());
        body.querySelector(".search input").addEventListener("input", (event) => {
            state.filter = event.target.value;
            renderContacts();
        });
        return win;
    }

    function toggleOffline() {
        state.showOffline = !state.showOffline;
        store.set("beajs.offline", state.showOffline ? "show" : "hide");
        renderContacts();
    }

    async function refreshAll() {
        try {
            await Promise.all([loadFriends(), loadGroups()]);
            joinRooms();
            renderContacts();
            await loadPresence();
        } catch (error) {
            showToast({ title: "Could not refresh", text: errorText(error) });
        }
    }

    // ---------- Session ----------
    async function startSession() {
        const profile = await request("/user/profile");
        state.me = { id: profile.id, username: profile.username, image: profile.image || null, email: profile.email };
        state.everConnected = false;

        if (signinWin) {
            const old = signinWin;
            signinWin = null;
            old.close();
        }
        buildMain();
        setConnection("connecting");

        await Promise.all([loadFriends(), loadGroups()]).catch((error) => {
            showToast({ title: "Could not load contacts", text: errorText(error) });
        });
        renderContacts();
        connectSocket();
        state.pollTimer = setInterval(pollGroups, 25000);
    }

    function endSession() {
        clearInterval(state.pollTimer);
        disconnectSocket();
        state.chats.forEach((chat) => {
            clearTimeout(chat.typingTimer);
            clearTimeout(chat.typingIdle);
        });
        [...wins.values()].forEach((win) => {
            win.el.remove();
            win.button.remove();
        });
        wins.clear();
        desktop.querySelectorAll(".overlay").forEach((overlay) => overlay.remove());
        Object.assign(state, {
            me: null,
            ui: null,
            tokens: null,
            friends: new Map(),
            groups: new Map(),
            users: new Map(),
            chats: new Map(),
            selected: null,
            filter: ""
        });
        imageCache.clear();
        document.getElementById("trayDot").className = "";
        document.title = APP_NAME;
    }

    async function signOut(message) {
        if (state.tokens && !message) {
            // Best Effort
            request("/auth/logout", { method: "POST", json: {}, retry: false }).catch(() => {});
        }
        store.del("beajs.tokens");
        endSession();
        showSignIn(message);
    }

    let expiring = false;
    function expireSession() {
        if (expiring || !state.me) return;
        expiring = true;
        signOut("Your session has ended. Please sign in again.").finally(() => (expiring = false));
    }

    // ---------- Start ----------
    async function boot() {
        const saved = loadTokens();
        if (!saved) return showSignIn();
        state.tokens = saved;
        try {
            await startSession();
        } catch (error) {
            // Keep Login
            if (error.status === 401 || error.status === 403) store.del("beajs.tokens");
            endSession();
            showSignIn(errorText(error));
        }
    }

    window.addEventListener("focus", () => state.me && pollGroups());
    boot();
})();

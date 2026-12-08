(function () {
"use strict";

var LP = (function () {
  "use strict";

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function makeBtn(icon, label) {
    const btn = el("button", "mp-btn");
    btn.type = "button";
    btn.title = label;
    btn.setAttribute("aria-label", label);
    if (icon) btn.innerHTML = icon;
    return btn;
  }

  function inlineInput(container, anchor, placeholder, onCommit, onCancel) {
    const input = document.createElement("input");
    input.className = "mp-src-input";
    input.type = "text";
    input.placeholder = placeholder || "填地址或名字";
    input.autocomplete = "off";
    
    input.enterKeyHint = "done";
    input.setAttribute("enterkeyhint", "done");
    container.insertBefore(input, anchor.nextSibling);
    
    const born = Date.now();
    input.focus();
    window.setTimeout(() => { if (input.isConnected && document.activeElement !== input) input.focus(); }, 30);
    window.setTimeout(() => { if (input.isConnected && document.activeElement !== input) input.focus(); }, 200);

    let done = false;
    
    let outside = false;
    const onDown = (event) => {
      if (!input.isConnected || done) return;
      if (!input.contains(event.target)) outside = true;
    };
    document.addEventListener("pointerdown", onDown, true);
    const shut = () => {
      if (done) return;
      done = true;
      document.removeEventListener("pointerdown", onDown, true);
      if (input.isConnected) input.remove();
      if (onCancel) onCancel();
    };
    const commit = () => {
      if (done) return;
      const text = String(input.value || "").trim();
      shut();
      if (text) onCommit(text);
    };
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") { event.preventDefault(); commit(); }
      else if (event.key === "Escape") shut();
    });
    input.addEventListener("blur", () => {
      window.setTimeout(() => {
        if (!input.isConnected || done) return;
        
        if (!outside && Date.now() - born < 300) { input.focus(); return; }
        commit();
      }, 150);
    });
    return shut;
  }

  function holdDelete(btn, onDelete) {
    let timer = 0;
    let sx = 0;
    let sy = 0;
    const stop = () => {
      if (timer) { clearTimeout(timer); timer = 0; }
    };
    btn.addEventListener("pointerdown", (event) => {
      sx = Number(event.clientX) || 0;
      sy = Number(event.clientY) || 0;
      stop();
      timer = window.setTimeout(() => {
        timer = 0;
        btn.dataset.deleted = "1";
        onDelete();
      }, 400);
    });
    btn.addEventListener("pointermove", (event) => {
      if (!timer) return;
      if (Math.abs((Number(event.clientX) || 0) - sx) > 8
        || Math.abs((Number(event.clientY) || 0) - sy) > 8) stop();
    });
    
    window.addEventListener("pointerup", stop, true);
    window.addEventListener("pointercancel", stop, true);
  }

  let root = null;
  function rootEl() {
    if (!root) {
      root = el("div");
      root.id = "mp";
      document.body.appendChild(root);
    }
    return root;
  }

  function clock(sec) {
    
    const raw = Number(sec);
    const n = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
    const m = Math.floor(n / 60);
    const r = n % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }

  const PREFIX = "ling-player-";

  const pref = {
    get(key, def) {
      try {
        const raw = window.localStorage.getItem(PREFIX + key);
        if (raw == null) return def;
        try {
          return JSON.parse(raw);
        } catch (e) {
          
          return raw;
        }
      } catch (e) {
        return def;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },
    clear(key) {
      try { window.localStorage.removeItem(PREFIX + key); } catch (e) {  }
    },
  };

  const resetHooks = [];

  function onReset(fn) {
    if (typeof fn === "function") resetHooks.push(fn);
  }

  const watchers = {};
  function watch(key, fn) {
    if (typeof fn !== "function") return;
    (watchers[key] || (watchers[key] = [])).push(fn);
  }
  function notify(key) {
    (watchers[key] || []).forEach(function (fn) {
      try { fn(); } catch (e) {  }
    });
  }

  const tapMap = new WeakMap();
  let tapBound = false;
  let tapDown = null;

  function bindTap() {
    if (tapBound || !window.PointerEvent) return;
    const root = rootEl();
    if (!root) return;
    tapBound = true;

    const pick = (target) => {
      let n = target;
      while (n && n !== root) {
        if (tapMap.has(n)) return n;
        n = n.parentNode;
      }
      return null;
    };

    root.addEventListener("pointerdown", (e) => {
      const node = pick(e.target);
      tapDown = node ? { node: node, x: e.clientX, y: e.clientY, t: Date.now() } : null;
    }, true);

    let tapJust = 0;

    root.addEventListener("pointerup", (e) => {
      const d = tapDown;
      tapDown = null;
      const node = pick(e.target);
      
      if (!d || !node || d.node !== node) return;
      if (Math.abs(e.clientX - d.x) > 10 || Math.abs(e.clientY - d.y) > 10) return;
      if (Date.now() - d.t > 600) return;
      
      if (node.dataset && node.dataset.deleted) {
        node.dataset.deleted = "";
        return;
      }
      tapJust = Date.now();
      e.stopPropagation();
      const fn = tapMap.get(node);
      if (fn) fn(e);
    }, true);

    root.addEventListener("pointercancel", () => { tapDown = null; }, true);

    root.addEventListener("click", (e) => {
      
      if (tapJust && Date.now() - tapJust < 150) {
        tapJust = 0;
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      const node = pick(e.target);
      if (!node) return;
      e.stopPropagation();
      if (e.detail === 0) {
        const fn = tapMap.get(node);
        if (fn) fn(e);
      }
    }, true);
  }

  function tap(node, fn) {
    if (!node) return;
    if (!window.PointerEvent) { node.addEventListener("click", fn); return; }
    tapMap.set(node, fn);
    bindTap();
  }

  const RESET_KEYS = [
    "at", "at-online", "intent", "online", "radio",
    
    "playSource", "playRadio",
    
    "playScope",
    "radio-cache", "search-cache", "tracks-cache", "charts", "kugouPics", "phase",
    
    "meting", "onlineMeting", "onlineServer", "playlistServer", "proxy", "sourcesUrl",
    
  ];

  function resetAll() {
    
    try {
      const pb = mods.playback;
      if (pb && pb.audio && !pb.audio.paused) {
        pb.audio.pause();
        if (pb.setIntent) pb.setIntent("pause");
      }
    } catch (e) {  }
    resetHooks.forEach((fn) => {
      try { fn(); } catch (e) {  }
    });
    RESET_KEYS.forEach((key) => {
      try { window.localStorage.removeItem(PREFIX + key); } catch (e) {  }
    });
  }

  const mods = {};

  return { el, makeBtn, inlineInput, holdDelete, clock, pref, onReset, watch, notify, resetAll, rootEl, tap, mods };
})(window.LP || {});

{
  const T = {
    
    noSong: "还没有歌，先选一首",
    prevNone: "没有上一首了",
    failOne: "这首放不出来，检查音源",
    skipOne: "这首放不出来，跳过",
    sleepSong: "放完了，已暂停",
    sleepTimer: "定时到了，已暂停",
    unknownSong: "未知歌曲",

    listEmpty: "这里还没有歌",
    listEmptyFav: "还没有收藏",
    listEmptyOnlineFav: "还没有在线收藏",
    listNoMatch: (q) => "没筛到「" + q + "」",
    count: (n) => n + " 首",
    
    countOf: (shown, total) => shown + " / " + total + " 首",

    searching: "正在搜…",
    searchNone: (q) => "没搜到「" + q + "」",
    searchFail: "搜失败了",

    radioEmpty: "这个榜是空的",
    radioFail: "榜单拉不到",

    playlistEmpty: "先在设置里填个歌单",
    playlistBadId: "歌单 ID 至少三位数字",
    playlistFail: "拉不到这份歌单",
    playlistError: "拉歌单失败",

    noBase: "还没填接口地址",
    badBaseData: "接口给的不是歌单数据",
    baseTimeout: "接口没响应（12 秒）",
    baseNeedId: "接口已换；填个歌单 id 才好试",
    baseOk: (n) => "当前接口：" + n + " 首",
    baseFail: "这个接口拉不到这份歌单",
    sourceOk: (name) => "以后拉歌单用 " + name + "；要换歌单再填一个",
    sourceFail: (name) => name + " 没回话，换一个试试",
    
    ifaceNoSupport: "接口不支持",
    serverNoSupport: "音源不支持",
    
    reason(e) {
      const msg = String((e && (e.message || e)) || "");
      if (/不支持/.test(msg)) return msg;                    
      if (/超时|没响应|AbortError|timeout/i.test(msg)) return "接口超时";
      if (/连不上|NetworkError|Failed to fetch|Load failed/i.test(msg)) return "接口连不上";
      if (/^接口返回\s*\d+/.test(msg)) return "接口出错了";
      if (/JSON|数据/i.test(msg)) return "接口给的不是歌单数据";
      return "拉不到";
    },
    switchedOk: (name, n) => "已切到 " + name + "，回了 " + n + " 首",

    noLyrics: "这首歌还没有歌词",
    lyricsFail: "歌词没拉到",
    noTrack: "还没放歌",

    tapTitle: "点歌名去设置",

    resetDone: "已重置",
    proxySaved: "反代已保存，榜单重新拉一次",
    proxyCleared: "反代清掉了",
    radioUpdated: "榜单已更新",
  };

  LP.tip = T;
}

{
  
  const NOTE =
    '<svg aria-hidden="true" viewBox="0 0 24 24">' +
    '<path d="M9 18V5l12-2v13"></path>' +
    '<circle cx="6" cy="18" r="3"></circle>' +
    '<circle cx="18" cy="16" r="3"></circle>' +
    "</svg>";

  const circle = {
    ui: null,

    mount(root) {
      const wrap = LP.el("div", "mp-cover-wrap");
      const cover = LP.el("img", "mp-cover");
      cover.alt = "";
      const ph = LP.el("span", "mp-cover-ph");
      ph.innerHTML = NOTE;

      wrap.append(ph, cover);
      root.append(wrap);
      this.ui = { wrap, cover, ph };
      return this;
    },

    setCover(url) {
      const img = this.ui.cover;
      this._retry = 0;
      this._url = String(url || "");
      if (!this._url) {
        img.removeAttribute("src");
        img.classList.remove("is-ready");
        return;
      }
      img.classList.remove("is-ready");
      this.bindCover();
      img.src = this._url;
    },

    bindCover() {
      const img = this.ui.cover;
      img.onload = () => img.classList.add("is-ready");
      img.onerror = () => {
        img.classList.remove("is-ready");
        if (!this._url || this._retry >= 2) return;
        this._retry += 1;
        const raw = this._url;
        const next = raw + (raw.indexOf("?") >= 0 ? "&" : "?") + "retry=" + Date.now();
        
        setTimeout(() => { if (this._url === raw) img.src = next; }, 700 * this._retry);
      };
    },

    setPlaying(on) {
      LP.rootEl().classList.toggle("is-playing", !!on);
    },

    setIdle(on) {
      LP.rootEl().classList.toggle("is-idle", !!on);
    },

    setNight(on) {
      LP.rootEl().classList.toggle("is-night", !!on);
    },
  };

  LP.mods.circle = circle;
}

{
  
  const FILE = (function () {
    try {
      return String(LP.pref.get("sourcesUrl", "") || "").trim();
    } catch (e) {
      return "";
    }
  })();
  const TIMEOUT = 5000;

  const FALLBACK = {
    warningText: "",
    apis: [
      { name: "秋叶", url: "https://api.qijieya.cn/meting/", search: true, via: "direct" },
      { name: "灵音", url: "https://meting.liveling.top/api", search: true, via: "direct" },
      { name: "kfjie", url: "https://api.kfjie.me/music", search: true, via: "direct" }
    ],
    
    servers: [
      { name: "网易", id: "netease" },
      { name: "QQ", id: "tencent" },
      { name: "酷狗", id: "kugou" }
    ],
    
    charts: {
      netease: {
        how: "proxy",
        url: "https://music.163.com/api/toplist",
        list: "list",
        name: "name",
        id: "id",
        songs: { how: "meting", type: "playlist" }
      },
      tencent: {
        how: "jsonp",
        callback: "callback",
        url: "https://u.y.qq.com/cgi-bin/musicu.fcg?data=%7B%22comm%22%3A%7B%22ct%22%3A24%2C%22cv%22%3A0%7D%2C%22topList%22%3A%7B%22module%22%3A%22musicToplist.ToplistInfoServer%22%2C%22method%22%3A%22GetAll%22%2C%22param%22%3A%7B%7D%7D%7D",
        list: "topList.data.group[].toplist[]",
        name: "title",
        id: "topId",
        songs: { how: "jsonp", callback: "jsonpCallback", url: "https://c.y.qq.com/v8/fcg-bin/fcg_v8_toplist_cp.fcg", param: "topid=" }
      },
      kugou: {
        how: "proxy",
        url: "http://mobilecdn.kugou.com/api/v3/rank/list?apiver=2&plat=0&area_code=1&version=9108",
        list: "data.info",
        name: "rankname",
        id: "rankid",
        songs: {
          how: "proxy",
          url: "http://mobilecdn.kugou.com/api/v3/rank/song",
          param: "rankid="
        }
      }
    },
    proxy: ""
  };

  let value = null;
  let lastError = "";

  function text(v) {
    return v == null ? "" : String(v).trim();
  }

  function tidy(raw) {
    
    const out = {
      warningText: "",
      apis: [],
      servers: [],
      charts: Object.assign({}, FALLBACK.charts),
      proxy: "",
    };
    if (!raw || typeof raw !== "object") return out;
    out.warningText = text(raw.warningText);
    out.proxy = text(raw.proxy);

    if (Array.isArray(raw.apis)) {
      out.apis = raw.apis
        .filter(function (x) { return x && text(x.url); })
        .map(function (x) {
          return {
            name: text(x.name) || text(x.url),
            url: text(x.url),
            search: x.search === true,
            
            via: x.via === "proxy" ? "proxy" : "direct",
          };
        });
    }
    if (Array.isArray(raw.servers)) {
      out.servers = raw.servers
        .filter(function (x) { return x && text(x.id); })
        .map(function (x) {
          return { name: text(x.name) || text(x.id), id: text(x.id) };
        });
    }
    if (raw.charts && typeof raw.charts === "object") {
      Object.keys(raw.charts).forEach(function (k) {
        const one = raw.charts[k];
        if (one && typeof one === "object") out.charts[k] = one;
      });
    }
    return out;
  }

  function fetchJson(url, ms) {
    const ac = typeof AbortController === "function" ? new AbortController() : null;
    const timer = setTimeout(function () { if (ac) ac.abort(); }, ms);
    return fetch(url, { cache: "no-store", signal: ac ? ac.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (j) {
        clearTimeout(timer);
        return j;
      })
      .catch(function (e) {
        clearTimeout(timer);
        throw e;
      });
  }

  const ready = (FILE ? fetchJson(FILE, TIMEOUT) : Promise.reject(new Error("还没填配置源")))
    .then(function (raw) {
      const one = tidy(raw);
      
      if (!one.apis.length || !one.servers.length) throw new Error("没有可用的接口或音源");
      value = one;
      return one;
    })
    .catch(function (e) {
      
      lastError = ((e && (e.message || String(e))) || "原因不明") + " ← " + FILE;
      if (typeof console !== "undefined" && console.warn) {
        console.warn("[源表] 没拉到 " + FILE + "，用的是兜底那份：", lastError);
      }
      value = FALLBACK;
      return value;
    });

  LP.sources = {
    ready: ready,
    
    get: function () {
      return value || FALLBACK;
    },
    
    isFallback: function () {
      return !value || value === FALLBACK;
    },
    
    error: function () {
      return lastError;
    },
    
    proxy: function () {
      const mine = String(LP.pref.get("proxy", "") || "").trim();
      if (mine) return mine;
      return String(((value || FALLBACK) || {}).proxy || "").trim();
    },
  };
}

{

  const CLOSE_WAIT = 220;

  const capsule = {
    ui: null,
    
    stayOpen: false,
    
    beforeClose: [],
    
    afterOpen: [],
    
    _openGuard: null,
    _closeTimer: null,

    mount(root) {
      const panel = LP.el("div", "mp-panel");
      panel.setAttribute("role", "button");
      panel.setAttribute("aria-label", "播放器");
      panel.tabIndex = 0;
      
      const clip = LP.el("div", "mp-clip");
      panel.append(clip);
      
      root.prepend(panel);
      this.ui = { panel, clip };

      LP.mods.circle.setIdle(true);

      const sphere = LP.mods.circle.ui && LP.mods.circle.ui.wrap;
      if (sphere) {
        sphere.addEventListener("click", (event) => {
          event.stopPropagation();
          this.toggle();
        });
      }

      this.bindWake(sphere, panel);
      return this;
    },

    bindWake(sphere, panel) {
      const wake = () => LP.mods.circle.setIdle(false);
      const moves = ["pointerdown", "touchstart", "mousemove"];
      if (sphere) {
        moves.forEach((name) => sphere.addEventListener(name, wake, { passive: true }));
      }
      ["pointerdown", "touchstart"].forEach((name) => {
        panel.addEventListener(name, wake, { passive: true });
      });
    },

    isOpen() {
      return this.ui.panel.classList.contains("is-open");
    },

    exclusive(keep) {
      const { list, settings } = LP.mods;
      if (keep !== "list" && list && list.isOpen()) list.close();
      if (keep !== "settings" && settings && settings.isOpen()) settings.close();
    },

    openRect() {
      const vw = window.innerWidth;
      const width = Math.min(315, vw - 24);
      const tl = LP.rootEl().classList.contains("is-tl");
      const left = tl ? 7 : vw - 7 - width;
      const top = 18;
      const height = 60;
      return { left, top, width, height, right: left + width, bottom: top + height };
    },

    toggle() {
      if (!this.isOpen()) return this.open();
      
      if (this.ui.panel.classList.contains("is-closing")) return this.open();
      if (this.stayOpen) return;
      return this.close();
    },

    open() {
      const panel = this.ui.panel;
      clearTimeout(this._closeTimer);
      panel.classList.remove("is-closing");
      panel.classList.add("is-open");
      LP.mods.circle.setIdle(false);

      this.afterOpen.forEach((fn) => { try { fn(); } catch (e) {  } });

      panel.classList.add("is-just-opened");
      clearTimeout(this._openGuard);
      this._openGuard = setTimeout(() => {
        panel.classList.remove("is-just-opened");
      }, CLOSE_WAIT);
    },

    close() {
      const panel = this.ui.panel;
      if (!panel.classList.contains("is-open")) return;
      if (panel.classList.contains("is-closing")) return;

      this.beforeClose.forEach((fn) => { try { fn(); } catch (e) {  } });

      clearTimeout(this._closeTimer);
      panel.classList.add("is-closing");
      this._closeTimer = setTimeout(() => {
        panel.classList.remove("is-closing");
        panel.classList.remove("is-open");
        
        LP.mods.circle.setIdle(true);
      }, CLOSE_WAIT);
    },
  };

  LP.mods.capsule = capsule;
}

{
  const content = {
    ui: null,

    mount(panel) {
      const clip = panel.querySelector(".mp-clip");
      if (!clip) return this;

      const inner = LP.el("div", "mp-inner");
      const head = LP.el("div", "mp-head");
      const title = LP.el("span", "mp-title", LP.tip.noTrack);
      
      const artist = LP.el("span", "mp-artist", LP.tip.tapTitle);
      head.append(title, artist);
      inner.append(head);

      const foot = LP.el("div", "mp-foot");
      
      const time = LP.el("span", "mp-time", "00:00 / 00:00");
      const bar = LP.el("div", "mp-bar");
      const fill = LP.el("span", "mp-fill");
      const dot = LP.el("span", "mp-dot");
      bar.append(fill, dot);
      foot.append(time, bar);

      clip.append(inner, foot);
      this.ui = { inner, head, title, artist, foot, time, bar, fill, dot };
      this.bindSeek();
      return this;
    },

    bindSeek() {
      const bar = this.ui.bar;
      let dragging = false;
      const seekTo = (clientX) => {
        const rect = bar.getBoundingClientRect();
        if (!rect.width) return;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        if (this.onSeek) this.onSeek(ratio);
      };
      bar.addEventListener("pointerdown", (event) => {
        dragging = true;
        try { bar.setPointerCapture(event.pointerId); } catch (e) {  }
        seekTo(event.clientX);
      });
      bar.addEventListener("pointermove", (event) => {
        if (!dragging) return;
        event.preventDefault();
        seekTo(event.clientX);
      });
      const stop = () => { dragging = false; };
      bar.addEventListener("pointerup", stop);
      bar.addEventListener("pointercancel", stop);
    },

    setTitle(text) { this.ui.title.textContent = text; },
    setArtist(text) { this.ui.artist.textContent = text; },
    
    setProgress(cur, total) {
      const ratio = total > 0 ? Math.max(0, Math.min(1, cur / total)) : 0;
      const pct = (ratio * 100).toFixed(2) + "%";
      this.ui.fill.style.width = pct;
      this.ui.dot.style.left = pct;
      this.ui.time.textContent = LP.clock(cur) + " / " + LP.clock(total);
    },
  };

  LP.mods.content = content;
}

{
  const ICONS = {
    play: '<svg aria-hidden="true" viewBox="0 0 16 31"><path d="M15.552 15.168q0.448 0.32 0.448 0.832 0 0.448-0.448 0.768l-13.696 8.512q-0.768 0.512-1.312 0.192t-0.544-1.28v-16.448q0-0.96 0.544-1.28t1.312 0.192z"></path></svg>',
    pause: '<svg aria-hidden="true" viewBox="0 0 17 32"><path d="M14.080 4.8q2.88 0 2.88 2.048v18.24q0 2.112-2.88 2.112t-2.88-2.112v-18.24q0-2.048 2.88-2.048zM2.88 4.8q2.88 0 2.88 2.048v18.24q0 2.112-2.88 2.112t-2.88-2.112v-18.24q0-2.048 2.88-2.048z"></path></svg>',
    skip: '<svg aria-hidden="true" viewBox="0 0 32 32"><path d="M25.468 6.947c-0.326-0.172-0.724-0.151-1.030 0.057l-6.438 4.38v-3.553c0-0.371-0.205-0.71-0.532-0.884-0.326-0.172-0.724-0.151-1.030 0.057l-12 8.164c-0.274 0.186-0.438 0.496-0.438 0.827s0.164 0.641 0.438 0.827l12 8.168c0.169 0.115 0.365 0.174 0.562 0.174 0.16 0 0.321-0.038 0.468-0.116 0.327-0.173 0.532-0.514 0.532-0.884v-3.556l6.438 4.382c0.169 0.115 0.365 0.174 0.562 0.174 0.16 0 0.321-0.038 0.468-0.116 0.327-0.173 0.532-0.514 0.532-0.884v-16.333c0-0.371-0.205-0.71-0.532-0.884z"></path></svg>',
  };

  const controls = {
    ui: null,
    playing: false,

    mount(inner) {
      const ctrl = LP.el("div", "mp-ctrl");
      const btnPrev = LP.makeBtn(ICONS.skip, "上一首");
      const btnPlay = LP.makeBtn(ICONS.play, "播放");
      btnPlay.classList.add("is-main");
      const btnNext = LP.makeBtn('<span class="mp-flip">' + ICONS.skip + "</span>", "下一首");
      const btnLrc = LP.makeBtn("", "歌词");
      btnLrc.append(LP.el("span", "mp-word", "词"));
      btnLrc.classList.add("mp-btn-word");

      ctrl.append(btnPrev, btnPlay, btnNext, btnLrc);
      inner.append(ctrl);
      this.ui = { ctrl, btnPrev, btnPlay, btnNext, btnLrc };

      btnPlay.addEventListener("click", (event) => {
        event.stopPropagation();
        if (LP.mods.playback) LP.mods.playback.toggle();
      });
      btnPrev.addEventListener("click", (event) => {
        event.stopPropagation();
        if (LP.mods.playback) LP.mods.playback.prev();
      });
      btnNext.addEventListener("click", (event) => {
        event.stopPropagation();
        if (LP.mods.playback) LP.mods.playback.next(false);
      });
      
      btnLrc.addEventListener("click", (event) => {
        event.stopPropagation();
        if (LP.mods.lyrics) LP.mods.lyrics.toggle();
      });
      
      this.setPlaying(false);
      return this;
    },

    setPlaying(on) {
      this.playing = !!on;
      const btn = this.ui && this.ui.btnPlay;
      if (btn) {
        btn.innerHTML = this.playing ? ICONS.pause : ICONS.play;
        btn.title = this.playing ? "暂停" : "播放";
        btn.setAttribute("aria-label", btn.title);
      }
      if (LP.mods.circle) LP.mods.circle.setPlaying(this.playing);
    },
  };

  LP.mods.controls = controls;
}

{
  const ICONS = {
    order: '<svg aria-hidden="true" viewBox="0 0 32 32"><path d="M4 16c0-6.6 5.4-12 12-12s12 5.4 12 12c0 1.2-0.8 2-2 2s-2-0.8-2-2c0-4.4-3.6-8-8-8s-8 3.6-8 8 3.6 8 8 8c1.2 0 2 0.8 2 2s-0.8 2-2 2c-6.6 0-12-5.4-12-12z"></path></svg>',
    shuffle: '<svg aria-hidden="true" viewBox="0 0 32 32"><path d="M22.667 4l7 6-7 6 7 6-7 6v-4h-3.653l-3.76-3.76 2.827-2.827 2.587 2.587h2v-8h-2l-12 12h-6v-4h4.347l12-12h3.653v-4zM2.667 8h6l3.76 3.76-2.827 2.827-2.587-2.587h-4.347v-4z"></path></svg>',
    loop: '<svg aria-hidden="true" viewBox="0 0 29 32"><path d="M9.333 9.333h13.333v4l5.333-5.333-5.333-5.333v4h-16v8h2.667v-5.333zM22.667 22.667h-13.333v-4l-5.333 5.333 5.333 5.333v-4h16v-8h-2.667v5.333z"></path></svg>',
    loopOne: '<svg aria-hidden="true" viewBox="0 0 33 32"><path d="M9.333 9.333h13.333v4l5.333-5.333-5.333-5.333v4h-16v8h2.667v-5.333zM22.667 22.667h-13.333v-4l-5.333 5.333 5.333 5.333v-4h16v-8h-2.667v5.333zM17.333 20v-8h-1.333l-2.667 1.333v1.333h2v5.333h2z"></path></svg>',
    loopNone: '<svg aria-hidden="true" viewBox="0 0 29 32"><path d="M2.667 7.027l1.707-1.693 22.293 22.293-1.693 1.707-4-4h-11.64v4l-5.333-5.333 5.333-5.333v4h8.973l-8.973-8.973v0.973h-2.667v-3.64l-4-4zM22.667 17.333h2.667v5.573l-2.667-2.667v-2.907zM22.667 6.667v-4l5.333 5.333-5.333 5.333v-4h-10.907l-2.667-2.667h13.573z"></path></svg>',
    menu: '<svg aria-hidden="true" viewBox="0 0 22 32"><path d="M20.8 14.4q0.704 0 1.152 0.48t0.448 1.12-0.48 1.12-1.12 0.48h-19.2q-0.64 0-1.12-0.48t-0.48-1.12 0.448-1.12 1.152-0.48h19.2zM1.6 11.2q-0.64 0-1.12-0.48t-0.48-1.12 0.448-1.12 1.152-0.48h19.2q0.704 0 1.152 0.48t0.448 1.12-0.48 1.12-1.12 0.48h-19.2zM20.8 20.8q0.704 0 1.152 0.48t0.448 1.12-0.48 1.12-1.12 0.48h-19.2q-0.64 0-1.12-0.48t-0.48-1.12 0.448-1.12 1.152-0.48h19.2z"></path></svg>',
  };

  const LOOP_NAME = { all: "列表循环", one: "单曲循环", none: "不循环" };

  const modes = {
    ui: null,
    orderMode: "list",   
    loopMode: "all",     

    mount(foot) {
      const ctrlSub = LP.el("div", "mp-ctrl mp-ctrl-sub");
      const btnOrder = LP.makeBtn(ICONS.order, "顺序");
      const btnLoop = LP.makeBtn(ICONS.loop, "列表循环");
      const btnList = LP.makeBtn(ICONS.menu, "歌单");
      ctrlSub.append(btnOrder, btnLoop, btnList);
      foot.append(ctrlSub);
      this.ui = { ctrlSub, btnOrder, btnLoop, btnList };

      btnOrder.addEventListener("click", (event) => {
        event.stopPropagation();
        this.setOrderMode(this.orderMode === "random" ? "list" : "random");
      });
      btnLoop.addEventListener("click", (event) => {
        event.stopPropagation();
        this.toggleLoop();
      });

      this.setOrderMode(String(LP.pref.get("order", "random")) === "list" ? "list" : "random");
      
      const loopSaved = String(LP.pref.get("loop", "all") || "all");
      this.loopMode = ["all", "one", "none"].indexOf(loopSaved) >= 0 ? loopSaved : "all";
      this.paintLoop();
      LP.onReset(() => {
        LP.pref.clear("order");
        LP.pref.clear("loop");
        this.setOrderMode("random");
        this.loopMode = "all";
        this.paintLoop();
      });
      btnList.addEventListener("click", (event) => {
        event.stopPropagation();
        if (LP.mods.online && LP.mods.online.on) LP.mods.online.togglePanel();
        else if (LP.mods.playlist) LP.mods.playlist.toggle();
        else if (LP.mods.list) LP.mods.list.toggle();
      });
      return this;
    },

    setOrderMode(mode) {
      this.orderMode = mode === "random" ? "random" : "list";
      LP.pref.set("order", this.orderMode);
      const btn = this.ui.btnOrder;
      btn.innerHTML = this.orderMode === "random" ? ICONS.shuffle : ICONS.order;
      btn.title = this.orderMode === "random" ? "随机" : "顺序";
      btn.setAttribute("aria-label", btn.title);
    },

    toggleLoop() {
      this.loopMode = this.loopMode === "all" ? "one" : (this.loopMode === "one" ? "none" : "all");
      LP.pref.set("loop", this.loopMode);
      this.paintLoop();
    },

    paintLoop() {
      const btn = this.ui.btnLoop;
      btn.innerHTML = this.loopMode === "one" ? ICONS.loopOne
        : (this.loopMode === "none" ? ICONS.loopNone : ICONS.loop);
      btn.title = LOOP_NAME[this.loopMode] || "列表循环";
      btn.setAttribute("aria-label", btn.title);
    },
  };

  LP.mods.modes = modes;
}

{
  const CLOSE_WAIT = 200;

  const settings = {
    ui: null,
    _timer: null,

    mount(panel, anchor) {
      const box = LP.el("div", "mp-card mp-settings");

      const headRow = LP.el("p", "mp-set-head");
      const title = LP.el("span", "mp-set-title", "播放器设置");
      const resetBtn = LP.el("button", "mp-src-btn", "重置");
      resetBtn.type = "button";
      resetBtn.title = "清掉设置重来";
      
      const statusEl = LP.el("span", "mp-set-status");
      statusEl.hidden = true;
      headRow.append(title, statusEl, resetBtn);

      box.append(headRow);
      panel.append(box);
      this.ui = { box, headRow, anchor, statusEl };

      anchor.addEventListener("click", (event) => {
        event.stopPropagation();
        this.toggle();
      });

      resetBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        LP.resetAll();
        
        if (LP.mods.playback && LP.mods.playback.applySettings) LP.mods.playback.applySettings();
        
        const keepId = String(LP.pref.get("playlist", "") || "");
        if (keepId && LP.mods.playlist && LP.mods.playlist.load) {
          LP.mods.playlist.load(keepId, { quiet: true });
        }
        this.status(LP.tip.resetDone, "ok");
      });

      if (LP.mods.capsule) LP.mods.capsule.beforeClose.push(() => this.hide());

      this._docAbort = this._docAbort || new AbortController();
      document.addEventListener("click", (event) => {
        if (!this.isOpen()) return;
        const t = event.target;
        if (box.contains(t) || anchor.contains(t)) return;
        this.close();
      }, { signal: this._docAbort.signal });

      return this;
    },

    destroy() {
      if (this._docAbort) {
        this._docAbort.abort();
        this._docAbort = null;
      }
      return this;
    },

    isOpen() {
      const box = this.ui.box;
      return box.classList.contains("is-open") && !box.classList.contains("is-closing");
    },

    toggle() {
      if (this.isOpen()) this.close();
      else this.open();
    },

    open() {
      const box = this.ui.box;
      clearTimeout(this._timer);
      box.classList.remove("is-closing");
      box.classList.add("is-open");
      this.paintOrigin();
      
      if (LP.recenterPicks) {
        window.setTimeout(LP.recenterPicks, 30);
        window.setTimeout(LP.recenterPicks, 220);
      }
      
      if (LP.mods.capsule) LP.mods.capsule.exclusive("settings");
    },

    close() {
      const box = this.ui.box;
      if (!this.isOpen()) return;
      
      box.classList.add("is-closing");
      clearTimeout(this._timer);
      this._timer = setTimeout(() => {
        box.classList.remove("is-open", "is-closing");
      }, CLOSE_WAIT);
    },

    status(text, kind) {
      
      if (!this.isOpen()) {
        if (LP.mods.toast) LP.mods.toast.show(text, kind);
        return;
      }
      const el = this.ui.statusEl;
      clearTimeout(this._statusTimer);
      el.textContent = text || "";
      el.classList.toggle("is-ok", kind === "ok");
      el.classList.toggle("is-bad", kind === "bad");
      el.hidden = !text;
      if (!text) return;
      this._statusTimer = setTimeout(() => { el.hidden = true; }, 2000);
    },

    hide() {
      const box = this.ui.box;
      clearTimeout(this._timer);
      box.classList.remove("is-open", "is-closing");
    },

    paintOrigin() {
      const a = this.ui.anchor.getBoundingClientRect();
      if (!a.width) return;
      const w = Math.min(300, window.innerWidth - 32);
      const panel = LP.mods.capsule.openRect();
      const left = panel.left + panel.width / 2 - w / 2;
      const x = ((a.left + a.width / 2) - left) / w * 100;
      this.ui.box.style.transformOrigin = Math.max(0, Math.min(100, x)).toFixed(1) + "% -6px";
    },
  };

  LP.mods.settings = settings;
}

{
  
  function hostLabel(text) {
    try {
      let t = String(text || "").trim();
      if (!/^https?:\/\//i.test(t)) t = "https://" + t;
      const host = new URL(t).hostname;
      const parts = host.split(".").filter(Boolean);
      return parts.length >= 2 ? parts[parts.length - 2] : (parts[0] || String(text).slice(0, 16));
    } catch (e) {
      return String(text).slice(0, 16);
    }
  }

  function pick(pairs, opts) {
    const o = opts || {};
    const cls = o.cls || "mp-src-btn";
    const placeholder = o.placeholder || "填地址或名字";

    const wrapCls = o.spread ? "mp-set-seg mp-set-seg-spread"
      : (o.tight ? "mp-set-seg"
      : (o.grid ? "mp-set-seg mp-set-seg-grid" : "mp-set-seg mp-set-seg-scroll"));
    const wrap = LP.el("span", wrapCls);
    const box = wrap;
    let current = "";
    let onPick = null;
    let onAdd = null;

    let hitNode = null;

    const scrollHit = () => {
      const hit = hitNode;
      if (!hit || !hit.isConnected) return true;
      if (!box.clientWidth) return false;
      const x = hit.offsetLeft - box.offsetLeft;
      const want = Math.max(0, x - 8);
      const max = Math.max(0, box.scrollWidth - box.clientWidth);
      const top = Math.min(max, want);
      if (Math.abs(box.scrollLeft - top) > 2) box.scrollLeft = top;
      return true;
    };

    const waitShow = () => {
      if (!window.ResizeObserver || box.__lvRO) return;
      box.__lvRO = new ResizeObserver(() => {
        if (box.clientWidth > 0 && scrollHit()) {
          box.__lvRO.disconnect();
          box.__lvRO = null;
        }
      });
      box.__lvRO.observe(box);
    };

    const paint = (value) => {
      current = value;
      let hit = null;
      Array.prototype.forEach.call(box.children, (node) => {
        const on = node.dataset.value === value;
        node.classList.toggle("is-on", on);
        if (on) hit = node;
      });
      
      if (!hit) {
        const first = Array.prototype.find.call(box.children, (node) => {
          const v = node.dataset.value;
          return v && v !== "__custom__";
        });
        if (first) {
          first.classList.add("is-on");
          current = first.dataset.value;
          hit = first;
        }
      }
      hitNode = hit;
      window.setTimeout(() => { if (!scrollHit()) waitShow(); }, 0);
    };

    const bindDelete = (item, value) => {
      LP.holdDelete(item, () => {
        item.remove();
        if (current === value) {
          
          const next = Array.prototype.find.call(box.children, (node) => {
            const v = node.dataset.value;
            return v && v !== "__custom__";
          });
          paint(next ? next.dataset.value : "");
        }
        if (onPick) onPick("__deleted__", item);
      });
    };

    const addItem = (value, label) => {
      const plus = box.querySelector('[data-value="__custom__"]');
      const item = LP.el("button", cls, label);
      item.type = "button";
      item.dataset.value = value;
      
      LP.tap(item, () => {
        
        if (item.dataset.deleted) { item.dataset.deleted = ""; return; }
        paint(value);
        if (onPick) onPick(value, item);
      });
      if (plus) box.insertBefore(item, plus);
      else box.append(item);
      paint(value);
      
      bindDelete(item, value);
      return item;
    };

    const mkItem = (value, label) => {
      if (value === "__custom__") {
        
        const item = LP.el("button", "mp-set-step", "+");
        item.type = "button";
        item.dataset.value = value;
        item.title = "添加一项";
        
        item.addEventListener("pointerdown", (event) => event.preventDefault());
        let shutInput = null;   
        const backToPlus = () => {
          shutInput = null;
          item.textContent = "+";
          item.classList.remove("is-on");
        };
        LP.tap(item, () => {
          if (shutInput) { shutInput(); return; }
          item.textContent = "−";
          item.classList.add("is-on");
          
          const hint = typeof placeholder === "function" ? String(placeholder()) : placeholder;
          shutInput = LP.inlineInput(wrap, item, hint, (text) => {
            const added = addItem(text, text.indexOf("://") >= 0 ? hostLabel(text) : text);
            if (onAdd) onAdd(text, added);
          }, backToPlus);
        });
        wrap.append(item);
        return item;
      }
      const item = LP.el("button", cls, label);
      item.type = "button";
      item.dataset.value = value;
      item.dataset.preset = "1";   
      LP.tap(item, () => {
        paint(value);
        if (onPick) onPick(value, item);
      });
      
      const tail = wrap.querySelector('[data-value="__custom__"]');
      if (tail) wrap.insertBefore(item, tail);
      else wrap.append(item);
      return item;
    };

    pairs.forEach(([value, label]) => mkItem(value, label));
    
    if (o.add) mkItem("__custom__", "+");
    
    const firstReal = pairs.find(([value]) => value !== "__custom__");
    paint(firstReal ? firstReal[0] : "");

    const api = {
      node: wrap,
      get value() { return current; },
      set value(v) { paint(v); },
      add: addItem,
      
      recenter() {
        let hit = null;
        Array.prototype.forEach.call(box.children, (node) => {
          if (node.dataset.value === current) hit = node;
        });
        if (hit) hitNode = hit;
        return scrollHit();
      },
      
      reset(list) {
        const keep = current;
        wrap.replaceChildren();
        const rows = (list || []).slice();
        if (o.add && !rows.some(([value]) => value === "__custom__")) rows.push(["__custom__", "+"]);
        
        const preset = (o.preset ? o.preset() : null) || [];
        const presetVals = preset.map((r) => String(r[0]));
        rows.forEach(([value, label]) => {
          const item = mkItem(value, label);
          if (value !== "__custom__" && presetVals.indexOf(String(value)) < 0) bindDelete(item, value);
        });
        const has = Array.prototype.some.call(wrap.children, (node) => node.dataset.value === keep);
        const firstReal = rows.find(([value]) => value !== "__custom__");
        paint(has ? keep : (firstReal ? firstReal[0] : ""));
      },
      
      prune(keep) {
        Array.prototype.slice.call(wrap.children).forEach((node) => {
          const v = node.dataset.value;
          if (!v || v === "__custom__" || node.dataset.preset) return;
          if (keep.indexOf(v) >= 0) return;
          node.remove();
        });
        if (keep.indexOf(current) < 0) paint("");
      },
      set onPick(fn) { onPick = fn; },
      set onAdd(fn) { onAdd = fn; },
    };
    allPicks.push(api);
    return api;
  }

  let BASES = [];
  let ONLINE_BASES = [];

  function fromConfig() {
    const list = (LP.sources ? LP.sources.get().apis : []) || [];
    const all = list
      .filter((x) => x && x.url)
      .map((x) => [String(x.url), String(x.name || x.url)]);
    const online = list
      .filter((x) => x && x.url && x.search === true)
      .map((x) => [String(x.url), String(x.name || x.url)]);
    return { all, online: online.length ? online : all };
  }

  function keyOf(rows) {
    return rows.map((r) => r[0]).join("|");
  }

  const picks = {
    ui: null,

    mount(body) {
      const conf = fromConfig();
      BASES = conf.all;
      ONLINE_BASES = conf.online;

      const opt = pickerRow({
        key: "meting",
        customKey: "meting-custom",
        name: "接口",
        preset: () => fromConfig().all,
        placeholder: "填接口地址",
        onPick: (value) => {
          this.leaveOnline();
          this.tryIt(value);
        },
      });
      body.append(opt.node);
      this.ui = { row: opt.node, sel: opt, opt };
      
      LP.onReset(() => { window.setTimeout(() => { opt.refresh(); }, 0); });

      const mountedKey = keyOf(conf.all);
      if (LP.sources && LP.sources.ready) {
        LP.sources.ready.then(() => {
          const next = fromConfig();
          if (keyOf(next.all) === mountedKey) return;
          BASES = next.all;
          ONLINE_BASES = next.online;
          opt.paint();
        }).catch(() => {});
      }
      return this;
    },

    leaveOnline() {
      
    },

    tryIt(base) {
      if (!LP.api || !base) return;
      const pl = LP.mods.playlist;
      const id = String((pl && pl.id) || LP.pref.get("playlist", "") || "").trim();
      const say = (t, kind) => { if (LP.mods.toast) LP.mods.toast.show(t, kind); };
      
      if (!id) return;
      const server = (LP.mods.serverRow && LP.mods.serverRow.value()) || "netease";
      LP.api.playlist(id, { base, server }).then((items) => {
        say(LP.tip.baseOk(items.length), "ok");
        
        if (pl) pl.use(items, true);
        
        const pb = LP.mods.playback;
        if (pb && pb.queueSource === "local" && pb.queue.length && pb.rekeyQueue) {
          pb.rekeyQueue(items);
        }
      }).catch((e) => {
        say(LP.tip.reason(e), "bad");
      });
    },

    value() { return this.ui.sel.value; },
  };

  Object.defineProperty(picks, "BASES", { get: function () { return BASES; } });
  Object.defineProperty(picks, "ONLINE_BASES", { get: function () { return ONLINE_BASES; } });

  function pickerRow(o) {
    const wrap = LP.el("div", "mp-set-row mp-pick-row");
    const name = LP.el("span", "mp-set-name", o.name || "");
    
    const body = LP.el("span", "mp-pick-line");
    const cur = document.createElement("button");
    cur.type = "button";
    cur.className = "mp-src-btn mp-pick-cur";
    const panel = LP.el("div", "mp-pick-panel");
    panel.hidden = true;
    const listBox = LP.el("div", "mp-pick-list");
    
    if (o.grid) listBox.classList.add("is-grid");
    const input = document.createElement("input");
    input.type = "url";
    input.className = "mp-set-input mp-pick-input";
    input.placeholder = o.placeholder || "";
    input.autocomplete = "off";
    input.spellcheck = false;
    
    input.enterKeyHint = "done";
    input.setAttribute("enterkeyhint", "done");
    const save = document.createElement("button");
    save.type = "button";
    
    save.className = "mp-src-btn mp-pick-save";
    save.textContent = "保存";
    body.append(cur, input, save);
    panel.append(listBox);
    wrap.append(name, body, panel);

    let value = String(o.value ? o.value() : (LP.pref.get(o.key, "") || ""));
    const custom = () => {
      const raw = LP.pref.get(o.customKey, null);
      
      const list = (Array.isArray(raw) ? raw : [])
        .map((r) => (Array.isArray(r) ? [String(r[0] || ""), String(r[1] || r[0] || "")] : [String(r || ""), String(r || "")]))
        .filter((r) => r[0]);
      
      const preset = (o.preset && o.preset()) || [];
      return list.filter((r) => !preset.some((p) => String(p[0]) === String(r[0])));
    };
    const remember = (list) => LP.pref.set(o.customKey, list);

    const allItems = () => {
      const base = ((o.preset && o.preset()) || []).map((r) => [String(r[0]), String(r[1] || r[0])]);
      custom().forEach(([v, l]) => {
        if (!base.some((b) => b[0] === String(v))) base.push([String(v), String(l || v)]);
      });
      
      if (value && !base.some((b) => b[0] === String(value))) base.push([String(value), String(value)]);
      return base;
    };
    const labelOf = (v) => {
      const hit = allItems().find((r) => r[0] === String(v));
      return hit ? hit[1] : String(v || "");
    };

    const paintCur = () => {
      const label = labelOf(value);
      cur.textContent = label || (o.emptyLabel || "选一个");
      
      cur.classList.toggle("is-on", !!String(value || ""));
      
      if (o.placeholder) {
        input.placeholder = typeof o.placeholder === "function"
          ? String(o.placeholder(label, String(value || "")) || "")
          : String(o.placeholder);
      }
    };
    
    const isCustom = (v) => {
      
      if (((o.preset && o.preset()) || []).some((r) => String(r[0]) === String(v))) return false;
      return custom().some((r) => String(r[0]) === String(v));
    };

    const deleteValue = (v) => {
      const rest = custom().filter((r) => String(r[0]) !== String(v));
      remember(rest);
      if (String(value) === String(v)) {
        const first = ((o.preset && o.preset()) || []).concat(rest)[0];
        value = first ? String(first[0]) : "";
        LP.pref.set(o.key, value);
        LP.notify(o.key);
        paintCur();
      }
      paintPanel();
      
      if (!allItems().length) {
        panel.hidden = true;
        if (o.onPick) o.onPick("__deleted__");
      }
    };

    const paintPanel = () => {
      listBox.textContent = "";
      const frag = document.createDocumentFragment();
      allItems().forEach(([v, l]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mp-src-btn";
        b.dataset.value = v;
        b.textContent = l;
        if (String(v) === String(value)) b.classList.add("is-on");
        LP.tap(b, (event) => { event.stopPropagation(); pick(v); });
        
        if (isCustom(v)) {
          LP.holdDelete(b, () => deleteValue(v));
        }
        frag.append(b);
      });
      listBox.append(frag);
    };

    const pick = (v) => {
      value = String(v);
      LP.pref.set(o.key, value);
      LP.notify(o.key);
      paintCur();
      
      window.setTimeout(() => { panel.hidden = true; }, 60);
      if (o.onPick) o.onPick(value);
    };

    LP.holdDelete(cur, () => {
      if (!isCustom(value)) return;
      deleteValue(value);
    });

    LP.tap(cur, (event) => {
      event.stopPropagation();
      
      if (!allItems().length) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        paintPanel();
        input.value = "";
      }
    });

    const commit = () => {
      let text = String(input.value || "").trim();
      if (!text) return;
      
      if (o.parse) text = String(o.parse(text) || "").trim();
      if (!text) return;
      if (o.valid && !o.valid(text)) {
        if (LP.mods.settings) LP.mods.settings.status(o.badText || "格式不对", "bad");
        return;
      }
      const list = custom().filter((r) => String(r[0]) !== text);
      list.push([text, /^https?:\/\//i.test(text) ? hostLabel(text) : text]);
      remember(list);
      input.value = "";
      
      pick(text);
    };

    input.addEventListener("change", () => {
      if (String(input.value || "").trim()) commit();
    });

    LP.tap(save, (event) => {
      event.stopPropagation();
      commit();
    });

    LP.watch(o.key, () => {
      value = String(LP.pref.get(o.key, "") || "");
      paintCur();
    });

    paintCur();
    return {
      node: wrap,
      panel,
      paint() { paintCur(); if (!panel.hidden) paintPanel(); },
      
      refresh() {
        value = String(o.value ? o.value() : (LP.pref.get(o.key, "") || ""));
        paintCur();
        if (!panel.hidden) paintPanel();
      },
      get value() { return value; },
      set value(v) { value = String(v || ""); paintCur(); },
    };
  }

  const allPicks = [];
  LP.recenterPicks = function () {
    allPicks.forEach(function (one) {
      try { one.recenter(); } catch (e) {  }
    });
  };

  LP.pick = pick;
  LP.pickerRow = pickerRow;
  LP.mods.picks = picks;
}

{
  let SOURCES = [];

  function fromConfig() {
    const list = (LP.sources ? LP.sources.get().servers : []) || [];
    return list
      .filter((x) => x && x.id)
      .map((x) => [String(x.id), String(x.name || x.id)]);
  }

  function keyOf(rows) {
    return rows.map((r) => r[0]).join("|");
  }

  const serverRow = {
    ui: null,

    mount(body) {
      SOURCES = fromConfig();

      const opt = LP.pickerRow({
        key: "server",
        customKey: "custom-servers",
        name: "音源",
        preset: () => fromConfig(),
        
        placeholder: (name, id) => id || "",
        onPick: () => {

        },
      });
      body.append(opt.node);
      this.ui = { row: opt.node, sel: opt, opt };
      LP.onReset(() => { window.setTimeout(() => { opt.refresh(); }, 0); });

      const mountedKey = keyOf(SOURCES);
      if (LP.sources && LP.sources.ready) {
        LP.sources.ready.then(() => {
          const next = fromConfig();
          if (keyOf(next) === mountedKey) return;
          SOURCES = next;
          opt.paint();
        }).catch(() => {});
      }
      return this;
    },

    value() { return this.ui.sel.value; },
  };

  Object.defineProperty(serverRow, "SOURCES", { get: function () { return SOURCES; } });
  LP.mods.serverRow = serverRow;
}

{
  const ID_SHAPE = /^\d{3,}$/;

  function parseId(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (/^\d+$/.test(raw)) return raw;
    const query = raw.match(/[#?&]id=(\d+)/);
    if (query) return query[1];
    const path = raw.match(/\/(?:playlist|album|song|disst|playlist_detail|album_detail)\/(\d+)/)
      || raw.match(/\/(?:special|album)\/single\/(\d+)/);
    if (path) return path[1];
    return raw;
  }

  const listRow = {
    ui: null,

    mount(body) {
      const opt = LP.pickerRow({
        key: "playlist",
        customKey: "lists",       
        name: "歌单",
        preset: () => [],          
        grid: true,                
        parse: parseId,
        valid: (id) => ID_SHAPE.test(id),
        badText: LP.tip.playlistBadId,
        placeholder: "链接或ID",
        emptyLabel: "没有",
        onPick: (value) => {
          
          if (value === "__deleted__") {
            
            const now = this.value();
            if (now) this.use(now);
            else {
              if (LP.mods.list) LP.mods.list.setData([], -1);
              LP.pref.set("playlist", "");
            }
            return;
          }
          this.use(value);
        },
      });
      body.append(opt.node);
      this.ui = { row: opt.node, sel: opt, opt };
      
      LP.onReset(() => { window.setTimeout(() => { opt.refresh(); }, 0); });
      return this;
    },

    use(id) {
      const target = String(id || "").trim();
      if (!target || !LP.mods.playlist) return;
      LP.mods.playlist.load(target).then((ok) => {
        if (!ok) return;
        if (LP.mods.online && LP.mods.online.on) LP.mods.online.leave({ quiet: true });
      }).catch(() => {});
    },

    value() { return this.ui.sel.value; },
  };

  LP.mods.listRow = listRow;
}

{
  const OPTIONS = [
    ["metadata", "只读头"],
    ["none", "不预载"],
    ["auto", "全预载"],
  ];

  const preloadRow = {
    ui: null,
    value: "metadata",

    mount(body) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "预加载"));

      const sel = LP.pick(OPTIONS, { spread: true });
      row.append(sel.node);
      body.append(row);
      this.ui = { row, sel };

      sel.onPick = (v) => {
        this.value = v;
        LP.pref.set("preload", v);
      };
      LP.onReset(() => { LP.pref.clear("preload"); this.apply(); });
      this.apply();
      return this;
    },

    apply() {
      const saved = String(LP.pref.get("preload", "metadata"));
      const known = OPTIONS.some(([value]) => value === saved);
      this.value = known ? saved : "metadata";
      this.ui.sel.value = this.value;
    },
  };

  LP.mods.preloadRow = preloadRow;
}

{
  
  const OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];
  const DEFAULT = 1;

  function nearestIndex(v) {
    const n = Number(v);
    if (!isFinite(n) || n <= 0) return OPTIONS.indexOf(DEFAULT);
    let best = 0;
    for (let i = 1; i < OPTIONS.length; i += 1) {
      if (Math.abs(OPTIONS[i] - n) < Math.abs(OPTIONS[best] - n)) best = i;
    }
    return best;
  }

  function paintSpeed(row) {
    const ui = row.ui;
    if (!ui) return;
    const idx = Math.max(0, Math.min(OPTIONS.length - 1, Number(row._idx) || 0));
    ui.range.style.setProperty("--fill", (idx / (OPTIONS.length - 1)) * 100 + "%");
    ui.range.style.setProperty("--dots", String(OPTIONS.length - 1));
    ui.pct.textContent = OPTIONS[idx].toFixed(2);
  }

  const speedRow = {
    ui: null,
    value: DEFAULT,
    _idx: 1,

    mount(body) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "倍速"));

      const wrap = LP.el("span", "mp-set-vol");
      const pct = LP.el("span", "mp-set-pct");
      pct.title = "点一下恢复 1.00";

      const range = document.createElement("input");
      range.type = "range";
      range.className = "mp-set-range mp-set-range-dots";
      range.min = "0";
      range.max = String(OPTIONS.length - 1);
      range.step = "1";
      
      this._idx = Math.max(0, OPTIONS.indexOf(DEFAULT));
      range.value = String(this._idx);

      wrap.append(pct, range);
      row.append(wrap);
      body.append(row);
      this.ui = { row, wrap, pct, range };

      const paint = () => paintSpeed(this);

      pct.addEventListener("click", (event) => {
        event.stopPropagation();
        this._idx = OPTIONS.indexOf(DEFAULT);
        this.value = DEFAULT;
        this.ui.range.value = String(this._idx);
        LP.pref.set("speed", DEFAULT);
        if (LP.mods.playback) LP.mods.playback.applySettings();
        paint();
      });

      const syncRange = () => {
        this._idx = Math.max(0, Math.min(OPTIONS.length - 1, Math.round(Number(range.value) || 0)));
        this.value = OPTIONS[this._idx];
        if (LP.mods.playback) LP.mods.playback.applySettings();
        paint();
      };
      range.addEventListener("input", syncRange);
      range.addEventListener("change", () => {
        syncRange();
        LP.pref.set("speed", this.value);
      });

      LP.onReset(() => { LP.pref.clear("speed"); this.apply(); });
      this.apply();
      return this;
    },

    apply() {
      this._idx = nearestIndex(LP.pref.get("speed", DEFAULT));
      this.value = OPTIONS[this._idx];
      this.ui.range.value = String(this._idx);
      paintSpeed(this);
    },
  };

  LP.mods.speedRow = speedRow;
}

{
  
  function paintVolume(row) {
    const ui = row.ui;
    if (!ui) return;
    const n = Math.round(row.value * 100);
    ui.range.style.setProperty("--fill", n + "%");
    ui.pct.textContent = row.muted ? "静音" : n + "%";
    ui.pct.classList.toggle("is-muted", row.muted);
  }

  const DEFAULT_VOLUME = 0.6;

  const volumeRow = {
    ui: null,
    value: DEFAULT_VOLUME,
    muted: false,
    _saveTimer: null,      

    mount(body) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "音量"));

      const wrap = LP.el("span", "mp-set-vol");
      const pct = LP.el("span", "mp-set-pct");
      pct.title = "点一下静音";

      const range = document.createElement("input");
      range.type = "range";
      range.className = "mp-set-range";
      range.min = "0";
      range.max = "1";
      range.step = "0.01";
      range.value = String(this.value);

      wrap.append(pct, range);
      row.append(wrap);
      body.append(row);
      this.ui = { row, wrap, pct, range };

      const paint = () => paintVolume(this);

      pct.addEventListener("click", (event) => {
        event.stopPropagation();
        this.muted = !this.muted;
        if (LP.mods.playback) LP.mods.playback.applySettings();
        paint();
        LP.pref.set("muted", this.muted);
      });

      const syncRange = () => {
        this.value = Math.max(0, Math.min(1, Number(range.value) || 0));
        if (this.muted && this.value > 0) this.muted = false;
        
        if (LP.mods.playback) LP.mods.playback.applySettings();
        paint();
      };
      range.addEventListener("input", syncRange);
      range.addEventListener("change", () => {
        syncRange();
        if (LP.mods.playback) LP.mods.playback.applySettings();
        LP.pref.set("volume", this.value);
        
        if (!this.muted) LP.pref.set("muted", false);
      });

      LP.onReset(() => {
        LP.pref.clear("volume");
        LP.pref.clear("muted");
        this.apply();
      });
      this.apply();
      return this;
    },

    setVolume(v) {
      const next = Math.max(0, Math.min(1, Number(v) || 0));
      this.value = next;
      
      if (next > 0 && this.muted) {
        this.muted = false;
        LP.pref.set("muted", false);
      }
      this.ui.range.value = String(next);
      if (LP.mods.playback) LP.mods.playback.applySettings();
      paintVolume(this);
      clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => LP.pref.set("volume", this.value), 120);
    },

    apply() {
      const saved = Number(LP.pref.get("volume", DEFAULT_VOLUME));
      this.value = isFinite(saved) ? Math.max(0, Math.min(1, saved)) : DEFAULT_VOLUME;
      this.muted = !!LP.pref.get("muted", false);
      this.ui.range.value = String(this.value);
      paintVolume(this);
    },
  };

  LP.mods.volumeRow = volumeRow;
}

{
  
  const DOTS = ["__default__", "#c9765e", "#a05a4a", "#b78a8a", "#8a7bb0", "#5a7fb0", "#5a9a8a", "#6b6b6b"];

  const themeRow = {
    ui: null,
    value: "__default__",

    mount(body) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "主题色"));
      const wrap = LP.el("span", "mp-set-dots");

      const dots = DOTS.map((color) => {
        const dot = LP.el("button", "mp-set-dot");
        dot.type = "button";
        dot.dataset.color = color;
        
        dot.style.background = color === "__default__"
          ? "linear-gradient(140deg, #b08a5a 50%, #3a3844 50%)"
          : color;
        dot.title = color === "__default__" ? "默认（跟昼夜走）" : color;
        dot.addEventListener("click", (event) => {
          event.stopPropagation();
          this.closeWheel();
          this.setColor(color);
          LP.pref.set("theme", color);
        });
        wrap.append(dot);
        return dot;
      });

      const custom = LP.el("button", "mp-set-dot mp-set-dot-custom");
      custom.type = "button";
      custom.title = "自定义颜色";
      wrap.append(custom);

      const wheel = LP.el("div", "mp-set-wheel");
      const hue = document.createElement("input");
      hue.type = "range"; hue.min = "0"; hue.max = "360"; hue.step = "1"; hue.value = "30";
      hue.className = "mp-set-slider mp-set-hue";
      const lum = document.createElement("input");
      lum.type = "range"; lum.min = "25"; lum.max = "80"; lum.step = "1"; lum.value = "55";
      lum.className = "mp-set-slider mp-set-lum";
      wheel.append(hue, lum);

      custom.addEventListener("click", (event) => {
        event.stopPropagation();
        if (wheel.classList.contains("is-open")) this.closeWheel();
        else this.openWheel();
      });
      hue.addEventListener("input", () => this.paintWheel());
      lum.addEventListener("input", () => this.paintWheel());

      row.append(wrap);
      body.append(row, wheel);
      this.ui = { row, wrap, dots, custom, wheel, hue, lum };

      LP.onReset(() => { LP.pref.clear("theme"); this.apply(); });
      this.apply();
      return this;
    },

    apply() {
      this.setColor(String(LP.pref.get("theme", "__default__") || "__default__"));
    },

    wheelColor() {
      return "hsl(" + Number(this.ui.hue.value) + " 62% " + Number(this.ui.lum.value) + "%)";
    },

    openWheel() {
      const color = String(this.value || "");
      const hit = /^hsl\((\d+)\s+(\d+)%\s+(\d+)%\)$/.exec(color);
      if (hit) {
        this.ui.hue.value = hit[1];
        this.ui.lum.value = hit[3];
      }
      this.ui.wheel.classList.add("is-open");
      this.ui.custom.classList.add("is-on");
    },

    closeWheel() {
      this.ui.wheel.classList.remove("is-open");
      if (this.ui.dots.some((dot) => dot.dataset.color === this.value)) {
        this.ui.custom.classList.remove("is-on");
      }
    },

    paintWheel() {
      const color = this.wheelColor();
      this.setColor(color);
      clearTimeout(this._wheelTimer);
      this._wheelTimer = setTimeout(() => LP.pref.set("theme", color), 100);
    },

    setColor(color) {
      this.value = color;
      const root = LP.rootEl();
      
      if (color === "__default__") root.style.removeProperty("--mp-theme");
      else root.style.setProperty("--mp-theme", color);
      this.paint();
    },

    paint() {
      const isPreset = this.ui.dots.some((dot) => dot.dataset.color === this.value);
      this.ui.dots.forEach((dot) => {
        dot.classList.toggle("is-on", dot.dataset.color === this.value);
      });
      
      this.ui.custom.classList.toggle("is-on", !isPreset || this.ui.wheel.classList.contains("is-open"));
      this.ui.custom.style.background = isPreset ? "" : this.value;
    },
  };

  LP.mods.themeRow = themeRow;
}

{
  const OPTIONS = [["", "关闭"], ["30", "30"], ["60", "60"], ["song", "放完"]];
  const MIN_MINUTES = 1;
  const MAX_MINUTES = 600;

  const sleepRow = {
    ui: null,
    value: "",        
    _timer: null,

    mount(body) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "睡眠定时"));

      const wrap = LP.el("span", "mp-set-sleep");
      const sel = LP.pick(OPTIONS, { tight: true });

      const input = document.createElement("input");
      input.type = "number";
      input.min = String(MIN_MINUTES);
      input.max = String(MAX_MINUTES);
      input.className = "mp-set-sleep-input";
      input.placeholder = "分钟";
      
      input.enterKeyHint = "done";
      input.setAttribute("enterkeyhint", "done");

      wrap.append(sel.node, input);
      row.append(wrap);
      body.append(row);
      this.ui = { row, wrap, sel, input };

      sel.onPick = (v) => {
        input.value = "";
        input.classList.remove("is-on");
        this.set(v);
      };

      const commit = () => {
        const raw = String(input.value || "").trim();
        input.blur();
        
        if (!raw || !Number(raw)) {
          input.value = "";
          this.set("");
          return;
        }
        const mins = Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(Number(raw))));
        input.value = String(mins);
        this.set(String(mins));
      };
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") { event.preventDefault(); commit(); }
        else if (event.key === "Escape") input.blur();
      });
      input.addEventListener("change", commit);

      LP.onReset(() => { this.set(""); });
      this.apply();
      return this;
    },

    set(value) {
      const next = String(value || "");
      
      if (next === this.value && this._timer) return;
      this.value = next;
      this.paint();
      this.applyTimer();
    },

    applyTimer() {
      clearTimeout(this._timer);
      this._timer = null;
      const mins = Number(this.value);
      if (!(mins > 0)) return;               
      this._timer = setTimeout(() => {
        this._timer = null;
        this.finish();
      }, mins * 60000);
    },

    finish(reason) {
      const p = LP.mods.playback;
      if (p) {
        this.hold();
        this.setIntent(p);
        if (p.audio && !p.audio.paused) p.audio.pause();
      }
      if (LP.mods.settings) {
        LP.mods.settings.status(reason === "song" ? LP.tip.sleepSong : LP.tip.sleepTimer, "ok");
      }
      this.value = "";
      this.paint();
    },

    hold() {
      if (LP.mods.playback) LP.mods.playback.sleepHold = true;
    },

    setIntent(p) {
      if (p.setIntent) p.setIntent("pause");
    },

    wantsStopAtEnd() {
      return this.value === "song";
    },

    apply() {
      this.value = "";
      this.paint();
      this.applyTimer();
    },

    paint() {
      const ui = this.ui;
      const saved = this.value;
      const isNumber = saved !== "" && saved !== "song" && Number(saved) > 0;
      ui.input.value = isNumber ? saved : "";
      ui.input.classList.toggle("is-on", isNumber);
      const want = isNumber ? null : saved;
      Array.prototype.forEach.call(ui.sel.node.children, (node) => {
        node.classList.toggle("is-on", want !== null && String(node.dataset.value) === want);
      });
    },
  };

  LP.mods.sleepRow = sleepRow;
}

{
  const switches = {
    ui: null,

    mount(body) {
      const grid = LP.el("div", "mp-set-grid");
      const mkSwitch = (name, onChange) => {
        
        const row = LP.el("label", "mp-set-row");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.className = "mp-set-switch";
        input.addEventListener("change", () => {
          onChange(input.checked);
        });
        row.append(LP.el("span", "mp-set-name", name), input);
        grid.append(row);
        return { row, input };
      };

      const autoplay = mkSwitch("自动播放", (on) => LP.pref.set("autoplay", on));

      const stay = mkSwitch("强制展开", (on) => {
        LP.pref.set("stayOpen", on);
        const cap = LP.mods.capsule;
        if (!cap) return;
        cap.stayOpen = on;
        
        if (on && !cap.isOpen()) cap.open();
      });

      const two = mkSwitch("双行歌词", (on) => {
        LP.pref.set("lrcTwo", on);
        if (LP.mods.lyrics) LP.mods.lyrics.paint(true);
      });

      const full = mkSwitch("全屏歌词", (on) => {
        LP.pref.set("fullLrc", on);
        if (LP.mods.lyrics) LP.mods.lyrics.setFullLrc(on);
      });

      const left = mkSwitch("靠左显示", (on) => {
        LP.pref.set("corner", on ? "tl" : "tr");
        LP.rootEl().classList.toggle("is-tl", on);
      });

      const keys = mkSwitch("快捷键盘", (on) => {
        if (LP.mods.keys) LP.mods.keys.set(on);
      });

      body.append(grid);
      this.ui = { grid, autoplay, stay, left, two, full, keys };

      LP.onReset(() => {
        LP.pref.clear("autoplay");
        LP.pref.clear("stayOpen");
        LP.pref.clear("corner");
        LP.pref.clear("lrcTwo");
        LP.pref.clear("fullLrc");
        LP.pref.clear("keys");
        this.apply();
      });
      this.apply();
      return this;
    },

    apply() {
      const autoplay = LP.pref.get("autoplay", false) === true;   
      const stay = !!LP.pref.get("stayOpen", false);
      const tl = String(LP.pref.get("corner", "tr")) === "tl";

      this.ui.autoplay.input.checked = autoplay;
      this.ui.stay.input.checked = stay;
      this.ui.left.input.checked = tl;
      this.ui.two.input.checked = LP.pref.get("lrcTwo", true) !== false;
      this.ui.full.input.checked = LP.pref.get("fullLrc", true) !== false;
      this.ui.keys.input.checked = LP.pref.get("keys", true) !== false;

      if (LP.mods.capsule) LP.mods.capsule.stayOpen = stay;
      LP.rootEl().classList.toggle("is-tl", tl);

      const two = LP.pref.get("lrcTwo", true) !== false;
      const full = LP.pref.get("fullLrc", true) !== false;
      const keys = LP.pref.get("keys", true) !== false;
      if (LP.mods.keys) LP.mods.keys.set(keys, false);
      if (LP.mods.lyrics) {
        LP.mods.lyrics.setFullLrc(full, false);
        LP.mods.lyrics.paint(true);
      }
    },
  };

  LP.mods.switches = switches;
}

{
  const CLOSE_WAIT = 200;
  const MAG = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>';

  function keyOf(item) {
    return LP.api && LP.api.trackKey ? LP.api.trackKey(item) : "";
  }

  const list = {
    ui: null,
    items: [],        
    current: -1,      

    view: {
      mode: "local",     
      scope: "all",      
      query: "",         
      playMode: "",      
      
      fromSearch: false,
    },

    _kept: null,           

    onSearch: null,   

    playingUrl: "",   
    
    playingKey: "",
    _rows: [],        
    _timer: null,
    _typing: null,

    isOnline() { return this.view.mode === "online"; },

    paintOnlineBar() {
      if (!this.ui || !this.ui.slot) return;
      this.ui.slot.hidden = !(this.isOnline() && !this.isFav());
    },
    isFav() { return this.view.scope === "fav"; },

    apply(next) {
      const wasMode = this.view.mode;
      Object.assign(this.view, next || {});
      
      if (this.view.mode !== wasMode) this.view.fromSearch = false;
      this._kept = null;        
      this.paintStar();
      this.paintOnlineBar();
      this.paint();
      
      if (this.ui.body) this.ui.body.scrollTop = 0;
      if (this.isOpen()) this.scheduleScrollToCurrent();
      return this;
    },

    exitFav() {
      if (this.view.scope !== "fav") return this;
      this.view.scope = "all";
      this._kept = null;
      this.paintOnlineBar();
      this.paintStar();
      return this;
    },

    showOnlineFav() {
      const fav = LP.mods.fav;
      const items = fav ? fav.onlineItems() : [];
      if (!items.length) return false;
      
      this.apply({ scope: "fav" });
      this.setData(items, -1);
      return true;
    },

    mount(panel, anchor) {
      const box = LP.el("div", "mp-card mp-list");

      const bar = LP.el("div", "mp-list-search");
      const modeBtn = LP.el("button", "mp-search-mode");
      modeBtn.type = "button";
      modeBtn.innerHTML = MAG;
      modeBtn.title = "在线搜索（现在是本地筛）";

      const field = LP.el("span", "mp-search-box");
      const search = document.createElement("input");
      
      search.type = "text";
      search.className = "mp-search-input";
      search.placeholder = "搜歌名或歌手";
      search.enterKeyHint = "search";
      const count = LP.el("span", "mp-list-label");
      field.append(search, count);

      const star = LP.el("button", "mp-star", "★");
      star.type = "button";
      star.title = "只看收藏";
      bar.append(modeBtn, field, star);

      const slot = LP.el("div", "mp-online-panel");
      slot.hidden = true;

      const body = LP.el("div", "mp-list-body");
      box.append(bar, slot, body);
      panel.append(box);
      this.ui = { box, bar, slot, modeBtn, search, count, star, body, anchor };

      this.bindEvents();

      if (LP.pref.get("listOpen", false)) {
        box.classList.add("is-open");
        this.paintButton(true);
        
        window.setTimeout(() => this.scheduleScrollToCurrent(), 120);
      }
      this.applyHeight();
      
      this.view.scope = "all";
      this.paintStar();
      
      if (LP.mods.capsule) {
        LP.mods.capsule.afterOpen.push(() => {
          if (!this.isOpen()) return;
          
          this.paintOrigin();
          this.scheduleScrollToCurrent();
        });
        LP.mods.capsule.beforeClose.push(() => { clearTimeout(this._scrollTimer); });
      }
      
      LP.onReset(() => { this.apply({ scope: "all" }); });
      return this;
    },

    visibleItems() {
      return this.rowsOf().map((r) => r.item);
    },

    mountHeightRow(box) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "列表高度"));
      const input = document.createElement("input");
      input.type = "text";
      input.className = "mp-set-input";
      input.placeholder = "300px / 60vh";
      input.autocomplete = "off";
      input.enterKeyHint = "done";
      input.setAttribute("enterkeyhint", "done");
      input.value = String(LP.pref.get("listMaxHeight", "") || "");
      input.addEventListener("change", () => {
        const text = String(input.value || "").trim();
        if (text) LP.pref.set("listMaxHeight", text);
        else LP.pref.clear("listMaxHeight");
        this.applyHeight();
      });
      const reset = LP.el("button", "mp-src-btn", "恢复默认");
      reset.type = "button";
      reset.addEventListener("click", (event) => {
        event.stopPropagation();
        LP.pref.clear("listMaxHeight");
        input.value = "";
        this.applyHeight();
      });
      row.append(input, reset);
      box.append(row);
    },

    mountSourcesRow(box) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "配置源"));
      const input = document.createElement("input");
      input.type = "url";
      input.className = "mp-set-input";
      input.autocomplete = "off";
      input.enterKeyHint = "done";
      input.setAttribute("enterkeyhint", "done");
      input.placeholder = "源配置接口链接";
      input.value = String(LP.pref.get("sourcesUrl", "") || "");
      
      input.dataset.enterReload = "1";
      
      const save = (reload) => {
        const text = String(input.value || "").trim();
        const old = String(LP.pref.get("sourcesUrl", "") || "");
        if (text === old) return;
        if (text) LP.pref.set("sourcesUrl", text);
        else LP.pref.clear("sourcesUrl");
        if (!reload) return;
        if (LP.mods.settings) LP.mods.settings.status("配置源已存，正在重新加载…", "ok");
        window.setTimeout(() => { try { location.reload(); } catch (e) {  } }, 400);
      };
      input.addEventListener("change", () => save(true));
      input.addEventListener("blur", () => save(true));
      window.addEventListener("pagehide", () => save(false));
      row.append(input);
      box.append(row);
    },

    applyHeight() {
      const box = this.ui && this.ui.box;
      if (!box) return;
      const raw = String(LP.pref.get("listMaxHeight", "") || "").trim();
      box.style.height = raw ? (/^\d+(\.\d+)?$/.test(raw) ? raw + "px" : raw) : "";
    },

    bindEvents() {
      const { modeBtn, search, star } = this.ui;

      const fire = (now) => {
        clearTimeout(this._typing);
        const text = search.value.trim();
        this.view.query = text;
        this.paintStar();
        const run = () => {
          if (!this.isOnline()) { this.paint(); return; }
          if (this.onSearch) this.onSearch(text);
        };
        if (now || !this.isOnline()) run();
        else this._typing = setTimeout(run, 200);
      };
      search.addEventListener("input", () => fire(false));
      search.addEventListener("keydown", (event) => {
        if (event.key === "Enter") { event.preventDefault(); search.blur(); fire(true); }
        else if (event.key === "Escape") search.blur();
      });
      
      search.addEventListener("click", (event) => event.stopPropagation());

      LP.tap(modeBtn, (event) => {
        event.stopPropagation();
        if (this.onMode) this.onMode();
      });

      LP.tap(star, (event) => {
        event.stopPropagation();
        
        if (search.value.trim()) {
          clearTimeout(this._typing);
          this._typing = null;
          search.value = "";
          this.view.query = "";
          this.paintStar();
          if (this.isOnline()) {
            if (this.onSearch) this.onSearch("");
          } else {
            this.paint();
          }
          return;
        }
        const fav = LP.mods.fav;
        if (this.isOnline()) {
          
          if (this.isFav()) {
            this.exitFav();
            if (LP.mods.online) LP.mods.online.loadRadio({ allowCache: true });
            return;
          }
          if (!this.showOnlineFav()) {
            this.hint(LP.tip.listEmptyOnlineFav);
            return;
          }
          return;
        }
        
        if (!this.isFav() && fav && !fav.local().length) {
          this.hint(LP.tip.listEmptyFav);
          return;
        }
        
        this.apply({ scope: this.isFav() ? "all" : "fav" });
      });
    },

    setRemote(on, opts) {
      const online = !!on;
      
      const keepScope = !!(opts && opts.keepScope);

      const nextMode = online ? "online" : "local";
      
      const side = online
        ? ((LP.mods.online && LP.mods.online.items) || [])
        : ((LP.mods.playlist && LP.mods.playlist.items) || []);
      this.items = side;
      this.current = -1;
      this._rows = [];
      this.apply(keepScope
        ? { mode: nextMode, result: null }
        : { mode: nextMode, scope: "all", result: null });
      clearTimeout(this._typing);
      this._typing = null;

      const { modeBtn, search, slot, box } = this.ui;
      
      box.classList.toggle("is-remote", online);
      this.paintOnlineBar();
      modeBtn.classList.toggle("is-on", online);
      modeBtn.title = online ? "在线（点一下回本地）" : "在线（点一下进在线）";
      search.placeholder = online ? "搜在线：歌名或歌手" : "搜歌名或歌手";
      
      this.paintStar();
    },

    spin() {
      const body = this.ui && this.ui.body;
      if (!body) return;
      body.textContent = "";
      body.classList.remove("is-empty");
      body.append(LP.el("div", "mp-list-spin"));
      this._rows = [];
    },

    isOpen() {
      const box = this.ui.box;
      return box.classList.contains("is-open") && !box.classList.contains("is-closing");
    },

    setResult(items, current) {
      
      this.view.fromSearch = !!(Array.isArray(items) && items.length);
      this.setData(items, current);
    },

    setData(items, current) {
      this.items = Array.isArray(items) ? items : [];
      this.current = typeof current === "number" ? current : -1;
      this._kept = null;      
      this.paint();
      
      if (this.ui.body) this.ui.body.scrollTop = 0;
    },

    show(items, current, opts) {
      
      if (!(opts && opts.keep) && this.followPlay()) return;
      this.setData(items, current);
      const box = this.ui.box;
      clearTimeout(this._timer);
      box.classList.remove("is-closing");
      box.classList.add("is-open");
      LP.pref.set("listOpen", true);
      this.paintButton(true);
      this.paintOrigin();

      if (LP.recenterPicks) {
        window.setTimeout(LP.recenterPicks, 30);
        window.setTimeout(LP.recenterPicks, 220);
      }
      this.scheduleScrollToCurrent();
      
      if (LP.mods.capsule) LP.mods.capsule.exclusive("list");
    },

    shouldFollowPlay() {
      const mode = this.view.playMode;
      if ((!this.playingUrl && !this.playingKey) || !mode || mode === this.view.mode) return false;
      const has = (list) => Array.isArray(list) && list.some((x) => this.samePlaying(x));
      if (has(this.items)) return false;
      return has(mode === "online"
        ? (LP.mods.online && LP.mods.online.items)
        : (LP.mods.playlist && LP.mods.playlist.items));
    },

    followPlay() {
      if (!this.shouldFollowPlay()) return false;
      if (this.view.playMode === "online") {
        if (LP.mods.online && LP.mods.online.enter) LP.mods.online.enter();
        return true;
      }
      if (LP.mods.online && LP.mods.online.on) {
        LP.mods.online.leave();
        return true;
      }
      const items = (LP.mods.playlist && LP.mods.playlist.items) || [];
      this.show(items, LP.mods.playback ? LP.mods.playback.index : -1);
      return true;
    },

    paintStar() {
      const star = this.ui.star;
      const clearable = !!this.ui.search.value.trim();
      star.textContent = clearable ? "×" : "★";
      star.title = clearable ? "清空搜索" : (this.isOnline() ? "看在线收藏" : "只看收藏");
      star.classList.toggle("is-clear", clearable);
      star.classList.toggle("is-on", !clearable && this.isFav());
    },

    hint(text) {
      if (LP.mods.toast) LP.mods.toast.show(text, "bad");
    },

    message(text) {
      this.paintEmpty(text);
      this.paintCount();
    },

    toggle() {
      if (this.isOpen()) return this.close();
      return this.show(this.items, this.current);
    },

    close() {
      const box = this.ui.box;
      if (!this.isOpen()) return;
      
      clearTimeout(this._scrollTimer);
      this.paintButton(false);
      LP.pref.set("listOpen", false);
      
      box.classList.add("is-closing");
      clearTimeout(this._timer);
      this._timer = setTimeout(() => {
        box.classList.remove("is-open", "is-closing");
        
        if (!(LP.mods.capsule && LP.mods.capsule.isOpen())) LP.mods.circle.setIdle(true);
      }, CLOSE_WAIT);
    },

    rowsOf() {
      
      const q = (this.view.fromSearch || this.isOnline()) ? "" : this.view.query.trim().toLowerCase();
      let rows = this.items.map((item, index) => ({ item, index }));
      if (q) {
        
        rows = rows.filter(({ item, index }) => {
          const text = ((item.title || "") + " " + (item.artist || "")).toLowerCase();
          return text.indexOf(q) >= 0 || String(index + 1).indexOf(q) === 0;
        });
      }
      if (this.isFav() && LP.mods.fav) {
        const fav = LP.mods.fav;
        
        rows = rows.filter(({ item }) => fav.has(item, this.isOnline()) || this.isKept(item));
      }
      return rows;
    },

    syncStar(item) {
      const fav = LP.mods.fav;
      if (!fav || !this._rows) return;
      const remote = this.isOnline();
      this._rows.forEach((r) => {
        const star = r.row.querySelector(".mp-item-star");
        if (!star) return;
        const on = !!fav.has(r.item, remote);
        star.textContent = on ? "★" : "☆";
        star.classList.toggle("is-on", on);
      });
    },

    isKept(item) {
      const fav = LP.mods.fav;
      if (!this._kept || !fav || !item) return false;
      const key = this.isOnline() ? fav.idOf(item) : fav.keyOf(item);
      return !!key && !!this._kept[key];
    },

    keep(item) {
      const fav = LP.mods.fav;
      if (!fav || !item) return;
      const key = this.isOnline() ? fav.idOf(item) : fav.keyOf(item);
      if (!key) return;
      this._kept = this._kept || {};
      this._kept[key] = 1;
    },

    paint() {
      const body = this.ui.body;
      
      const favSnap = LP.mods.fav;
      if (favSnap && favSnap.begin) favSnap.begin();
      try {
        this.paintRows(body);
      } finally {
        if (favSnap && favSnap.end) favSnap.end();
      }
    },

    paintRows(body) {
      const rows = this.rowsOf();
      body.textContent = "";
      body.classList.remove("is-empty");
      this._rows = [];

      if (!rows.length) {
        this.paintEmpty(this.emptyText());
        this.paintCount();
        return;
      }

      const frag = document.createDocumentFragment();
      
      const cache = this._rowCache = this._rowCache || new WeakMap();
      rows.forEach(({ item, index }, shown) => {
        
        const num = this.isFav() ? shown + 1 : index + 1;
        const hit = item ? cache.get(item) : null;
        if (hit) {
          hit.idx.textContent = String(num);
          
          hit.paintStar();
          frag.append(hit.row);
          this._rows.push({ row: hit.row, idx: hit.idx, index, item, num });
          return;
        }
        
        const row = LP.el("div", "mp-item");
        const idx = LP.el("span", "mp-item-idx", String(num));
        row.append(
          idx,
          LP.el("span", "mp-item-title", item.title || LP.tip.unknownSong),
          LP.el("span", "mp-item-artist", item.artist || "")
        );

        const star = LP.el("span", "mp-item-star");
        const paintStar = () => {
          
          const on = !!(LP.mods.fav && LP.mods.fav.has(item, this.isOnline()));
          star.textContent = on ? "★" : "☆";
          star.classList.toggle("is-on", on);
          
        };
        paintStar();
        LP.tap(star, (event) => {
          event.stopPropagation();
          if (!LP.mods.fav) return;
          const on = LP.mods.fav.toggle(item, this.isOnline());

          this.syncStar(item);
          if (!this.isFav()) return;
          
          if (on) {
            this.paint();
            return;
          }
          this.keep(item);
        });
        row.append(star);
        LP.tap(row, (event) => {
          event.stopPropagation();
          
          if (LP.mods.playback) {
            
            LP.pref.set("playScope", String(this.view.scope || "all"));
            
            const shown = this.visibleItems();
            const pos = shown.indexOf(item);
            LP.mods.playback.playItem(shown, pos >= 0 ? pos : 0);
          }
        });
        frag.append(row);
        
        if (item) cache.set(item, { row, idx, paintStar });
        this._rows.push({ row, idx, index, item, num });
      });
      body.append(frag);
      this.paintCount(rows.length);
      this.paintCurrent();
    },

    paintEmpty(text) {
      const body = this.ui.body;
      body.textContent = "";
      body.classList.add("is-empty");
      body.append(LP.el("div", "mp-list-empty", text || ""));
      this._rows = [];
    },

    emptyText() {
      if (this.view.query.trim()) return LP.tip.listNoMatch(this.view.query.trim());
      if (this.isFav()) return LP.tip.listEmptyFav;
      return LP.tip.listEmpty;
    },

    paintCount(shown) {
      const searching = !this.view.fromSearch && !this.isOnline() && !!this.view.query.trim();
      const total = this.items.length;
      const n = typeof shown === "number" ? shown : (searching ? this.rowsOf().length : total);
      if (!total) { this.ui.count.textContent = ""; return; }
      
      this.ui.count.textContent = searching ? LP.tip.countOf(n, total) : LP.tip.count(total);
    },

    samePlaying(item) {
      if (!item) return false;
      const url = String(item.url || "");
      if (this.playingUrl && url && url === this.playingUrl) return true;
      return !!this.playingKey && keyOf(item) === this.playingKey;
    },

    setPlaying(url, item) {
      const next = String(url || "");
      const changed = next !== this.playingUrl;
      this.playingUrl = next;
      this.playingKey = keyOf(item);

      if ((next || this.playingKey) && this.items.some((x) => this.samePlaying(x))) {
        this.view.playMode = this.view.mode;
      }
      this.paintCurrent();
      
      if (changed && this.isOpen()) this.scheduleScrollToCurrent();
    },

    paintCurrent() {
      this._rows.forEach(({ row, idx, index, item, num }) => {
        
        const on = (this.playingUrl || this.playingKey)
          ? this.samePlaying(item)
          : index === this.current;
        row.classList.toggle("is-cur", on);
        idx.textContent = "";
        if (on) {
          const bars = LP.el("span", "mp-bars");
          bars.append(LP.el("i"), LP.el("i"), LP.el("i"));
          idx.append(bars);
        } else {
          idx.textContent = String(num || index + 1);
        }
      });
    },

    scrollToCurrent() {
      const body = this.ui.body;
      if (!body || !body.clientHeight) return false;
      const hit = this._rows.find((entry) => ((this.playingUrl || this.playingKey)
        ? this.samePlaying(entry.item)
        : entry.index === this.current));
      if (!hit || !hit.row.offsetHeight) return false;
      const exact = hit.row.offsetTop - (body.clientHeight - hit.row.offsetHeight) / 2;
      const max = Math.max(0, body.scrollHeight - body.clientHeight);
      const top = Math.max(0, Math.min(max, exact));
      if (typeof body.scrollTo === "function") body.scrollTo({ top: top, behavior: "smooth" });
      else body.scrollTop = top;
      return true;
    },

    scheduleScrollToCurrent() {
      clearTimeout(this._scrollTimer);
      let tries = 0;
      const run = () => {
        try { if (this.scrollToCurrent()) return; } catch (e) { return; }
        if (tries >= 15) return;
        tries += 1;
        this._scrollTimer = window.setTimeout(run, 120);
      };
      this._scrollTimer = window.setTimeout(run, 0);
    },

    paintButton(on) {
      const btn = LP.mods.modes && LP.mods.modes.ui && LP.mods.modes.ui.btnList;
      if (btn) btn.classList.toggle("is-on", !!on);
    },

    paintOrigin() {
      const a = this.ui.anchor.getBoundingClientRect();
      if (!a.width) return;
      const w = Math.min(300, window.innerWidth - 32);
      const panel = LP.mods.capsule.openRect();
      const left = panel.left + panel.width / 2 - w / 2;
      const x = ((a.left + a.width / 2) - left) / w * 100;
      this.ui.box.style.transformOrigin = Math.max(0, Math.min(100, x)).toFixed(1) + "% -6px";
    },
  };

  LP.mods.list = list;
}

{
  const TIMEOUT = 12000;

  function proxyBase() {
    return LP.sources && LP.sources.proxy ? String(LP.sources.proxy() || "") : "";
  }

  function viaProxy(target) {
    const base = proxyBase();
    if (!base) return "";
    if (/[?&]url=/.test(base)) return base + encodeURIComponent(target);
    if (base.indexOf("?") < 0) return base.replace(/\/+$/, "") + "/?url=" + encodeURIComponent(target);
    return base + (/[?&]$/.test(base) ? "" : "&") + "url=" + encodeURIComponent(target);
  }

  function chartOf(server) {
    const all = LP.sources ? LP.sources.get().charts : {};
    return (all && all[server]) || {};
  }

  function dig(node, path) {
    if (!path) return Array.isArray(node) ? node : (node ? [node] : []);
    const parts = String(path).split(".");
    let cur = [node];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const open = part.slice(-2) === "[]";
      const key = open ? part.slice(0, -2) : part;
      const next = [];
      cur.forEach(function (n) {
        const v = key ? (n && n[key]) : n;
        if (v == null) return;
        if (open && Array.isArray(v)) v.forEach(function (x) { next.push(x); });
        else next.push(v);
      });
      cur = next;
    }
    
    const flat = [];
    cur.forEach(function (n) {
      if (Array.isArray(n)) n.forEach(function (x) { flat.push(x); });
      else flat.push(n);
    });
    return flat;
  }

  function kindOf() {
    const text = String(LP.pref.get("type", "playlist") || "playlist").trim().toLowerCase();
    return text || "playlist";
  }

  function base(custom) {
    if (custom) return String(custom).trim();
    const node = LP.mods.picks && LP.mods.picks.ui && LP.mods.picks.ui.sel;
    return node ? String(node.value || "").trim() : "";
  }

  function server(custom) {
    if (custom) return String(custom);
    const node = LP.mods.serverRow && LP.mods.serverRow.ui && LP.mods.serverRow.ui.sel;
    return node ? String(node.value || "netease") : "netease";
  }

  function absBase(raw) {
    const text = String(raw || "").trim();
    if (!text) return "";
    if (/^https?:\/\//i.test(text)) return text;
    if (/^\/\//.test(text)) return "https:" + text;
    return "https://" + text;
  }

  function apiNeedsProxy(baseUrl) {
    const b = absBase(baseUrl).replace(/\/+$/, "");
    const list = (LP.sources ? LP.sources.get().apis : []) || [];
    const hit = list.find(function (x) { return x && absBase(x.url).replace(/\/+$/, "") === b; });
    return !!(hit && hit.via === "proxy");
  }

  function url(type, id, target) {
    const b = absBase(base(target && target.base)).replace(/\?+$/, "");
    if (!b) throw new Error(LP.tip.noBase);
    const sep = b.indexOf("?") >= 0 ? "&" : "?";
    let out = b + sep + "server=" + encodeURIComponent(server(target && target.server))
      + "&type=" + encodeURIComponent(type);
    if (id) out += "&id=" + encodeURIComponent(id);
    
    if (/^(playlist|search|lrc)$/.test(type) && apiNeedsProxy(b) && proxyBase()) {
      const via = viaProxy(out);
      if (via) return via;
    }
    return out;
  }

  async function getJSON(target, signal) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    const relay = () => { try { ctrl.abort(); } catch (e) {  } };
    if (signal) {
      if (signal.aborted) relay();
      else signal.addEventListener("abort", relay);
    }
    try {
      const res = await fetch(target, { cache: "no-store", signal: ctrl.signal });
      if (!res.ok) throw new Error("接口返回 " + res.status);
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch (e) {
        throw new Error(LP.tip.badBaseData);
      }
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error(LP.tip.baseTimeout);
      throw e;
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", relay);
    }
  }

  let jsonpSeq = 0;
  function jsonp(target, param, signal) {
    return new Promise(function (res, rej) {
      const name = "lpjsonp" + (++jsonpSeq) + "_" + Date.now();
      const s = document.createElement("script");
      let done = false;
      const timer = setTimeout(function () { fail(new Error(LP.tip.baseTimeout)); }, TIMEOUT);
      function clean() {
        done = true;
        clearTimeout(timer);
        try { delete window[name]; } catch (e) { window[name] = undefined; }
        s.remove();
        if (signal) signal.removeEventListener("abort", onAbort);
      }
      function fail(e) { if (done) return; clean(); rej(e); }
      
      function onAbort() {
        const e = new Error("aborted");
        e.name = "AbortError";
        fail(e);
      }
      window[name] = function (data) { if (done) return; clean(); res(data); };
      s.onerror = function () { fail(new Error(LP.tip.badBaseData)); };
      if (signal) {
        if (signal.aborted) { onAbort(); return; }
        signal.addEventListener("abort", onAbort);
      }
      s.src = target + (target.indexOf("?") < 0 ? "?" : "&") + param + "=" + name;
      document.head.append(s);
    });
  }

  function playable(track) {
    const u = String((track && track.url) || "");
    if (!u) return false;
    
    return u.indexOf("id=undefined") < 0;
  }

  function mapTrack(t) {
    const url = String((t && t.url) || "");
    const at = parseId(url);
    return {
      title: String((t && (t.name || t.title)) || LP.tip.unknownSong),
      artist: String((t && (t.artist || t.author)) || ""),
      url,
      pic: String((t && t.pic) || ""),
      lrc: String((t && t.lrc) || ""),

      id: at.id,
      server: at.server,
      dur: 0,
    };
  }

  function parseId(target) {
    try {
      const u = new URL(target);
      return { id: u.searchParams.get("id") || "", server: u.searchParams.get("server") || "" };
    } catch (e) {
      return { id: "", server: "" };
    }
  }

  function trackKey(item) {
    if (!item) return "";
    const id = String(item.id || "") || parseId(item.url).id;
    if (id) return String(item.server || "") + "|" + id;
    const title = String(item.title || item.name || "").trim().toLowerCase();
    const artist = String(item.artist || item.author || "").trim().toLowerCase();
    return title ? title + "|" + artist : "";
  }

  function pic(item) {
    if (!item) return "";
    
    const srv = String(item.server || "") || server();
    
    if (srv === "kugou") {
      
      return item.albumUrl || "";
    }
    if (item.pic) return String(item.pic);
    if (!item.id) return "";
    if (srv === "tencent") {
      return item.album ? "https://y.gtimg.cn/music/photo_new/T002R300x300M000" + item.album + ".jpg" : "";
    }
    
    const onl = LP.mods.online;
    const onlyBase = (onl && onl.on && onl.baseNow) ? onl.baseNow() : "";
    return addr("pic", item.id, { server: srv, base: onlyBase || base() });
  }

  let kugouPics = null;
  
  LP.onReset(() => { kugouPics = null; });
  
  function kugouCache() {
    if (kugouPics) return kugouPics;
    kugouPics = LP.mods.cache ? LP.mods.cache.readKugouPics() : {};
    if (!kugouPics || typeof kugouPics !== "object") kugouPics = {};
    return kugouPics;
  }
  function kugouRemember(key, url) {
    const all = kugouCache();
    all[key] = url || "";
    const keys = Object.keys(all);
    
    while (keys.length > 300) { delete all[keys.shift()]; }
    if (LP.mods.cache) LP.mods.cache.writeKugouPics(all);
  }
  function kugouPic(item, done) {
    if (!item || !item.title) { if (done) done(""); return; }
    const key = String(item.title).trim() + "|" + String(item.artist || "").trim();
    const cache = kugouCache();
    if (cache[key] !== undefined) {
      const hit = cache[key];
      if (hit) item.albumUrl = hit;
      if (done) done(hit || "");
      return;
    }
    const q = encodeURIComponent(String(item.title).trim() + " " + String(item.artist || "").trim());
    
    const via = viaProxy("http://mobilecdn.kugou.com/api/v3/search/song?keyword=" + q + "&page=1&pagesize=5");
    if (!via) { if (done) done(""); return; }
    getJSON(via).then(function (data) {
      const info = (data && data.data && data.data.info) || [];
      const hit = info.filter(function (x) { return x && x.album_id; })[0];
      const album = String((hit && hit.album_id) || "");
      if (!album) return "";
      
      const via2 = viaProxy("http://mobilecdn.kugou.com/api/v3/album/info?albumid=" + album);
      if (!via2) return "";
      return getJSON(via2).then(function (d2) {
        const raw = String((d2 && d2.data && d2.data.imgurl) || "");
        return raw ? raw.replace("{size}", "400") : "";
      });
    }).then(function (url) {
      kugouRemember(key, url || "");
      if (url) item.albumUrl = url;
      if (done) done(url || "");
    }).catch(function () {
      
      kugouRemember(key, "");
      if (done) done("");
    });
  }

  function addr(type, id, target) {
    if (!id) return "";
    try { return url(type, String(id), target); } catch (e) { return ""; }
  }

  function serverName(id) {
    const list = (LP.mods.serverRow && LP.mods.serverRow.SOURCES) || [];
    const hit = list.find((r) => String(r[0]) === String(id));
    return hit ? String(hit[1]) : "";
  }

  function refuse(data) {
    const why = String((data && (data.error || data.err || data.message || data.msg)) || "");
    return /会话|不支持|不支持该|session|not\s*support|cookie/i.test(why);
  }

  function guardServer(items, want) {
    const w = String(want || "");
    if (!w || !items.length) return items;
    const withServer = items.filter((x) => x.server);
    if (!withServer.length) return items;
    if (!withServer.some((x) => String(x.server) === w)) throw new Error(LP.tip.ifaceNoSupport);
    return items;
  }

  const api = {
    url,
    addr,
    pic,
    kugouPic,
    getJSON,
    parseId,
    trackKey,

    async search(keyword, target, signal) {
      const q = String(keyword || "").trim();
      if (!q) return [];
      const data = await getJSON(url("search", q, target), signal);
      if (!Array.isArray(data)) {
        throw new Error(refuse(data) ? "接口不支持该音源" : LP.tip.searchFail);
      }
      return guardServer(data.map(mapTrack).filter(playable), (target && target.server) || server());
    },

    absBase(text) { return absBase(text); },
    kind() { return kindOf(); },
    base() { return base(); },
    server() { return server(); },

    async playlist(id, target, signal) {
      const kind = (target && target.type) || kindOf();
      const data = await getJSON(url(kind, id, target), signal);
      if (!Array.isArray(data)) {
        throw new Error(refuse(data) ? "接口不支持该音源" : LP.tip.playlistFail);
      }
      
      const items = data.map(mapTrack).filter(playable);
      
      return items;
    },

    async radio(id, target, signal) {
      const srv = String((target && target.server) || "") || server();
      if (srv === "tencent") return this.qqToplist(id, target, signal);
      if (srv === "kugou") return this.kugouToplist(id, target, signal);
      return this.playlist(id, target, signal);
    },

    async charts(server, signal) {
      const one = chartOf(server);
      if (!one.url) {
        
        const lost = LP.sources && LP.sources.isFallback && LP.sources.isFallback();
        throw new Error(lost
          ? "没拿到配置：" + (LP.sources.error() || "原因不明")
          : "配置里没写这一家的榜单地址");
      }
      let data;
      if (one.how === "jsonp") {
        data = await jsonp(one.url, one.callback || "callback", signal);
      } else if (one.how === "proxy") {
        const via = viaProxy(one.url);
        if (!via) throw new Error("没填反代地址");
        data = await getJSON(via, signal);
      } else {
        data = await getJSON(one.url, signal);
      }
      const rows = dig(data, one.list || "");
      return rows.map(function (x) {
        return { id: String((x && x[one.id]) || ""), name: String((x && x[one.name]) || "") };
      }).filter(function (x) { return x.id; });
    },

    async qqToplist(topid, target, signal) {
      const one = chartOf("tencent");
      const songs = one.songs || {};
      const base = String(songs.url || "");
      if (!base) throw new Error("配置里没写 QQ 榜单的取歌地址");
      const q = String(songs.param || "topid=") + encodeURIComponent(String(topid || ""))
        + "&inCharset=utf8&outCharset=utf-8&platform=yqq&needNewCode=0";
      const data = await jsonp(base + "?" + q, songs.callback || "jsonpCallback", signal);
      const list = (data && data.songlist) || [];
      return list.map(function (s) {
        const d = (s && s.data) || {};
        return {
          title: String(d.songname || LP.tip.unknownSong),
          artist: (d.singer || []).map(function (x) { return x.name; }).join("/"),
          url: "",
          pic: "",
          
          album: String(d.albummid || ""),
          lrc: "",
          id: String(d.songmid || ""),
          server: "tencent",
          dur: Number(d.interval) || 0,
        };
      }).filter(function (it) { return it.id; });
    },

    async kugouToplist(rankid, target, signal) {
      const one = chartOf("kugou");
      const songs = one.songs || {};
      const base = String(songs.url || "");
      if (!base) throw new Error("配置里没写酷狗榜单的取歌地址");
      const raw = base + "?" + String(songs.param || "rankid=") + encodeURIComponent(String(rankid || ""))
        + "&page=1&pagesize=100&version=9108&plat=0";
      const via = viaProxy(raw);
      if (!via) throw new Error("没填反代地址，酷狗榜单拉不到");
      const data = await getJSON(via, signal);
      const info = (data && data.data && data.data.info) || [];
      return info.map(function (x) {
        const fn = String(x.filename || "");
        const at = fn.indexOf(" - ");
        return {
          title: String(x.songname || (at > 0 ? fn.slice(at + 3) : fn) || LP.tip.unknownSong),
          artist: String(x.singername || (at > 0 ? fn.slice(0, at) : "")),
          url: "",
          pic: "",
          lrc: "",
          id: String(x.hash || ""),
          server: "kugou",
          dur: Number(x.duration) || 0,
        };
      }).filter(function (it) { return it.id; });
    },
  };

  LP.api = api;
}

{
  const playlist = {
    id: "",
    items: [],
    _seq: 0,     

    shownByOnline() {
      return !!(LP.mods.online && LP.mods.online.on);
    },

    use(items, quiet) {
      this.items = items;
      const list = LP.mods.list;
      if (!list) return;
      if (this.shownByOnline()) return;
      const at = LP.mods.playback ? LP.mods.playback.index : -1;
      if (quiet) list.setData(items, at);
      else list.show(items, at, { keep: true });
    },

    async load(id, opts) {
      const quiet = !!(opts && opts.quiet);
      const target = String(id || "").trim();
      if (!target) {

        this._ok = false;
        if (LP.mods.list) {
          LP.mods.list.show([], -1, { keep: true });
          LP.mods.list.message(LP.tip.playlistEmpty);
        }
        return;
      }
      this.id = target;
      
      const srv = String((opts && opts.server) || "") || LP.api.server();
      
      const base = String((opts && opts.base) || "") || LP.api.base();
      
      const cacheKey = [srv, LP.api.kind(), target, base].join("|");
      const force = !!(opts && opts.force);      
      
      if (!force && LP.mods.cache) {
        const cached = LP.mods.cache.readTracks(cacheKey);
        if (cached) {
          
          this._seq += 1;
          if (this._abort) { this._abort.abort(); this._abort = null; }
          this.use(cached, quiet);
          this._ok = cached.length > 0;
          return this._ok;
        }
      }
      const seq = ++this._seq;

      if (LP.mods.search) LP.mods.search.cancel();
      if (this._abort) { try { this._abort.abort(); } catch (e) {  } }
      const ac = new AbortController();
      this._abort = ac;
      const say = (text, kind) => {
        if (LP.mods.settings) LP.mods.settings.status(text, kind);
      };

      if (LP.mods.list && !quiet && LP.mods.list.isOpen()) {
        LP.mods.list.setData([], -1);
        LP.mods.list.message("正在拉歌单…");
      }
      try {
        const items = await LP.api.playlist(target, { server: srv, base: base }, ac.signal);
        if (seq !== this._seq) return;     
        if (LP.mods.cache) LP.mods.cache.writeTracks(cacheKey, items);
        
        if (items.length) LP.pref.set("playlistServer", srv);
        this.use(items, quiet);
        this._ok = items.length > 0;
        if (!items.length && !quiet && !this.shownByOnline()) say("这份歌单是空的", "bad");
        return this._ok;
      } catch (e) {
        
        if (seq !== this._seq || (e && e.name === "AbortError")) return this._ok;
        
        if (!(opts && opts.retried)) {
          const nowBase = LP.api.absBase(base).replace(/\/+$/, "");
          const next = ((LP.mods.picks && LP.mods.picks.BASES) || [])
            .map((pair) => String(pair[0] || "").trim())
            .filter((b) => b && LP.api.absBase(b).replace(/\/+$/, "") !== nowBase)[0];
          if (next) {
            if (!quiet && !this.shownByOnline()) say("换个接口再试一次…", "ok");
            return this.load(target, Object.assign({}, opts, { base: next, retried: true, force: true }));
          }
        }
        this._ok = false;
        
        const list = LP.mods.list;
        if (this.items.length) {
          
          this.use(this.items, true);
        } else if (list && !quiet && !this.shownByOnline() && list.isOpen()) {
          list.setData([], -1);
          list.message(LP.tip.playlistFail);
        }
        
        if (!quiet && !this.shownByOnline()) say(String((e && e.message) || LP.tip.playlistError), "bad");
        return false;
      } finally {
        if (seq === this._seq) this._abort = null;
      }
    },

    toggle() {
      const list = LP.mods.list;
      if (!list) return;
      if (list.isOpen()) return list.close();
      
      if (list.items.length) return list.show(list.items, list.current, { keep: true });
      if (this.items.length) return list.show(this.items, list.current, { keep: true });
      return this.load(String(LP.pref.get("playlist", "") || ""));
    },

    async boot(wantLocal) {
      const id = String(LP.pref.get("playlist", "") || "");
      if (!id) return;
      
      const srv = String(LP.pref.get("playlistServer", "") || "") || LP.api.server();
      if (!wantLocal) { this.load(id, { quiet: true, server: srv }); return; }
      await this.load(id, { quiet: true, server: srv });
      
      const wantFav = String(LP.pref.get("playScope", "") || "") === "fav";
      if (LP.mods.list && wantFav) {
        LP.mods.list.apply({ scope: "fav" });
      }
      if (LP.mods.playback) {
        
        const vis = wantFav && LP.mods.list && LP.mods.list.visibleItems
          ? (LP.mods.list.visibleItems() || []) : [];
        LP.mods.playback.setQueue((vis.length ? vis : this.items).slice(), "local");
        LP.mods.playback.restore();
      }
    },
  };

  LP.mods.playlist = playlist;
}

{
  
  function bumpUrl(src) {
    const url = String(src || "");
    if (!url) return url;
    try {
      const u = new URL(url, window.location.href);
      u.searchParams.set("retry", String(Date.now()));
      return u.href;
    } catch (e) {
      return url + (url.indexOf("?") >= 0 ? "&" : "?") + "retry=" + Date.now();
    }
  }

  const playback = {
    audio: null,
    queue: [],
    index: -1,
    _hist: [],        

    mount() {
      const audio = new Audio();
      audio.preload = "metadata";
      
      audio.preservesPitch = true;
      if ("mozPreservesPitch" in audio) audio.mozPreservesPitch = true;
      if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = true;
      audio.addEventListener("timeupdate", () => {
        this.paintProgress();
        if (LP.mods.lyrics) LP.mods.lyrics.sync();
      });
      audio.addEventListener("loadedmetadata", () => this.paintProgress());
      audio.addEventListener("play", () => {
        if (LP.mods.controls) LP.mods.controls.setPlaying(true);
        if (LP.mods.media) LP.mods.media.setPlaying(true);
        LP.rootEl().classList.remove("is-paused");
      });
      
      audio.addEventListener("pause", () => {
        if (LP.mods.controls) LP.mods.controls.setPlaying(false);
        if (LP.mods.media) LP.mods.media.setPlaying(false);
        
        LP.rootEl().classList.add("is-paused");
        this.saveAt();
        
        if (this._switching) return;
        if (this.audio && this.audio.paused) this.setIntent("pause");
      });
      
      audio.addEventListener("ended", () => {
        
        const sleep = LP.mods.sleepRow;
        if (sleep && sleep.wantsStopAtEnd()) {
          sleep.finish("song");
          return;
        }
        setTimeout(() => this.next(true), 40);
      });
      
      audio.addEventListener("timeupdate", () => {
        const now = Date.now();
        if (now - (this._atSaved || 0) < 3000) return;
        this._atSaved = now;
        this.saveAt();
      });
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") this.saveAt();
      });
      
      window.addEventListener("pagehide", () => this.saveAt());
      
      audio.addEventListener("error", () => this.onError());
      
      audio.addEventListener("playing", () => {
        this._fails = 0;
        this._switching = false;
        this.setIntent("play");
      });

      const syncPos = () => { if (LP.mods.media && LP.mods.media.setPosition) LP.mods.media.setPosition(); };
      audio.addEventListener("timeupdate", syncPos);
      audio.addEventListener("loadedmetadata", syncPos);
      this.audio = audio;
      this.applySettings();
      
      if (LP.mods.content) LP.mods.content.onSeek = (ratio) => this.seek(ratio);
      return this;
    },

    wake() {
      this.sleepHold = false;
      this._fails = 0;
    },

    targetVolume() {
      const vol = LP.mods.volumeRow;
      if (!vol) return 1;
      if (vol.muted) return 0;
      const v = Number(vol.value);
      return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.6));
    },

    fadeIn() {
      const target = this.targetVolume();
      clearInterval(this._fade);
      if (target <= 0) { this.audio.volume = 0; return; }
      this.audio.volume = 0;
      const steps = 20;
      let i = 0;
      this._fade = setInterval(() => {
        i += 1;
        this.audio.volume = Math.min(target, target * (i / steps));
        if (i >= steps) { clearInterval(this._fade); this._fade = null; }
      }, 50);
    },

    applySettings() {
      const audio = this.audio;
      if (!audio) return;
      const vol = LP.mods.volumeRow;
      if (vol) {
        audio.volume = Math.max(0, Math.min(1, vol.value));
        audio.muted = !!vol.muted;
      }
      const preload = LP.mods.preloadRow;
      if (preload) audio.preload = String(preload.value || "metadata");
      const speed = LP.mods.speedRow;
      if (speed) {
        const rate = Number(speed.value);
        audio.playbackRate = isFinite(rate) && rate > 0 ? rate : 1;
      }
    },

    setQueue(items, source) {
      
      this.queue = Array.isArray(items) ? items.slice() : [];
      this.queueSource = source === "online" ? "online" : "local";
      
      LP.pref.set("playSource", this.queueSource);
      
      if (this.queueSource === "online" && LP.mods.online) {
        LP.pref.set("playRadio", String(LP.mods.online.id || ""));
      }
      if (this.index >= this.queue.length) this.index = -1;
      this._fails = 0;        
      this._hist = [];        
      
      this._dir = 1;
      this._manual = -1;
      
      if (!this.queue.length && LP.mods.media && LP.mods.media.clear) LP.mods.media.clear();
    },

    rekeyQueue(items) {
      if (!Array.isArray(items) || !items.length) return;
      const cur = this.queue[this.index];
      const key = cur && LP.api.trackKey ? LP.api.trackKey(cur) : "";
      let at = -1;
      if (key && LP.api.trackKey) {
        at = items.findIndex((x) => LP.api.trackKey(x) === key);
      }
      this.queue = items;
      this._hist = [];
      if (at >= 0) { this.index = at; return true; }
      
      this.index = -1;
      try { if (this.audio && !this.audio.paused) this.audio.pause(); } catch (e) {  }
      this.setIntent("pause");
      return false;
    },

    current() {
      return this.queue[this.index] || null;
    },

    ensureQueue() {
      if (this.queue.length) return true;
      const list = LP.mods.list;
      const items = list && list.items;
      if (!items || !items.length) return false;
      this.setQueue(items.slice(), list.isOnline() ? "online" : "local");
      this.index = -1;
      return true;
    },

    playFirst() {
      const i = this.queue.findIndex((x) => x && x.url);
      if (i < 0) return false;
      this.playAt(i);
      return true;
    },

    playItem(items, index) {
      this.wake();                   
      const list = Array.isArray(items) ? items : [];
      const item = list[index];
      if (!item) return;
      const url = String(item.url || "");
      
      const side = LP.mods.list && LP.mods.list.isOnline() ? "online" : "local";
      const at = url && this.queueSource === side
        ? this.queue.findIndex((x) => String(x.url || "") === url) : -1;
      if (at >= 0) {
        this.playAt(at);
        return;
      }
      if (list !== this.queue) {
        
        const lv = LP.mods.list && LP.mods.list.view;
        if (lv) LP.pref.set("playScope", String(lv.scope || "all"));
        this.setQueue(list.slice(), LP.mods.list && LP.mods.list.isOnline() ? "online" : "local");
      }
      this.playAt(index);
    },

    playAt(index, opts) {
      const item = this.queue[index];
      if (!item) return;
      
      if (!item.url && item.id) {
        
        const onl = LP.mods.online;
        const onlyBase = (onl && onl.on && onl.baseNow) ? onl.baseNow() : "";
        item.url = LP.api.addr("url", item.id, {
          server: item.server || "",
          base: onlyBase || LP.api.base(),
        });
      }
      
      {
        
        const quick = LP.api.pic(item);
        if (quick) item.pic = quick;
        else if (String(item.server || LP.api.server() || "") === "kugou") {
          LP.api.kugouPic(item, (found) => {
            if (!found) return;
            item.pic = found;
            
            if (this.queue[this.index] === item) {
              if (LP.mods.circle) LP.mods.circle.setCover(found);
              if (LP.mods.media) LP.mods.media.setTrack(item);
            }
          });
        }
      }
      if (!item.url) {
        
        if (LP.mods.settings) LP.mods.settings.status(LP.tip.failOne, "bad");
        return;
      }
      const position = opts && opts.position > 0 ? Number(opts.position) : 0;
      item._retried = false;          
      
      item._iface = 0;                
      
      if (!(opts && opts.noHist)) {
        this._hist = this._hist || [];
        if (this._hist[this._hist.length - 1] !== index) this._hist.push(index);
        while (this._hist.length > 50) this._hist.shift();
      }
      
      const autoplay = (!opts || opts.autoplay !== false) && !this.sleepHold;
      this.index = index;
      this._switching = true;      
      this.audio.src = item.url;
      this.applySettings();
      if (position) {
        
        if (this._onMeta) {
          this.audio.removeEventListener("loadedmetadata", this._onMeta);
          this._onMeta = null;
        }
        const onMeta = () => {
          
          if (this.queue[this.index] !== item) {
            this.audio.removeEventListener("loadedmetadata", onMeta);
            return;
          }
          this.audio.removeEventListener("loadedmetadata", onMeta);
          this._onMeta = null;
          try { this.audio.currentTime = position; } catch (e) {  }
        };
        this._onMeta = onMeta;
        this.audio.addEventListener("loadedmetadata", onMeta);
      }
      if (autoplay) {
        
        this.setIntent("play");
        
        this.fadeIn();
        const p = this.audio.play();
        if (p && p.catch) p.catch((err) => {
          
          this._switching = false;
          this.applySettings();     
          
          const blocked = err && (err.name === "NotAllowedError" || err.name === "AbortError");
          if (!blocked && LP.mods.settings) {
            LP.mods.settings.status(LP.tip.failOne, "bad");
          }
          
          if (blocked) this.setIntent("pause");
        });
      } else {
        
        this._switching = false;
        
        this.setIntent("pause");
      }
      if (LP.mods.content) {
        LP.mods.content.setTitle(item.title || LP.tip.unknownSong);
        LP.mods.content.setArtist(item.artist || "");
      }
      if (LP.mods.circle) LP.mods.circle.setCover(item.pic || "");
      if (LP.mods.lyrics) {
        LP.mods.lyrics.setTrack(item);
        LP.mods.lyrics.syncHead();     
      }
      if (LP.mods.list) LP.mods.list.setPlaying(item.url, item);
      if (LP.mods.media) LP.mods.media.setTrack(item);
      this.paintProgress();
      this.saveAt(position);      
    },

    atKey() {
      return this.queueSource === "online" ? "at-online" : "at";
    },

    saveAt(at) {
      if (!this.queue.length || this.index < 0) return;
      const random = LP.mods.modes && LP.mods.modes.orderMode === "random";
      if (random) return;
      const sec = typeof at === "number" ? Math.floor(at) : Math.floor(this.audio.currentTime || 0);
      
      const item = this.queue[this.index];
      const key = (LP.api && LP.api.trackKey) ? LP.api.trackKey(item) : "";
      if (!key) return;
      LP.pref.set(this.atKey(), key + "@" + sec);
    },

    readAt() {
      const raw = String(LP.pref.get(this.atKey(), "") || "");
      const cut = raw.lastIndexOf("@");
      const key = cut > 0 ? raw.slice(0, cut) : "";
      const position = cut > 0 ? Number(raw.slice(cut + 1)) || 0 : 0;
      let index = 0;
      if (key && LP.api && LP.api.trackKey) {
        const at = this.queue.findIndex((x) => LP.api.trackKey(x) === key);
        if (at >= 0) index = at;
      }
      return { index, position };
    },

    setIntent(kind) {
      LP.pref.set("intent", kind === "play" ? "play" : "pause");
    },

    intent() {
      return String(LP.pref.get("intent", "") || "");
    },

    restore() {
      if (!this.queue.length) return;
      const auto = LP.pref.get("autoplay", false) === true || this.intent() === "play";
      const random = LP.mods.modes && LP.mods.modes.orderMode === "random";
      if (random) {
        this.playAt(Math.floor(Math.random() * this.queue.length), { autoplay: auto });
        return;
      }
      const at = this.readAt();
      const index = Math.max(0, Math.min(this.queue.length - 1, at.index));
      this.playAt(index, { position: at.position, autoplay: auto });
    },

    toggle() {
      if (!this.current()) {
        if (!this.ensureQueue() || !this.playFirst()) {
          if (LP.mods.settings) LP.mods.settings.status(LP.tip.noSong);
        }
        return;
      }
      if (this.audio.paused) {
        this.wake();                 
        this.setIntent("play");
        
        const ok = this.audio.src && this.audio.readyState >= 2 && !this.audio.error;
        if (ok) {
          const go = this.audio.play();
          if (go && go.catch) go.catch(() => {
            this.playAt(this.index, { position: Number(this.audio.currentTime) || 0 });
          });
        } else {
          this.playAt(this.index, { position: Number(this.audio.currentTime) || 0 });
        }
      } else {
        this.setIntent("pause");
        this.audio.pause();
      }
      
      if (LP.mods.lyrics) LP.mods.lyrics.syncHead();
    },

    next(auto, opts) {
      if (!this.queue.length && !this.ensureQueue()) return;
      if (!this.queue.length) return;
      
      if (auto && this.sleepHold) return;
      
      if (!auto) this.wake();
      const loop = LP.mods.modes ? LP.mods.modes.loopMode : "all";
      const order = LP.mods.modes ? LP.mods.modes.orderMode : "random";

      if (auto && loop === "one" && !(opts && opts.force)) {
        this.audio.currentTime = 0;
        const p = this.audio.play();
        if (p && p.catch) p.catch(() => {  });
        return;
      }
      
      if (auto && loop === "none" && this.index >= this.queue.length - 1) {
        this.setIntent("pause");
        this.audio.pause();
        return;
      }
      const to = this.pickNext(1, order === "random");
      
      if (!auto) { this._dir = 1; this._manual = to; }
      this.playAt(to);
    },

    prev(opts) {
      if (!this.queue.length && !this.ensureQueue()) return;
      if (!this.queue.length) return;
      
      if (!(opts && opts.fromSkip)) this.wake();
      else this.sleepHold = false;
      const order = LP.mods.modes ? LP.mods.modes.orderMode : "random";
      if (order === "random") {
        const hist = this._hist || [];
        
        const pos = hist.lastIndexOf(this.index);
        if (pos > 0 && this.queue[hist[pos - 1]]) {
          const to = hist[pos - 1];
          hist.length = pos;
          this._dir = -1;
          this._manual = to;
          this.playAt(to, { noHist: true });
          return;
        }
        
        if (LP.mods.toast) LP.mods.toast.show(LP.tip.prevNone, "bad");
        return;
      }
      const to = this.pickNext(-1, false);
      this._dir = -1;
      this._manual = to;
      this.playAt(to);
    },

    stopped() {
      return !!(this.audio && this.audio.paused && this.intent() !== "play");
    },

    onError() {
      if (!this.queue.length || this.index < 0) return;
      
      if (this.stopped()) return;
      const item = this.queue[this.index];
      if (!item) return;
      if (!item._retried && item.url) { this.retryOnce(item); return; }
      
      if (this.switchInterface(item)) return;
      if (!this._repairing && LP.mods.fav && LP.mods.fav.repair) { this.repairThen(item); return; }
      this.failAndSkip();
    },

    retryOnce(item) {
      item._retried = true;
      
      item.url = bumpUrl(item.url);
      this.audio.src = item.url;
      this.applySettings();
      const p = this.audio.play();
      if (p && p.catch) p.catch(() => {  });
    },

    switchInterface(item) {
      const id = String((item && item.id) || "");
      if (!id) return false;
      const uniq = [];
      const picks = LP.mods.picks || {};
      (picks.BASES || []).forEach((pair) => {
        const b = LP.api.absBase(pair[0]).replace(/\?+$/, "");
        if (b && uniq.indexOf(b) < 0) uniq.push(b);
      });

      const onl = LP.mods.online;
      const nowBase = (onl && onl.on && onl.baseNow) ? onl.baseNow() : LP.api.base();
      const now = LP.api.absBase(nowBase).replace(/\?+$/, "");
      const kind = String(item.server || "netease");
      
      item._iface = typeof item._iface === "number" ? item._iface : 0;
      while (item._iface < uniq.length) {
        const b = uniq[item._iface];
        item._iface += 1;
        if (b === now) continue;         
        const sep = b.indexOf("?") >= 0 ? "&" : "?";
        
        item.url = b + sep + "server=" + encodeURIComponent(kind)
          + "&type=url&id=" + encodeURIComponent(id);
        this.audio.src = item.url;
        this.applySettings();
        const p = this.audio.play();
        if (p && p.catch) p.catch(() => {  });
        return true;
      }
      return false;
    },

    repairThen(item) {
      this._repairing = true;
      LP.mods.fav.repair(item).then((next) => {
        this._repairing = false;
        
        if (this.queue[this.index] !== item) return;
        
        if (this.stopped()) return;
        if (next) {
          item.url = next.url;
          if (next.pic) item.pic = next.pic;
          if (next.lrc) item.lrc = next.lrc;
          item._retried = false;
          this.playAt(this.index);
          return;
        }
        this.failAndSkip();
      }).catch(() => {
        this._repairing = false;
        if (this.queue[this.index] !== item || this.stopped()) return;
        this.failAndSkip();
      });
    },

    failAndSkip() {
      this._fails = (this._fails || 0) + 1;
      if (this._fails <= 20 && this.queue.length > 1) {
        if (LP.mods.settings) LP.mods.settings.status(LP.tip.skipOne, "bad");
        this.skipBroken();
        return;
      }
      
      this.audio.pause();
      if (LP.mods.settings) LP.mods.settings.status(LP.tip.failOne, "bad");
    },

    skipBroken() {
      const manual = this._manual >= 0 && this._manual === this.index;
      const dir = this._dir || 1;
      this._manual = -1;
      if (manual && dir < 0) this.prev({ fromSkip: true });
      else this.next(true, { force: true });
    },

    pickNext(step, random) {
      const len = this.queue.length;
      if (random && len > 1) {
        let i = this.index;
        while (i === this.index) i = Math.floor(Math.random() * len);
        return i;
      }
      const next = this.index + step;
      if (next < 0) return len - 1;
      if (next >= len) return 0;
      return next;
    },

    seekStep(sec) {
      if (!this.audio) return;
      const t = Number(this.audio.currentTime) || 0;
      const end = Number(this.audio.duration) || 0;
      this.audio.currentTime = Math.max(0, end ? Math.min(end - 0.5, t + sec) : t + sec);
    },

    seek(ratio) {
      const total = this.audio.duration;
      if (!isFinite(total) || total <= 0) return;
      this.audio.currentTime = Math.max(0, Math.min(1, ratio)) * total;
      this.paintProgress();
    },

    paintProgress() {
      if (!LP.mods.content) return;
      const cur = this.audio.currentTime || 0;
      const total = this.audio.duration;
      LP.mods.content.setProgress(cur, isFinite(total) ? total : 0);
    },
  };

  LP.onReset(() => { playback.sleepHold = false; });

  LP.mods.playback = playback;
}

{
  const search = {
    _seq: 0,

    mount(list) {
      list.onSearch = (text) => this.run(text);
      return this;
    },

    cancel() {
      this._seq += 1;
      if (this._abort) { try { this._abort.abort(); } catch (e) {  } this._abort = null; }
      
      const list = LP.mods.list;
      if (list && list._typing) {
        clearTimeout(list._typing);
        list._typing = null;
      }
    },

    applyItems(items) {
      const list = LP.mods.list;
      if (list) list.exitFav();        
      if (!list) return;
      
      list.setResult(items, -1);
    },

    async run(text) {
      const q = String(text || "").trim();
      const list = LP.mods.list;
      const say = (msg, kind) => {
        if (LP.mods.settings) LP.mods.settings.status(msg, kind);
      };
      
      if (!q) {
        this._seq += 1;
        if (LP.mods.online && LP.mods.online.on) LP.mods.online.loadRadio({ allowCache: true });
        return;
      }

      const target = LP.mods.online && LP.mods.online.target ? LP.mods.online.target() : {};
      const cacheKey = [target.base || "", target.server || "", q].join("|");

      if (LP.mods.cache) {
        const cached = LP.mods.cache.readSearch(cacheKey);
        if (cached) {
          
          this.cancel();
          if (LP.mods.online && LP.mods.online.cancelRadio) LP.mods.online.cancelRadio();
          this._seq += 1;
          this.applyItems(cached);
          return;
        }
      }

      this.cancel();                     
      
      if (LP.mods.online && LP.mods.online.cancelRadio) LP.mods.online.cancelRadio();
      const seq = ++this._seq;
      const ac = new AbortController();
      this._abort = ac;
      if (list) {
        list.show([], -1, { keep: true });
        list.message(LP.tip.searching);
      }
      try {
        let items = await LP.api.search(q, target, ac.signal);
        if (seq !== this._seq) return;     

        const picked = String(LP.pref.get("onlineMeting", "") || "").trim();
        if (!items.length && !picked) {
          items = await this.viaOthers(q, target, seq, ac.signal);
          if (seq !== this._seq) return;
        }
        if (!items.length) {
          
          await this.wait(2000, ac.signal);
          
          if (seq !== this._seq || ac.signal.aborted) return;
          items = await LP.api.search(q, target, ac.signal).catch(function () { return []; });
          if (seq !== this._seq) return;
        }

        if (items.length && LP.mods.cache) LP.mods.cache.writeSearch(cacheKey, items);
        this.applyItems(items);
        if (!items.length) {
          if (list) list.message(LP.tip.searchNone(q));
          say(LP.tip.searchFail, "bad");
        }
      } catch (e) {
        if (seq !== this._seq || (e && e.name === "AbortError")) return;
        if (list) {
          list.show([], -1, { keep: true });
          list.message(LP.tip.searchFail);
        }
        say(String((e && e.message) || LP.tip.searchFail), "bad");
      }
    },
    
    async viaOthers(q, target, seq, signal) {
      const all = (LP.mods.picks && LP.mods.picks.ONLINE_BASES) || [];
      const now = String(target.base || "");
      for (let i = 0; i < all.length; i += 1) {
        const url = all[i][0];
        if (!url || url === now) continue;
        if (seq !== this._seq) return [];
        try {
          const got = await LP.api.search(q, Object.assign({}, target, { base: url }), signal);
          if (got.length) {
            LP.pref.set("onlineMeting", url);
            const ui = LP.mods.online && LP.mods.online.ui;
            if (ui && ui.baseSel) ui.baseSel.value = url;
            if (LP.mods.settings) LP.mods.settings.status("换到 " + all[i][1] + " 搜", "ok");
            return got;
          }
        } catch (e) {
          
        }
      }
      return [];
    },

    wait(ms, signal) {
      return new Promise(function (resolve) {
        const timer = setTimeout(resolve, ms);
        if (signal) {
          signal.addEventListener("abort", function () { clearTimeout(timer); resolve(); }, { once: true });
        }
      });
    },
  };

  LP.mods.search = search;
}

{

  const CUSTOM_BASES = "meting-custom";
  const CUSTOM_SERVERS = "custom-servers";
  const storedOf = (key) => {
    const raw = LP.pref.get(key, null);
    return Array.isArray(raw) ? raw.filter((r) => r && r[0]) : [];
  };
  const storedBases = () => storedOf(CUSTOM_BASES);
  const storedServers = () => storedOf(CUSTOM_SERVERS);

  const online = {
    on: false,
    id: "",
    items: [],
    _seq: 0,
    ui: null,

    mount() {
      const slot = LP.mods.list && LP.mods.list.ui && LP.mods.list.ui.slot;
      if (!slot) return this;

      const mkRow = (name, node) => {
        const row = LP.el("div", "mp-online-row");
        row.append(LP.el("span", "mp-online-name", name), node);
        slot.append(row);
        return row;
      };

      const bases = (LP.mods.picks.ONLINE_BASES || []).slice();
      storedBases().forEach(([value, label]) => {
        if (!bases.some((b) => String(b[0]) === String(value))) bases.push([String(value), String(label || value)]);
      });
      
      const baseSel = LP.pick(bases, {
        cls: "mp-src-btn", placeholder: "填接口地址", add: true,
        preset: () => (LP.mods.picks.ONLINE_BASES || []),
      });
      baseSel.onAdd = (text, item) => {
        const list = storedBases().filter((r) => String(r[0]) !== String(text));
        list.push([String(text), String((item && item.textContent) || text)]);
        LP.pref.set(CUSTOM_BASES, list);
        
        LP.pref.set("onlineMeting", String(text));
        LP.notify("onlineMeting");
        this.afterSourceChange();
      };
      baseSel.onPick = (v, item) => {
        if (v === "__deleted__") {
          const gone = item && item.dataset ? String(item.dataset.value || "") : "";
          if (!gone) return;
          LP.pref.set(CUSTOM_BASES, storedBases().filter((r) => String(r[0]) !== gone));
          if (gone === String(this.baseNow() || "")) {
            LP.pref.clear("onlineMeting");     
            this.ui.baseSel.value = this.baseNow();
            
            this.afterSourceChange();
          }
          return;
        }
        
        LP.pref.set("onlineMeting", v);
        LP.notify("onlineMeting");
        
        this.afterSourceChange();
      };
      mkRow("接口", baseSel.node);

      const servers = (LP.mods.serverRow.SOURCES || []).slice();
      storedServers().forEach(([value, label]) => {
        if (!servers.some((b) => String(b[0]) === String(value))) servers.push([String(value), String(label || value)]);
      });
      const tencent = servers.findIndex((r) => String(r[0]) === "tencent");
      if (tencent > 0) servers.unshift(servers.splice(tencent, 1)[0]);
      const serverSel = LP.pick(servers, {
        cls: "mp-src-btn", add: true,
        
        placeholder: () => this.serverNow() || "",
        preset: () => (LP.mods.serverRow && LP.mods.serverRow.SOURCES || []),
      });
      serverSel.onAdd = (text, item) => {
        const list = storedServers().filter((r) => String(r[0]) !== String(text));
        list.push([String(text), String((item && item.textContent) || text)]);
        LP.pref.set(CUSTOM_SERVERS, list);
        
        LP.pref.set("onlineServer", String(text));
        LP.notify("onlineServer");
        this.afterSourceChange();
      };
      serverSel.onPick = (v, item) => {
        if (v === "__deleted__") {
          const gone = item && item.dataset ? String(item.dataset.value || "") : "";
          if (!gone) return;
          LP.pref.set(CUSTOM_SERVERS, storedServers().filter((r) => String(r[0]) !== gone));
          if (gone === String(this.serverNow() || "")) {
            LP.pref.clear("onlineServer");
            this.ui.serverSel.value = this.serverNow();
            
            this.afterSourceChange();
          }
          return;
        }
        LP.pref.set("onlineServer", v);
        LP.notify("onlineServer");
        
        this.afterSourceChange();
      };
      mkRow("音源", serverSel.node);

      const radioBox = LP.el("div", "mp-online-radio");
      mkRow("榜单", radioBox);
      this.ui = { slot, baseSel, serverSel, radioBox };
      
      LP.watch("onlineMeting", () => {
        if (!this.ui) return;
        const now = this.baseNow();
        if (now !== String(this.ui.baseSel.value || "")) this.ui.baseSel.value = now;
      });
      LP.watch("onlineServer", () => {
        if (!this.ui) return;
        const now = this.serverNow();
        if (now !== String(this.ui.serverSel.value || "")) this.ui.serverSel.value = now;
      });
      this.rebuildRadio();
      this.prefs();
      
      if (LP.sources && LP.sources.ready) {
        const shown = bases.map(([u]) => u).join("|");
        LP.sources.ready.then(() => {
          
          const next = (LP.mods.picks.ONLINE_BASES || []).concat(storedBases());
          if (next.map(([u]) => u).join("|") !== shown) {
            baseSel.reset(next);
          }
          const all = (LP.mods.serverRow && LP.mods.serverRow.SOURCES || []).concat(storedServers());
          
          const qq = all.findIndex((r) => String(r[0]) === "tencent");
          if (qq > 0) all.unshift(all.splice(qq, 1)[0]);
          if (all.length) serverSel.reset(all);
          this.applyPrefs();
        }).catch(() => {});
      }
      LP.onReset(() => {
        
        LP.pref.clear("radio");
        LP.pref.clear("online");
        
        if (this.on) this.leave({ quiet: true });
        this.applyPrefs();
      });

      LP.mods.list.onMode = () => this.toggle();

      return this;
    },

    async afterSourceChange() {
      const list = LP.mods.list;
      const q = list && list.ui ? String(list.ui.search.value || "").trim() : "";
      const searching = !!(this.on && q && LP.mods.search);
      
      this._searching = searching;
      try {
        
        await this.rebuildRadio({ skipLoad: true });
      } finally {
        this._searching = false;
      }
      if (searching) {
        LP.mods.search.run(q);
        return;
      }
      
      this.items = [];
      if (list && !list.isFav() && list.spin) list.spin();
      
      this.loadRadio({ allowCache: true, quiet: true, thenPlay: true });
    },

    radioList() {
      return (this._charts && this._charts[this.serverNow()]) || [];
    },

    async ensureCharts(srv) {
      if (!this._charts) this._charts = {};
      if (!this._chartErr) this._chartErr = {};
      if (this._charts[srv]) return this._charts[srv];
      
      const saved = LP.mods.cache ? LP.mods.cache.readCharts(srv) : null;
      if (saved) {
        this._charts[srv] = saved.list;
        if (saved.at && Date.now() - Number(saved.at) < 24 * 3600 * 1000) return this._charts[srv];
      }
      
      if (LP.sources && LP.sources.isFallback && LP.sources.isFallback() && LP.sources.ready) {
        try { await LP.sources.ready; } catch (e) {  }
      }
      return LP.api.charts(srv)
        .then((rows) => {
          delete this._chartErr[srv];
          this._charts[srv] = (rows || []).map((x) => [String(x.id), String(x.name)]);
          if (LP.mods.cache) LP.mods.cache.writeCharts(srv, this._charts[srv]);
          return this._charts[srv];
        })
        .catch((e) => {
          
          let msg = (e && e.message) || "原因不明";
          if (/fetch|NetworkError|Load failed|Failed to/i.test(msg)) msg = "连不上，地址或网络检查一下";
          if (msg.length > 80) msg = msg.slice(0, 80) + "…";
          this._chartErr[srv] = msg;
          
          return this._charts[srv] || [];
        });
    },

    forgetCharts() {
      this._charts = {};
      this._chartErr = {};
      this._radioFor = "";
      this.rebuildRadio();
    },

    async rebuildRadio(opts) {
      const srv = this.serverNow();
      if (this._radioFor === srv && this.radioSel) return;
      const early = this.ui && this.ui.radioBox;
      
      if (early && !this.radioList().length) {
        early.replaceChildren(LP.el("span", "mp-online-spin"));
      }
      const list = await this.ensureCharts(srv);
      
      if (srv !== this.serverNow()) return;
      const box = this.ui && this.ui.radioBox;

      if (!list.length) {
        this.radioSel = null;
        this._radioFor = srv;
        
        this.id = "";
        const why = (this._chartErr && this._chartErr[srv])
          || (LP.sources && LP.sources.isFallback && LP.sources.isFallback() ? "没拿到配置" : "原因不明");
        
        const brief = /没拿到配置|还没填配置源/.test(why) ? "没配置"
          : (/没填反代/.test(why) ? "没反代"
          : (/连不上|Network|fetch|超时/i.test(why) ? "连不上" : "原因不明"));
        if (box) box.replaceChildren(LP.el("span", "mp-online-tip", "没拉到 · " + brief));
        
        if (this.on && !this._searching && LP.mods.list && !LP.mods.list.isFav()) {
          LP.mods.list.message("榜单拉取失败（" + why + "）");
        }
        return;
      }

      if (!this._radioBy) this._radioBy = {};
      const want = this._radioBy[srv] || this.id;
      const keep = list.some(([id]) => String(id) === String(want));
      if (keep) this.id = String(want);
      else this.id = list[0] ? String(list[0][0]) : "";
      this._radioBy[srv] = this.id;
      if (this.id) LP.pref.set("radio", this.id);
      const sel = LP.pick(list, {});
      sel.onPick = (id) => {
        
        if (String(id) === String(this.id)) {
          this.loadRadio({ allowCache: false, manual: true });
          return;
        }
        this.id = id;
        LP.pref.set("radio", id);
        
        this.loadRadio({ allowCache: true });
      };
      sel.value = this.id;
      if (box) box.replaceChildren(sel.node);
      this.radioSel = sel;
      this._radioFor = srv;
      
      try { sel.recenter(); } catch (e) {  }
      
      window.setTimeout(() => {
        try {
          if (this.radioSel && this.radioSel.recenter) this.radioSel.recenter();
        } catch (e) {  }
      }, 200);

      if (!this._booting && !this._searching && this.on && !this.items.length
          && !(opts && opts.skipLoad)) {
        this.loadRadio({ allowCache: true, thenPlay: true });
      }
    },

    prefs() {
      this._prefsDone = false;
      this._prefs = this.applyPrefs().then(
        () => { this._prefsDone = true; },
        () => { this._prefsDone = true; }
      );
      return this._prefs;
    },

    baseNow() {
      const own = String(LP.pref.get("onlineMeting", "") || "");
      if (own) return own;
      const list = (LP.mods.picks && LP.mods.picks.ONLINE_BASES) || [];
      return list.length ? String(list[0][0]) : "";
    },

    serverNow() {
      const own = String(LP.pref.get("onlineServer", "") || "");
      if (own) return own;
      
      const list = (LP.mods.serverRow && LP.mods.serverRow.SOURCES) || [];
      const hit = list.find((r) => String(r[0]) === "tencent");
      if (hit) return "tencent";
      return list.length ? String(list[0][0]) : "netease";
    },

    async applyPrefs() {
      const base = this.baseNow();
      const srv = this.serverNow();
      
      const playingOnline = String(LP.pref.get("playSource", "") || "") === "online";
      const playRadio = String(LP.pref.get("playRadio", "") || "");
      this.id = playingOnline && playRadio ? playRadio : String(LP.pref.get("radio", "") || "");

      const bases = (LP.mods.picks.ONLINE_BASES || []).concat(storedBases());
      
      const loading = !!(LP.sources && LP.sources.isFallback && LP.sources.isFallback());
      
      const baseShown = !base || Array.prototype.some.call(this.ui.baseSel.node.children,
        (n) => n.dataset.value === String(base));
      if (base && !baseShown && !bases.some(([url]) => String(url) === String(base))) {
        this.ui.baseSel.add(base, base);
      }
      if (base) this.ui.baseSel.value = base;
      else if (!loading && bases.length) this.ui.baseSel.value = bases[0][0];

      const servers = (LP.mods.serverRow.SOURCES || []).concat(storedServers());
      const srvShown = Array.prototype.some.call(this.ui.serverSel.node.children,
        (n) => n.dataset.value === String(srv));
      if (!srvShown && !servers.some(([v]) => String(v) === String(srv))) this.ui.serverSel.add(srv, srv);
      this.ui.serverSel.value = srv;
      
      await this.rebuildRadio();
      if (this.radioSel) this.radioSel.value = this.id;
    },

    target() {
      
      return { type: "playlist", base: this.baseNow(), server: this.serverNow() };
    },

    toggle() {
      const src = String(LP.pref.get("playSource", "") || "");
      const fav = String(LP.pref.get("playScope", "") || "") === "fav";
      const targetOnline = !this.on;
      if (this.on) this.leave();
      else this.enter();
      
      const wantFav = fav && src === (targetOnline ? "online" : "local");
      this.openPlaying(wantFav);
    },

    openPlaying(wantFav) {
      const list = LP.mods.list;
      if (!list) return;
      const pb = LP.mods.playback;
      if (wantFav) {
        if (this.on && list.showOnlineFav()) return;     
        if (!this.on) list.apply({ scope: "fav" });      
      }
      
      const own = (this.on ? this.items : ((LP.mods.playlist && LP.mods.playlist.items) || [])) || [];
      if (!own.length) return;
      const items = own;
      const at = pb && pb.index >= 0 ? Math.max(0, Math.min(items.length - 1, pb.index)) : -1;
      list.show(items, at, { keep: true });
    },

    enter(opts) {
      const quiet = !!(opts && opts.quiet);
      
      this.on = true;
      LP.mods.list.setRemote(true);
      
      if (!quiet) LP.mods.list.message("正在拉榜单…");
      const go = () => this.loadRadio({ allowCache: true, quiet: quiet, thenPlay: true });
      
      if (this._prefs && !this._prefsDone) { this._prefs.then(go); return; }
      go();
    },

    togglePanel() {
      const list = LP.mods.list;
      if (list.isOpen()) return list.close();
      
      const items = list.items.length ? list.items : this.items;
      return list.show(items, LP.mods.playback ? LP.mods.playback.index : -1, { keep: true });
    },

    leave(opts) {
      const quiet = !!(opts && opts.quiet);
      this.on = false;
      const pl = LP.mods.playlist;
      const items = pl ? pl.items : [];
      const playback = LP.mods.playback;
      const show = (list2, at) => {
        if (quiet) LP.mods.list.setData(list2, at);
        else LP.mods.list.show(list2, at, { keep: true });
      };
      
      if (playback && playback.audio && !playback.audio.src) {
        playback.setQueue(items, "local");
        show(items, -1);
      } else {
        show(items, playback ? playback.index : -1);
      }
      LP.mods.list.setRemote(false);
    },

    cancelRadio() {
      this._seq += 1;
      if (this._abort) { try { this._abort.abort(); } catch (e) {  } this._abort = null; }
    },

    async boot(wantOnline) {
      
      this._booting = true;
      if (!wantOnline) {
        this._booting = false;
        if (this.on) this.leave({ quiet: true });
        
        this.prefetchRadio();
        return;
      }
      this.on = true;
      LP.mods.list.setRemote(true, { keepScope: true });
      
      if (this._prefs && !this._prefsDone) {
        try { await this._prefs; } catch (e) {  }
      }

      const wantFav = String(LP.pref.get("playScope", "") || "") === "fav";
      const favItems = wantFav && LP.mods.fav
        ? LP.mods.fav.onlineItems() : [];
      if (favItems.length && LP.mods.list) {
        const list = LP.mods.list;
        list.showOnlineFav();
        const pb = LP.mods.playback;
        if (pb && !(pb.audio && pb.audio.src)) {
          
          const vis = (list.visibleItems && list.visibleItems()) || [];
          const queue = (vis.length ? vis : favItems).slice();
          pb.setQueue(queue, "online");
          pb.restore();
        }
        this._booting = false;
        this.loadRadio({ quiet: true, allowCache: true });
        return;
      }
      await this.loadRadio({ quiet: true, allowCache: true, thenPlay: true });
      this._booting = false;
    },

    async prefetchRadio() {
      try {
        if (this._prefs && !this._prefsDone) await this._prefs;
      } catch (e) {  }
      const id = String(this.id || "");
      if (!id) return;
      const srv = this.serverNow();
      const base = this.baseNow();
      if (LP.mods.cache) {
        const hit = LP.mods.cache.readRadio(id, srv, base, true);
        if (hit && hit.length) return;      
      }
      try {
        const items = await LP.api.radio(id, this.target());
        if (Array.isArray(items) && items.length && LP.mods.cache) {
          LP.mods.cache.writeRadio(id, items, srv, base);
        }
      } catch (e) {  }
    },

    playIfIdle() {
      const playback = LP.mods.playback;
      if (!playback || !this.items.length) return;
      if (playback.audio && playback.audio.src) return;
      
      playback.setQueue(this.items.slice(), "online");
      playback.restore();
    },

    applyItems(items, quiet) {
      const list = LP.mods.list;
      
      const onFav = !!(list && list.isFav());
      if (list) {
        if (!onFav) list.exitFav();   
        list.view.fromSearch = false;   
      }
      this.items = items;
      if (!list || onFav) return;
      
      if (quiet) list.setData(items, -1); else list.show(items, -1, { keep: true });
    },

    async loadRadio(opts) {
      const quiet = !!(opts && opts.quiet);
      const allowCache = !!(opts && opts.allowCache);
      const thenPlay = !!(opts && opts.thenPlay);
      if (!this.on) return;
      const list = LP.mods.list;
      const target = this.target();
      
      const cacheSrv = this.serverNow();
      
      const cacheBase = this.baseNow();
      const say = (msg, kind) => {
        if (LP.mods.settings) LP.mods.settings.status(msg, kind);
      };

      if (!this.radioList().length) {
        
        if (list && !list.isFav()) {
          list.setData([], -1);
          const why = this._chartErr && this._chartErr[this.serverNow()];
          list.message(why ? ("榜单拉取失败（" + why + "）") : "没有榜单可拉");
        }
        return;
      }

      if (allowCache && LP.mods.cache) {
        const cached = LP.mods.cache.readRadio(this.id, cacheSrv, cacheBase);
        if (cached) {
          this.applyItems(cached, quiet);
          if (thenPlay) this.playIfIdle();
          return;
        }
        const stale = LP.mods.cache.readRadio(this.id, cacheSrv, cacheBase, true);
        if (stale) {
          this.applyItems(stale, quiet);
          if (thenPlay) this.playIfIdle();
        }
      }

      if (list && !quiet && !list.isFav() && list.spin) list.spin();

      if (LP.mods.search) LP.mods.search.cancel();

      const seq = ++this._seq;
      
      if (this._abort) { try { this._abort.abort(); } catch (e) {  } }
      const ac = new AbortController();
      this._abort = ac;
      
      try {
        
        const items = await LP.api.radio(this.id, target, ac.signal);
        if (seq !== this._seq || !this.on) return;
        if (items.length && LP.mods.cache) {
          LP.mods.cache.writeRadio(this.id, items, cacheSrv, cacheBase);
        }
        this.applyItems(items, quiet);
        if (thenPlay) this.playIfIdle();
        if (!items.length) say(LP.tip.radioEmpty, "bad");
        
        else if (opts && opts.manual && LP.mods.toast) LP.mods.toast.show(LP.tip.radioUpdated, "ok");
      } catch (e) {
        if (seq !== this._seq || (e && e.name === "AbortError")) return;
        
        if (list && !list.isFav()) {
          
          if (this.items.length) list.setData(this.items, LP.mods.playback ? LP.mods.playback.index : -1);
          else {
            list.setData([], -1);
            list.message(LP.tip.radioFail);
          }
        }
        say(LP.tip.reason(e), "bad");
      } finally {
        if (seq === this._seq) this._abort = null;
      }
    },
  };

  LP.mods.online = online;
}

{
  const TAG = /^\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/;
  const CJK = /[\u3400-\u9fff]/;

  function splitBilingual(text) {
    const hit = String(text).match(/^(.+?)\s*[（(]([^（）()]+)[）)]\s*$/);
    if (!hit) return text;
    const outer = hit[1].trim();
    const inner = hit[2].trim();
    if (!outer || !inner) return text;
    if (CJK.test(outer) === CJK.test(inner)) return text;
    return CJK.test(inner) ? outer + "\n" + inner : inner + "\n" + outer;
  }
  
  const AHEAD = 0.2;
  const ROLL_MS = 280;

  const lyrics = {
    ui: null,
    rows: [],        
    index: -1,
    on: true,        
    _rollBusy: false,
    _rollTimer: null,
    _rollIndex: -1,
    _token: 0,       

    mount(root) {
      const band = LP.el("div", "mp-lrc");
      const track = LP.el("div", "mp-lrc-track");
      band.append(track);
      const note = LP.el("div", "mp-lrc-note", "没有歌词");

      const full = LP.el("div", "mp-full");
      full.hidden = true;
      const closeBtn = LP.el("button", "mp-full-close", "×");
      closeBtn.type = "button";
      const fullBox = LP.el("div", "mp-full-lrc");
      const fullTrack = LP.el("div", "mp-full-track");
      const fullCur = LP.el("div", "mp-full-cur");
      const fullCurIn = LP.el("span", "mp-full-cur-in");
      fullCur.append(fullCurIn);
      fullBox.append(fullTrack, fullCur);

      const fullVol = LP.el("div", "mp-full-vol");
      fullVol.hidden = true;
      const fullTime = LP.el("div", "mp-full-time");
      fullTime.hidden = true;

      const fullFoot = LP.el("div", "mp-full-foot");
      const fullName = LP.el("div", "mp-full-name");
      const fullTitle = LP.el("span", "mp-full-title");
      const fullArtist = LP.el("span", "mp-full-artist");
      fullName.append(fullTitle, fullArtist);
      const fullBar = LP.el("div", "mp-full-bar");
      const btnPrev = LP.el("button", "mp-full-btn", "上一首");
      const btnPlay = LP.el("button", "mp-full-btn mp-full-play", "播放");
      const btnNext = LP.el("button", "mp-full-btn", "下一首");
      [btnPrev, btnPlay, btnNext].forEach((b) => { b.type = "button"; });
      fullBar.append(btnPrev, btnPlay, btnNext);
      fullFoot.append(fullName, fullBar);

      full.append(closeBtn, fullVol, fullTime, fullBox, fullFoot);
      root.append(band, note, full);

      this.ui = {
        band, track, note, full, closeBtn, fullBox, fullTrack, fullCur, fullCurIn,
        fullVol, fullTime, fullFoot, fullName, fullTitle, fullArtist, btnPrev, btnPlay, btnNext,
      };
      LP.onReset(() => {
        LP.pref.clear("lyric");          
        this.on = true;
        this.ui.band.hidden = false;
        if (LP.mods.controls && LP.mods.controls.ui) {
          LP.mods.controls.ui.btnLrc.classList.add("is-on");
        }
      });
      this.fullLrc = LP.pref.get("fullLrc", true) !== false;
      band.classList.toggle("is-hit", this.fullLrc);
      
      note.classList.toggle("is-hit", this.fullLrc);
      this.bindFull();
      
      this.on = !!LP.pref.get("lyric", true);
      band.hidden = !this.on;
      note.hidden = true;
      this.applyColor();
      
      if (LP.mods.controls && LP.mods.controls.ui) {
        LP.mods.controls.ui.btnLrc.classList.toggle("is-on", this.on);
      }
      return this;
    },

    bindFull() {
      const { band, full, fullBox, closeBtn, btnPrev, btnPlay, btnNext } = this.ui;

      const enter = () => { if (this.fullLrc) this.openFull(); };
      band.addEventListener("dblclick", enter);
      this.ui.note.addEventListener("dblclick", enter);

      closeBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        this.closeFull();
      });
      btnPlay.addEventListener("click", () => {
        if (LP.mods.playback) LP.mods.playback.toggle();
        this.syncHead();
      });
      btnPrev.addEventListener("click", () => { if (LP.mods.playback) LP.mods.playback.prev(); });
      btnNext.addEventListener("click", () => { if (LP.mods.playback) LP.mods.playback.next(false); });

      this.bindDrag(full);

      let relayoutTimer = 0;
      const relayout = () => {
        if (this.ui.full.hidden || !this.rows.length) return;
        const track = this.ui.fullTrack;
        const saved = track.style.transition;
        track.style.transition = "none";    
        this.paintFull(this.index < 0 ? 0 : this.index);
        void track.offsetHeight;            
        track.style.transition = saved;
        this.startFill();
      };
      const onResize = () => {
        clearTimeout(relayoutTimer);
        relayoutTimer = setTimeout(relayout, 120);
      };
      window.addEventListener("resize", onResize);
      
      if (window.visualViewport) window.visualViewport.addEventListener("resize", onResize);
    },

    bindDrag(full) {
      let drag = null;

      const inVolZone = (event) => {
        const rect = full.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        return x > rect.width * 0.8 && y > rect.height * 0.2 && y < rect.height * 0.8;
      };

      full.addEventListener("pointerdown", (event) => {
        if (event.target.closest && event.target.closest("button")) return;
        if (inVolZone(event)) {
          const rect = full.getBoundingClientRect();
          const vol = LP.mods.volumeRow ? LP.mods.volumeRow.value : 0.6;
          drag = { kind: "vol", y: event.clientY, v: vol, span: Math.max(120, rect.height * 0.6) };
          this.ui.fullVol.textContent = Math.round(vol * 100) + "%";
          this.ui.fullVol.hidden = false;
        } else {
          if (!this.rows.length) return;
          drag = { kind: "seek", y: event.clientY, startIdx: Math.max(0, this.index), idx: -1, active: false };
          cancelAnimationFrame(this._raf);       
        }
        try { full.setPointerCapture(event.pointerId); } catch (e) {  }
        event.preventDefault();
      });

      full.addEventListener("pointermove", (event) => {
        if (!drag) return;
        if (drag.kind === "vol") {
          const v = Math.max(0, Math.min(1, drag.v + (drag.y - event.clientY) / drag.span));
          if (LP.mods.volumeRow) LP.mods.volumeRow.setVolume(v);
          this.ui.fullVol.textContent = Math.round(v * 100) + "%";
          return;
        }

        if (!drag.active) {
          if (Math.abs(event.clientY - drag.y) < 6) return;
          drag.active = true;
          this.ui.fullTrack.classList.add("is-drag");
          
          this.ui.fullTrack.style.transition = "transform .12s ease";
          this.ui.fullTime.hidden = false;
        }

        const steps = Math.round((drag.y - event.clientY) / 44);
        const idx = Math.max(0, Math.min(this.rows.length - 1, drag.startIdx + steps));
        if (idx === drag.idx) return;
        drag.idx = idx;
        this.paintFull(idx);
        this.ui.fullTime.textContent = LP.clock(this.rows[idx].t);
      });

      const endDrag = () => {
        if (!drag) return;
        const d = drag;
        drag = null;
        if (d.kind === "vol") {
          this.ui.fullVol.hidden = true;
          return;
        }
        this.ui.fullTrack.classList.remove("is-drag");
        this.ui.fullTrack.style.transition = "";
        this.ui.fullTime.hidden = true;
        if (!d.active || d.idx < 0) {        
          this.paintFull(this.index);
          this.startFill();
          return;
        }
        const row = this.rows[d.idx];
        const audio = LP.mods.playback && LP.mods.playback.audio;
        this.index = d.idx;
        this.paintFull(d.idx);
        if (row && audio) audio.currentTime = row.t;
        this.paint(true);
        this.startFill();
      };
      full.addEventListener("pointerup", endDrag);
      full.addEventListener("pointercancel", endDrag);
    },

    syncHead() {
      const p = LP.mods.playback;
      const item = p && p.current ? p.current() : null;
      
      this.ui.fullTitle.textContent = (item && (item.title || item.name)) || LP.tip.noTrack;
      this.ui.fullArtist.textContent = (item && item.artist) || "";
      this.ui.btnPlay.textContent = (p && p.audio && !p.audio.paused) ? "暂停" : "播放";
    },

    openFull() {
      if (!this.rows.length) {
        
        this.ui.full.hidden = false;
        this.ui.fullTrack.textContent = "";
        this.ui.fullCurIn.textContent = LP.tip.noLyrics;
        this.ui.fullCurIn.style.removeProperty("--fill");
        this.syncHead();
        return this;
      }
      const { full, fullTrack } = this.ui;
      
      const token = String(this._lrcToken || "");
      if (fullTrack.dataset.token !== token) {
        fullTrack.dataset.token = token;
        fullTrack.textContent = "";
        const frag = document.createDocumentFragment();
        this.rows.forEach((row) => {
          const cell = LP.el("div", "mp-full-cell", row.text || "");
          if (String(row.text || "").indexOf("\n") >= 0) cell.classList.add("is-two");
          frag.append(cell);
        });
        fullTrack.append(frag);
      }
      full.hidden = false;
      this.syncHead();
      this.paintFull(this.index < 0 ? 0 : this.index);
      this.startFill();
      return this;
    },

    closeFull() {
      const full = this.ui.full;
      if (!full || full.hidden) return;
      full.hidden = true;
      cancelAnimationFrame(this._raf);
      this._raf = 0;
      this.ui.fullVol.hidden = true;
      this.ui.fullTime.hidden = true;
      
      this.paint(true);
    },

    anchorY(index) {
      const box = this.ui.fullBox.clientHeight;
      const cell = this.ui.fullTrack.children[index];
      if (!cell) return 0;
      return box / 2 - (cell.offsetTop + cell.offsetHeight / 2);
    },

    markCurrent(index) {
      const cells = this.ui.fullTrack.children;
      const row = this.rows[index];
      if (!cells[index] || !row) return;
      for (let i = 0; i < cells.length; i += 1) cells[i].classList.toggle("is-cur", i === index);
      this.ui.fullCurIn.textContent = row.text || "";
    },

    paintFull(index) {
      if (!this.ui.fullTrack.children[index]) return;
      this.ui.fullTrack.style.transform = "translateY(" + this.anchorY(index) + "px)";
      this.markCurrent(index);
      
      this.ui.fullCurIn.style.removeProperty("--fill");
    },

    startFill() {
      cancelAnimationFrame(this._raf);
      const step = () => {
        if (this.ui.full.hidden) return;
        this.paintFill();
        this._raf = requestAnimationFrame(step);
      };
      this._raf = requestAnimationFrame(step);
      return this;
    },

    paintFill() {
      const audio = LP.mods.playback && LP.mods.playback.audio;
      if (!audio || !this.rows.length) return;
      const raw = audio.currentTime || 0;
      const wall = window.performance ? window.performance.now() : Date.now();
      if (this._fillT === undefined || Math.abs(raw - this._fillT) > 0.003) {
        this._fillT = raw;
        this._fillWall = wall;
      }
      
      const smooth = raw + Math.min(0.2, Math.max(0, (wall - this._fillWall) / 1000));
      const offset = Number(LP.pref.get("lrcOffset", 0)) || 0;
      const now = smooth + AHEAD - offset;

      const idx = this.follow(now);
      if (idx < 0) return;
      const next = this.rows[idx + 1];
      const end = next ? next.t : (audio.duration || now + 4);
      const span = end - this.rows[idx].t;
      const pct = span > 0 ? Math.max(0, Math.min(1, (now - this.rows[idx].t) / span)) * 100 : 0;
      this.ui.fullCurIn.style.setProperty("--fill", pct.toFixed(1));
    },

    applyColor() {
      
      if (!this.ui) return;
      const color = String(LP.pref.get("lrcColor", "__default__") || "__default__");
      const root = LP.rootEl();
      const solid = color !== "__default__";
      if (solid) root.style.setProperty("--mp-lrc", color);
      else root.style.removeProperty("--mp-lrc");
      
      this.ui.band.classList.toggle("is-solid", solid);
      this.ui.full.classList.toggle("is-solid", solid);
    },

    setFullLrc(on, persist) {
      this.fullLrc = !!on;
      if (persist !== false) LP.pref.set("fullLrc", this.fullLrc);
      if (!this.ui) return;                 
      this.ui.band.classList.toggle("is-hit", this.fullLrc);
      this.ui.note.classList.toggle("is-hit", this.fullLrc);
      if (!this.fullLrc) this.closeFull();
    },

    toggle() {
      this.on = !this.on;
      LP.pref.set("lyric", this.on);
      this.ui.band.hidden = !this.on;
      if (!this.on) this.ui.note.hidden = true;
      else if (this.rows.length) this.paint(true);
      else if (LP.mods.playback && LP.mods.playback.current()) this.ui.note.hidden = false;
      if (LP.mods.controls && LP.mods.controls.ui) {
        LP.mods.controls.ui.btnLrc.classList.toggle("is-on", this.on);
      }
      return this.on;
    },

    lrcUrlOf(track) {
      const direct = String((track && track.lrc) || "");
      if (direct) return direct;
      const id = track && track.id;
      const api = LP.api;
      if (!id || !api) return "";
      const online = LP.mods.online && LP.mods.online.on;
      
      const own = online && LP.mods.online.baseNow ? LP.mods.online.baseNow() : api.base();
      const base = api.absBase(own || api.base());
      if (!base) return "";
      const srvOwn = online && LP.mods.online.serverNow ? LP.mods.online.serverNow() : "";
      const server = String((track && track.server) || srvOwn || api.server() || "netease");
      const sep = base.indexOf("?") >= 0 ? "&" : "?";
      return base + sep + "server=" + encodeURIComponent(server)
        + "&type=lrc&id=" + encodeURIComponent(id);
    },

    async setTrack(item) {

      const key = item && LP.api && LP.api.trackKey ? LP.api.trackKey(item) : "";
      if (key && this._trackKey === key && this.rows && this.rows.length) return;
      this._trackKey = key;
      this._track = item;
      const token = ++this._token;
      
      const wasFull = !this.ui.full.hidden;
      
      if (wasFull) {
        this.ui.fullTrack.textContent = "";
        this.ui.fullCurIn.textContent = "";
        this.ui.fullCurIn.style.removeProperty("--fill");
      }
      this.rows = [];
      this._lrcToken = "";
      this.index = -1;
      this._rollIndex = -1;
      this.stopRoll();
      this.ui.track.textContent = "";

      const url = this.lrcUrlOf(item);
      if (!url) {
        this.setNote(LP.tip.noLyrics);
        if (wasFull) this.openFull();
        return;
      }

      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const text = await res.text();
        if (token !== this._token) return;            
        
        let body = text;
        try {
          const data = JSON.parse(text);
          if (Array.isArray(data)) body = data.map((x) => (x && x.lyric) || "").join("\n");
          else if (data && data.lyric) body = String(data.lyric);
        } catch (e) {  }
        const rows = this.parse(body);
        if (!rows.length) {
          
          const peek = String(body).replace(/\s+/g, " ").trim().slice(0, 30);
          this.setNote(peek || LP.tip.noLyrics);
          if (wasFull) this.openFull();
          return;
        }
        this.rows = rows;

        this._lrcToken = this._trackKey + ":" + rows.length + ":" + String((rows[0] && rows[0].text) || "").slice(0, 8)
          + ":" + (this.twoOff() ? "one" : "two");
        this.ui.note.hidden = true;
        this.paint(true);
        if (wasFull) this.openFull();
      } catch (e) {
        if (token !== this._token) return;
        this.setNote(LP.tip.lyricsFail);
        if (wasFull) this.openFull();
      }
    },

    setNote(text) {
      this.rows = [];
      this.ui.track.textContent = "";
      this.ui.band.hidden = true;
      this.ui.note.textContent = text;
      this.ui.note.hidden = !this.on;
    },

    parse(text) {
      const rows = [];
      String(text || "").split("\n").forEach((line) => {
        const stamps = [];
        let rest = line;
        for (;;) {
          const hit = rest.match(TAG);
          if (!hit) break;
          stamps.push(Number(hit[1]) * 60 + Number(hit[2]) + Number("0." + (hit[3] || 0)));
          rest = rest.slice(hit[0].length);
        }
        if (!stamps.length) return;
        const words = rest.trim();
        if (!words) return;
        
        stamps.forEach((t, k) => rows.push({ t, text: words, k }));
      });

      rows.sort((a, b) => a.t - b.t || a.k - b.k);

      const out = [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        let j = i + 1;
        while (j < rows.length && Math.abs(rows[j].t - row.t) < 0.02) j += 1;
        if (j - i >= 2) {
          
          const group = rows.slice(i, j);
          const notCn = group.filter((r) => !CJK.test(r.text));
          const cn = group.filter((r) => CJK.test(r.text));
          const lines = notCn.concat(cn).map((r) => String(r.text || "")).filter(Boolean);
          out.push({ t: row.t, text: lines.length ? lines.join("\n") : row.text });
          i = j - 1;
          continue;
        }
        const next = rows[i + 1];
        if (next && next.t - row.t < 0.6 && CJK.test(row.text) !== CJK.test(next.text)) {
          out.push({ t: row.t, text: CJK.test(next.text) ? row.text + "\n" + next.text : next.text + "\n" + row.text });
          i += 1;
          continue;
        }
        out.push({ t: row.t, text: row.text });
      }

      return out.map((row) => {
        const split = splitBilingual(row.text);
        return split === row.text ? row : { t: row.t, text: split };
      });
    },

    follow(now) {
      if (!this.rows.length) return -1;
      
      let lo = 0;
      let hi = this.rows.length - 1;
      let idx = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (this.rows[mid].t <= now) { idx = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      if (idx !== this.index) {
        this.index = idx;
        this.paint(false);                          
        if (!this.ui.full.hidden) this.paintFull(idx);  
      }
      return idx;
    },

    sync() {
      const audio = LP.mods.playback && LP.mods.playback.audio;
      if (!audio || !this.rows.length || !this.on) return;
      const offset = Number(LP.pref.get("lrcOffset", 0)) || 0;
      this.follow((audio.currentTime || 0) + AHEAD - offset);
    },

    paint(force) {
      if (!this.rows.length) return;
      if (this.index < 0) this.index = 0;
      const cur = this.rows[this.index];
      const next = this.rows[this.index + 1];
      this.roll(String((cur && cur.text) || ""), String((next && next.text) || ""), this.index, force);
    },

    stopRoll() {
      clearTimeout(this._rollTimer);
      this._rollBusy = false;
      const track = this.ui.track;
      track.style.transition = "none";
      track.style.transform = "translateY(0)";
    },

    roll(curText, nextText, index, force) {
      const band = this.ui.band;
      const track = this.ui.track;
      band.hidden = !this.on;
      if (!this.on) return;
      this.ui.note.hidden = true;

      const curTwo = String(curText).indexOf("\n") >= 0;
      band.classList.toggle("is-single", this.twoOff() && !curTwo);

      const slide = !force && !this._rollBusy && this._rollIndex === index - 1
        && track.children.length === 2;
      clearTimeout(this._rollTimer);

      if (slide) {
        this._rollBusy = true;
        const first = track.children[0];
        const second = track.children[1];
        first.classList.add("is-next");
        if (second) second.classList.remove("is-next");
        const nextTwo = !!(second && second.classList.contains("is-two"));
        band.classList.toggle("is-single", this.twoOff() && !nextTwo);
        const h = first.offsetHeight || 0;

        track.style.transition = "none";
        track.style.transform = "translateY(0)";
        void track.offsetHeight;
        track.style.transition = "transform " + ROLL_MS + "ms ease";
        track.style.transform = "translateY(-" + h + "px)";
        this._rollTimer = setTimeout(() => {
          track.style.transition = "none";
          track.style.transform = "translateY(0)";
          if (track.firstElementChild) track.removeChild(track.firstElementChild);
          const cell = this.makeCell(nextText);
          cell.classList.add("is-next");
          track.append(cell);
          void track.offsetHeight;
          track.style.transition = "";
          this._rollBusy = false;
          this.measureCell(track.firstElementChild);
        }, ROLL_MS + 20);
      } else {
        this._rollBusy = false;
        track.style.transition = "none";
        track.style.transform = "translateY(0)";
        track.textContent = "";
        const a = this.makeCell(curText);
        const b = this.makeCell(nextText);
        b.classList.add("is-next");
        track.append(a, b);
        void track.offsetHeight;
        track.style.transition = "";
        this.measureCell(track.firstElementChild);
      }
      this._rollIndex = index;
    },

    twoOff() {
      return LP.pref.get("lrcTwo", true) === false;
    },

    makeCell(text) {
      const cell = LP.el("div", "mp-lrc-cell");
      if (String(text).indexOf("\n") >= 0) cell.classList.add("is-two");
      cell.append(LP.el("span", "mp-lrc-txt", text || ""));
      return cell;
    },

    measureCell(cell) {
      if (!cell || cell.classList.contains("is-two")) return;
      const txt = cell.querySelector(".mp-lrc-txt");
      if (!txt) return;
      cell.classList.remove("is-scroll");
      cell.style.removeProperty("--lrc-shift");
      cell.style.removeProperty("--lrc-dur");
      const over = txt.scrollWidth - cell.clientWidth;
      if (over <= 2) return;
      cell.style.setProperty("--lrc-shift", "-" + over + "px");
      cell.style.setProperty("--lrc-dur", Math.max(4, Math.round(txt.scrollWidth / 40)) + "s");
      cell.classList.add("is-scroll");
    },
  };

  LP.mods.lyrics = lyrics;
}

{
  const DOTS = ["__default__", "#3b3229", "#7d4423", "#b08a5a", "#a05a4a", "#5a7fb0", "#5a9a8a", "#8a7bb0"];

  const lrcColor = {
    ui: null,

    mount(body) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "歌词色"));

      const wrap = LP.el("span", "mp-set-dots");
      const dots = DOTS.map((color) => {
        const dot = LP.el("button", "mp-set-dot");
        dot.type = "button";
        dot.dataset.color = color;
        dot.style.background = color === "__default__"
          ? "linear-gradient(90deg, #7d4423 0%, #c08a52 45%, #9a5f3c 100%)"
          : color;
        dot.title = color === "__default__" ? "默认（暖色渐变）" : color;
        dot.addEventListener("click", (event) => {
          event.stopPropagation();
          this.closeWheel();
          this.set(color);
        });
        wrap.append(dot);
        return dot;
      });

      const custom = LP.el("button", "mp-set-dot mp-set-dot-custom");
      custom.type = "button";
      custom.title = "自定义歌词色";
      wrap.append(custom);

      const wheel = LP.el("div", "mp-set-wheel");
      const hue = document.createElement("input");
      hue.type = "range"; hue.min = "0"; hue.max = "360"; hue.step = "1"; hue.value = "28";
      hue.className = "mp-set-slider mp-set-hue";
      const lum = document.createElement("input");
      lum.type = "range"; lum.min = "15"; lum.max = "85"; lum.step = "1"; lum.value = "40";
      lum.className = "mp-set-slider mp-set-lum";
      wheel.append(hue, lum);

      custom.addEventListener("click", (event) => {
        event.stopPropagation();
        if (wheel.classList.contains("is-open")) this.closeWheel();
        else this.openWheel();
      });
      hue.addEventListener("input", () => this.paintWheel());
      lum.addEventListener("input", () => this.paintWheel());

      row.append(wrap);

      body.append(row, wheel);
      this.ui = { row, wrap, dots, custom, wheel, hue, lum };

      LP.onReset(() => {
        LP.pref.clear("lrcColor");
        this.paint();
      });
      this.paint();
      return this;
    },

    openWheel() {
      const color = String(LP.pref.get("lrcColor", "") || "");
      const hit = /^hsl\((\d+)\s+(\d+)%\s+(\d+)%\)$/.exec(color);
      if (hit) {
        this.ui.hue.value = hit[1];
        this.ui.lum.value = hit[3];
      }
      this.ui.wheel.classList.add("is-open");
      this.ui.custom.classList.add("is-on");
    },

    closeWheel() {
      this.ui.wheel.classList.remove("is-open");
      const color = String(LP.pref.get("lrcColor", "") || "");
      if (this.ui.dots.some((dot) => dot.dataset.color === color)) {
        this.ui.custom.classList.remove("is-on");
      }
    },

    wheelColor() {
      return "hsl(" + Number(this.ui.hue.value) + " 55% " + Number(this.ui.lum.value) + "%)";
    },

    paintWheel() {
      this.set(this.wheelColor());
    },

    set(color) {
      LP.pref.set("lrcColor", color);
      this.paint();
    },

    paint() {
      const color = String(LP.pref.get("lrcColor", "__default__") || "__default__");
      const isPreset = this.ui.dots.some((dot) => dot.dataset.color === color);
      this.ui.dots.forEach((dot) => {
        dot.classList.toggle("is-on", dot.dataset.color === color);
      });
      
      this.ui.custom.classList.toggle("is-on", !isPreset || this.ui.wheel.classList.contains("is-open"));
      this.ui.custom.style.background = isPreset ? "" : color;
      if (LP.mods.lyrics) LP.mods.lyrics.applyColor();
    },
  };

  LP.mods.lrcColor = lrcColor;
}

{
  const STEP = 0.5;
  const MIN = -5;
  const MAX = 5;

  const lrcOffset = {
    ui: null,

    mount(body) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "歌词校准"));

      const box = LP.el("span", "mp-set-offset");
      const down = LP.el("button", "mp-set-step", "−");
      down.type = "button";
      down.title = "歌词早一点";
      const val = LP.el("span", "mp-set-offset-val", "0.0s");
      const up = LP.el("button", "mp-set-step", "+");
      up.type = "button";
      up.title = "歌词晚一点";
      box.append(down, val, up);
      row.append(box);
      
      body.append(row);
      this.ui = { row, down, val, up };

      [down, up].forEach((btn) => {
        const on = () => btn.classList.add("is-press");
        const off = () => btn.classList.remove("is-press");
        btn.addEventListener("pointerdown", on);
        ["pointerup", "pointercancel", "pointerleave"].forEach((name) => btn.addEventListener(name, off));
      });

      down.addEventListener("click", (event) => {
        event.stopPropagation();
        this.step(-STEP);
      });
      up.addEventListener("click", (event) => {
        event.stopPropagation();
        this.step(STEP);
      });

      LP.onReset(() => {
        LP.pref.clear("lrcOffset");
        this.paint();
      });
      this.paint();
      return this;
    },

    step(delta) {
      const now = Number(LP.pref.get("lrcOffset", 0)) || 0;
      
      const next = Math.max(MIN, Math.min(MAX, Math.round((now + delta) * 10) / 10));
      LP.pref.set("lrcOffset", next);
      this.paint();
      if (LP.mods.lyrics) LP.mods.lyrics.sync();
    },

    paint() {
      const value = Number(LP.pref.get("lrcOffset", 0)) || 0;
      this.ui.val.textContent = (value > 0 ? "+" : "") + value.toFixed(1) + "s";
    },
  };

  LP.mods.lrcOffset = lrcOffset;
}

{
  const STEP = 0.05;

  const keys = {
    on: true,

    mount() {
      this.on = LP.pref.get("keys", true) !== false;
      document.addEventListener("keydown", (event) => this.handle(event));
      return this;
    },

    set(on, persist) {
      this.on = !!on;
      if (persist !== false) LP.pref.set("keys", this.on);
    },

    canHandle(event) {
      if (!this.on) return false;
      if (!LP.mods.capsule || !LP.mods.capsule.isOpen()) return false;
      const el = event.target;
      const tag = el && el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return false;
      
      if (tag === "BUTTON" || tag === "A") return false;
      if (el && el.isContentEditable) return false;
      return true;
    },

    handle(event) {
      if (!this.canHandle(event)) return;
      const p = LP.mods.playback;
      if (event.code === "Space" || event.key === " ") {
        event.preventDefault();
        if (p) p.toggle();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (p) p.next(false);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (p) p.prev();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        this.nudge(STEP);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        this.nudge(-STEP);
      } else if (event.key === "/") {
        event.preventDefault();
        this.openSearch();
      }
    },

    nudge(delta) {
      const vol = LP.mods.volumeRow;
      if (vol) vol.setVolume((Number(vol.value) || 0) + delta);
    },

    openSearch() {
      const list = LP.mods.list;
      if (!list) return;
      
      if (!list.isOpen()) list.show(list.items, list.current, { keep: true });
      if (!list.isOpen()) return;
      list.ui.search.focus();
    },
  };

  LP.mods.keys = keys;
}

{
  const LOCAL = "favs";          
  
  const ONLINE = "online-favs";
  const ONLINE_OLD = "fav-online";   

  const fav = {
    keyOf(item) {
      const title = String((item && (item.title || item.name)) || "").trim().toLowerCase();
      const artist = String((item && (item.artist || item.author)) || "").trim().toLowerCase();
      return title + "|" + artist;
    },

    idOf(item) {
      if (!item) return "";
      if (item.id) return String(item.id);
      const hit = /[?&]id=([^&]+)/.exec(String(item.url || ""));
      return hit ? decodeURIComponent(hit[1]) : "";
    },

    local() {
      const raw = LP.pref.get(LOCAL, []);
      return Array.isArray(raw) ? raw.map(String).filter(Boolean) : [];
    },

    online() {
      const main = LP.pref.get(ONLINE, []);
      const old = LP.pref.get(ONLINE_OLD, []);
      const merged = [];
      const seen = {};
      [main, old].forEach((list) => {
        if (!Array.isArray(list)) return;
        list.forEach((x) => {
          if (!x || !x.id) return;
          const key = String(x.id);
          if (seen[key]) return;
          seen[key] = true;
          merged.push(x);
        });
      });
      
      if (Array.isArray(old) && old.length) {
        LP.pref.set(ONLINE, merged);
        LP.pref.clear(ONLINE_OLD);
      }
      return merged;
    },

    idKeyOf(item) {
      const id = this.idOf(item);
      return id ? "id:" + id : "";
    },

    begin() {
      this._snapOnline = this.online();
      this._snapLocal = this.local();
      this._snapId = {};
      this._snapOnline.forEach((x) => { this._snapId[String(x.id)] = true; });
      this._snapSet = {};
      this._snapLocal.forEach((k) => { this._snapSet[String(k)] = true; });
    },

    end() {
      this._snapOnline = null;
      this._snapLocal = null;
      this._snapId = null;
      this._snapSet = null;
    },

    has(item, remote) {
      if (!item) return false;
      if (remote) {
        const id = this.idOf(item);
        if (!id) return false;
        if (this._snapId) return !!this._snapId[String(id)];
        return this.online().some((x) => String(x.id) === id);
      }
      if (this._snapSet) {
        const idk2 = this.idKeyOf(item);
        if (idk2 && this._snapSet[idk2]) return true;
        return !!this._snapSet[this.keyOf(item)];
      }
      const list = this.local();
      const idk = this.idKeyOf(item);
      if (idk && list.indexOf(idk) >= 0) return true;
      
      return list.indexOf(this.keyOf(item)) >= 0;
    },

    toggle(item, remote) {
      if (!item) return false;
      if (remote) {
        const id = this.idOf(item);

        if (!id) return false;
        const list = this.online();
        const at = list.findIndex((x) => String(x.id) === id);
        if (at >= 0) {
          list.splice(at, 1);
          LP.pref.set(ONLINE, list);
          return false;
        }
        list.push({
          title: String(item.title || ""),
          artist: String(item.artist || ""),
          id,
          
          server: String((item.server || (LP.mods.serverRow && LP.mods.serverRow.value())) || "netease"),
          pic: String(item.pic || ""),
          lrc: String(item.lrc || ""),
          url: String(item.url || ""),
          
          album: String(item.album || ""),
          dur: Number(item.dur) || 0,
        });
        LP.pref.set(ONLINE, list);
        return true;
      }

      const key = this.keyOf(item);
      const idk = this.idKeyOf(item);
      const list = this.local();
      const atId = idk ? list.indexOf(idk) : -1;
      const atKey = list.indexOf(key);
      if (atId >= 0 || atKey >= 0) {
        
        if (atId >= 0) list.splice(atId, 1);
        const again = list.indexOf(key);
        if (again >= 0) list.splice(again, 1);
        LP.pref.set(LOCAL, list);
        return false;
      }
      list.push(idk || key);
      LP.pref.set(LOCAL, list);
      return true;
    },

    async repair(item) {
      const api = LP.api;
      if (!item || !item.url || !api) return null;
      const id = this.idOf(item);
      if (!id) return null;
      const list = this.online();
      const saved = list.find((x) => String(x.id) === id);
      if (!saved) return null;
      this._tried = this._tried || {};
      if (this._tried[id]) return null;
      this._tried[id] = true;

      const title = String(saved.title || "").trim();
      const artist = String(saved.artist || "").trim();
      if (!title) return null;
      const server = String(saved.server || api.server() || "netease");
      const base = api.absBase(api.base());
      if (!base) return null;
      const at = (type, useId) => api.addr(type, useId, { server, base });

      let data = null;
      try {
        data = await api.getJSON(at("search", title));
      } catch (e) {
        return null;
      }
      if (!Array.isArray(data)) return null;
      const hit = data.find((x) => String((x.name || x.title) || "").trim() === title
        && String((x.artist || x.author) || "").trim() === artist);
      if (!hit) return null;
      const next = api.parseId(hit.url);
      if (!next.id) return null;

      const fresh = this.online();
      const slot = fresh.find((x) => String(x.id) === id);
      if (!slot) return null;            
      slot.id = next.id;
      slot.pic = String(api.pic({ id: next.id, server: server, pic: hit.pic }) || "");
      slot.lrc = String(hit.lrc || at("lrc", next.id));
      slot.url = String(hit.url || at("url", next.id));
      LP.pref.set(ONLINE, fresh);
      return { url: slot.url, pic: slot.pic, lrc: slot.lrc };
    },

    onlineItems() {
      return this.online().map((x) => ({
        title: x.title || "",
        artist: x.artist || "",
        pic: x.pic || "",
        lrc: x.lrc || "",
        url: x.url || "",
        
        id: String(x.id || ""),
        server: String(x.server || ""),
        album: String(x.album || ""),
        dur: Number(x.dur) || 0,
      
      })).filter((x) => x.url || x.id);
    },
  };

  LP.onReset(() => { fav._tried = null; });

  LP.mods.fav = fav;
}

{
  const RADIO_TTL = 6 * 60 * 60 * 1000;
  const SEARCH_TTL = 24 * 60 * 60 * 1000;
  const SEARCH_MAX = 20;
  const RADIO_MAX = 10;
  const CHARTS_MAX = 8;

  const cache = {

    _radioKey(id, srv, base) {
      return [String(id), String(srv || ""), String(base || "")].join("|");
    },

    readRadio(id, srv, base, stale) {
      const data = LP.pref.get("radio-cache", null);
      if (!data || !data.items) return null;
      const one = data.items[this._radioKey(id, srv, base)];
      if (!one || !Array.isArray(one.list) || !one.list.length) return null;
      if (!stale && one.at && Date.now() - Number(one.at) > RADIO_TTL) return null;
      return one.list;
    },

    writeRadio(id, list, srv, base) {
      if (!Array.isArray(list) || !list.length) return;
      const data = LP.pref.get("radio-cache", null) || {};
      const items = (data && data.items) || {};
      items[this._radioKey(id, srv, base)] = { at: Date.now(), list: list };
      
      const keys = Object.keys(items);
      while (keys.length > RADIO_MAX) delete items[keys.shift()];
      LP.pref.set("radio-cache", { items: items });
    },

    readTracks(key) {
      const data = LP.pref.get("tracks-cache", null);
      if (!data || data.key !== key || !Array.isArray(data.tracks) || !data.tracks.length) return null;
      if (Date.now() - Number(data.at || 0) > RADIO_TTL) return null;
      return data.tracks;
    },

    writeTracks(key, tracks) {
      if (!Array.isArray(tracks) || !tracks.length) return;
      LP.pref.set("tracks-cache", { key: key, at: Date.now(), tracks: tracks });
    },

    readCharts(srv) {
      const data = LP.pref.get("charts", null);
      if (!data || !data.items) return null;
      const one = data.items[String(srv)];
      if (!one || !Array.isArray(one.list) || !one.list.length) return null;
      return one;
    },

    writeCharts(srv, list) {
      if (!Array.isArray(list) || !list.length) return;
      const data = LP.pref.get("charts", null) || {};
      const items = (data && data.items) || {};
      items[String(srv)] = { at: Date.now(), list: list };
      const keys = Object.keys(items);
      while (keys.length > CHARTS_MAX) delete items[keys.shift()];
      LP.pref.set("charts", { items: items });
    },

    readKugouPics() {
      const data = LP.pref.get("kugouPics", null);
      return data && typeof data === "object" ? data : {};
    },

    writeKugouPics(map) {
      if (!map || typeof map !== "object") return;
      LP.pref.set("kugouPics", map);
    },

    readSearch(key) {
      const data = LP.pref.get("search-cache", null);
      if (!data || !data.items) return null;
      const one = data.items[key];
      if (Array.isArray(one)) return one.length ? one : null;
      if (!one || !Array.isArray(one.list) || !one.list.length) return null;
      if (Date.now() - Number(one.at || 0) > SEARCH_TTL) return null;
      return one.list;
    },

    writeSearch(key, list) {
      if (!Array.isArray(list) || !list.length) return;
      const data = LP.pref.get("search-cache", null) || {};
      const items = (data && data.items) || {};
      items[key] = { at: Date.now(), list: list };
      
      const keys = Object.keys(items);
      while (keys.length > SEARCH_MAX) delete items[keys.shift()];
      LP.pref.set("search-cache", { items: items });
    },
  };

  LP.mods.cache = cache;
}

{
  const HOLD = 2000;
  const FADE = 200;

  const toast = {
    ui: null,
    _timer: null,

    mount(root) {
      const node = LP.el("div", "mp-toast");
      node.hidden = true;
      root.append(node);
      this.ui = { node };
      return this;
    },

    show(text) {
      if (!this.ui) return;
      const node = this.ui.node;
      const msg = String(text || "");
      clearTimeout(this._timer);
      if (!msg) { node.hidden = true; return; }

      node.textContent = msg;
      node.hidden = false;
      
      node.classList.remove("is-in");
      void node.offsetWidth;
      node.classList.add("is-in");

      this._timer = setTimeout(() => {
        node.classList.remove("is-in");
        this._timer = setTimeout(() => { node.hidden = true; }, FADE);
      }, HOLD);
    },

    hide() {
      clearTimeout(this._timer);
      if (!this.ui) return;
      this.ui.node.classList.remove("is-in");
      this.ui.node.hidden = true;
    },
  };

  LP.mods.toast = toast;
}

{
  const media = {
    ui: null,

    mount() {
      if (!("mediaSession" in navigator)) return null;

      const bind = (name, fn) => {
        try { navigator.mediaSession.setActionHandler(name, fn); } catch (e) {  }
      };

      const playback = () => LP.mods.playback;
      bind("play", () => {
        const p = playback();
        if (p && p.audio && p.audio.paused) p.toggle();
      });
      bind("pause", () => {
        const p = playback();
        if (p && p.audio && !p.audio.paused) p.toggle();
      });
      
      bind("previoustrack", () => { const p = playback(); if (p) p.prev(); });
      bind("nexttrack", () => { const p = playback(); if (p) p.next(); });
      bind("seekto", (detail) => {
        const p = playback();
        if (p && p.audio && detail && typeof detail.seekTime === "number") {
          const end = Number(p.audio.duration) || 0;
          const to = Math.max(0, end ? Math.min(end, detail.seekTime) : detail.seekTime);
          p.audio.currentTime = to;
          
          if (p.paintProgress) p.paintProgress();
        }
      });
      
      bind("seekbackward", () => { const p = playback(); if (p) p.seekStep(-10); });
      bind("seekforward", () => { const p = playback(); if (p) p.seekStep(10); });

      this.ui = { ok: true };
      return this;
    },

    setTrack(item) {
      if (!this.ui || !item) return;
      const info = {
        title: String(item.title || item.name || ""),
        artist: String(item.artist || item.author || ""),
        album: "",
      };
      const art = String(item.pic || "");
      if (art) info.artwork = [{ src: art, sizes: "512x512", type: "image/jpeg" }];
      try {
        if (typeof window.MediaMetadata === "function") {
          navigator.mediaSession.metadata = new window.MediaMetadata(info);
        }
      } catch (e) {  }
    },

    clear() {
      if (!this.ui) return;
      try {
        if (typeof window.MediaMetadata === "function") navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = "none";
      } catch (e) {  }
    },

    setPlaying(on) {
      if (!this.ui) return;
      try { navigator.mediaSession.playbackState = on ? "playing" : "paused"; } catch (e) {  }
      this.setPosition();
    },

    setPosition() {
      if (!this.ui || !navigator.mediaSession || !navigator.mediaSession.setPositionState) return;
      const p = LP.mods.playback;
      const audio = p && p.audio;
      if (!audio) return;
      const dur = Number(audio.duration) || 0;
      if (!(dur > 0) || !isFinite(dur)) return;
      const pos = Math.max(0, Math.min(dur, Number(audio.currentTime) || 0));
      try {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate: audio.playbackRate || 1,
          position: pos,
        });
      } catch (e) {  }
    },
  };

  LP.mods.media = media;
}

{

  const OPTIONS = {
    playlist: "playlist",    
    meting: "meting",        
    server: "server",        
    theme: "theme",          
    "lrc-color": "lrcColor", 
    type: "type",            
    radio: "radio",          
  };

  function knownServers() {
    const row = LP.mods.serverRow;
    if (row && row.SOURCES && row.SOURCES.length) return row.SOURCES.map(([value]) => value);
    const list = (LP.sources && LP.sources.get ? LP.sources.get().servers : []) || [];
    return list.filter((x) => x && x.id).map((x) => String(x.id));
  }
  const TYPES = ["playlist", "song", "album", "search", "artist"];

  function textOf(value) {
    const text = String(value).trim();
    return text === "" ? undefined : text;
  }

  function cleanOf(key, value) {
    switch (key) {
      case "meting": {
        const text = textOf(value);
        return text === undefined || /^https?:\/\//i.test(text) ? text : undefined;
      }
      case "server": {
        const text = textOf(value);
        if (text === undefined) return undefined;
        const lower = text.toLowerCase();
        return knownServers().indexOf(lower) >= 0 ? lower : undefined;
      }
      case "type": {
        const text = textOf(value);
        if (text === undefined) return undefined;
        const lower = text.toLowerCase();
        return TYPES.indexOf(lower) >= 0 ? lower : undefined;
      }
      case "theme":
      case "lrcColor":
      case "playlist":
      case "radio":
        return textOf(value);
      default:
        return value;
    }
  }

  const boot = {
    options: null,

    pickOpts(opts) {
      const out = {};
      Object.keys(OPTIONS).forEach((name) => {
        const key = OPTIONS[name];
        if (Object.prototype.hasOwnProperty.call(opts, key)) out[key] = opts[key];
        else if (Object.prototype.hasOwnProperty.call(opts, name)) out[key] = opts[name];
      });
      return out;
    },

    applyOptions(values) {
      if (!values) return;
      Object.keys(OPTIONS).forEach((name) => {
        const key = OPTIONS[name];
        if (!Object.prototype.hasOwnProperty.call(values, key)) return;
        if (LP.pref.get(key) !== undefined) return;
        const value = cleanOf(key, values[key]);
        if (value === undefined) return;
        LP.pref.set(key, value);
        
        if (key === "meting" && LP.pref.get("onlineMeting") === undefined) {
          LP.pref.set("onlineMeting", value);
        }
        if (key === "server" && LP.pref.get("onlineServer") === undefined) {
          LP.pref.set("onlineServer", value);
        }
      });
    },

    run(root, opts) {
      const host = root || LP.rootEl();

      LP.mods.circle.mount(host);
      LP.mods.phase.mount();                 
      const capsule = LP.mods.capsule.mount(host);
      const content = LP.mods.content.mount(capsule.ui.panel);
      LP.mods.controls.mount(content.ui.inner);
      const modes = LP.mods.modes.mount(content.ui.foot);

      document.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
        const el = event.target;
        if (!el || !el.matches || !el.classList) return;
        
        if (el.dataset && el.dataset.enterReload === "1") {
          event.preventDefault();
          const same = String(el.value || "").trim() === String(LP.pref.get("sourcesUrl", "") || "");
          el.blur();
          if (same) window.setTimeout(() => { try { location.reload(); } catch (e) {  } }, 100);
          return;
        }
        if (!el.classList.contains("mp-set-input") && !el.classList.contains("mp-pick-input")) return;
        event.preventDefault();
        el.blur();
      }, true);

      const settings = LP.mods.settings.mount(capsule.ui.panel, content.ui.title);
      LP.mods.list.mountSourcesRow(settings.ui.box);  
      LP.mods.proxyRow.mount(settings.ui.box);    
      LP.mods.picks.mount(settings.ui.box);       
      LP.mods.serverRow.mount(settings.ui.box);   
      LP.mods.listRow.mount(settings.ui.box);     
      LP.mods.preloadRow.mount(settings.ui.box);
      LP.mods.speedRow.mount(settings.ui.box);
      LP.mods.volumeRow.mount(settings.ui.box);
      LP.mods.themeRow.mount(settings.ui.box);
      LP.mods.lrcColor.mount(settings.ui.box);
      LP.mods.lrcOffset.mount(settings.ui.box);
      LP.mods.sleepRow.mount(settings.ui.box);
      LP.mods.list.mountHeightRow(settings.ui.box);   
      LP.mods.switches.mount(settings.ui.box);

      LP.mods.lyrics.mount(host);
      const list = LP.mods.list.mount(capsule.ui.panel, modes.ui.btnList);
      LP.mods.playback.mount();
      LP.mods.search.mount(list);
      LP.mods.online.mount();
      LP.mods.toast.mount(host);
      LP.mods.media.mount();
      LP.mods.keys.mount();

      const restoreSrc = String(LP.pref.get("playSource", "") || "");
      const restoreId = String(LP.pref.get("playlist", "") || "");
      const wantOnline = restoreSrc ? restoreSrc === "online" : !restoreId;
      
      if (LP.sources && LP.sources.ready) {
        LP.sources.ready.then(() => {
          if (String(LP.pref.get("meting", "") || "") !== "") return;
          const first = ((LP.mods.picks && LP.mods.picks.BASES) || [])[0];
          if (!first) return;
          LP.pref.set("meting", String(first[0]));
          LP.notify("meting");
        }).catch(() => {});
      }
      
      if (wantOnline) {
        LP.mods.online.boot(true);              
        window.setTimeout(() => LP.mods.playlist.boot(false), 800);   
      } else {
        LP.mods.playlist.boot(true);            
        window.setTimeout(() => LP.mods.online.boot(false), 800);     
      }
    },

    mount(opts) {
      if (this.mounted) return LP;
      this.mounted = true;
      this.options = opts || null;
      this.applyOptions(this.pickOpts(opts || {}));
      this.run(null, this.options);
      return LP;
    },
  };

  LP.boot = function boot_(opts) {
    whenStyled(() => boot.mount(opts));
    return LP;
  };
  LP.mods.boot = boot;

  const TAG_MAP = {
    id: "playlist",
    playlist: "playlist",
    server: "server",
    type: "type",
    theme: "theme",
    "lrc-color": "lrcColor",
  };

  function fromTag() {
    const node = document.querySelector("ling-js, meting-js");
    if (!node) return null;
    const out = {};
    Object.keys(TAG_MAP).forEach((name) => {
      const raw = node.getAttribute("data-" + name) ?? node.getAttribute(name);
      if (raw === null || raw === "") return;
      out[TAG_MAP[name]] = raw;
    });
    
    node.style.display = "none";
    return out;
  }

  function styleReady() {
    let probe = null;
    try {
      probe = document.createElement("div");
      probe.className = "mp-style-probe";
      document.body.append(probe);
      return getComputedStyle(probe).position === "fixed";
    } catch (e) {
      return false;
    } finally {
      if (probe && probe.parentNode) probe.parentNode.removeChild(probe);
    }
  }

  function styleMissing() {
    try {
      const tip = document.createElement("div");
      tip.style.cssText =
        "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);" +
        "font:13px/1.7 system-ui,-apple-system,sans-serif;color:#8a6a3c;text-align:center;" +
        "padding:14px 18px;background:#fffdf7;border-radius:14px;" +
        "border:1px solid rgba(150,122,88,.22);box-shadow:0 6px 20px rgba(60,45,30,.16);" +
        "z-index:2147483647";
      tip.textContent = "播放器的样式没加载出来，刷新一下试试";
      document.body.append(tip);
    } catch (e) {  }
  }

  function whenStyled(run) {
    if (styleReady()) { run(); return; }
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (styleReady()) {
        clearInterval(timer);
        run();
        return;
      }
      if (tries >= 40) {
        clearInterval(timer);
        styleMissing();
      }
    }, 250);
  }

  function autoStart() {
    whenStyled(() => boot.mount(fromTag() || undefined));
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { setTimeout(autoStart, 0); });
  } else {
    setTimeout(autoStart, 0);
  }
}

{
  const phase = {
    
    _bound: false,
    
    _dark: null,

    mount() {
      if (this._bound) return this;
      this._bound = true;

      this._dark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

      const paint = () => this.paint();

      if (window.MutationObserver && document.body) {
        new MutationObserver(paint).observe(document.body, {
          attributes: true,
          attributeFilter: ["data-phase"],
        });
      }

      if (this._dark) {
        if (this._dark.addEventListener) this._dark.addEventListener("change", paint);
        else if (this._dark.addListener) this._dark.addListener(paint);
      }

      LP.onReset(() => { setTimeout(() => this.paint(), 0); });

      this.paint();
      return this;
    },

    hostPhase() {
      const attr = document.body ? String(document.body.getAttribute("data-phase") || "").toLowerCase() : "";
      if (attr === "night" || attr === "dusk") return "night";
      if (attr === "day" || attr === "morning") return "day";
      return "";
    },

    want() {
      const own = String(LP.pref.get("phase", "auto") || "auto").trim().toLowerCase();
      if (own === "night" || own === "day") return own;
      const host = this.hostPhase();
      if (host) return host;
      return this._dark && this._dark.matches ? "night" : "day";
    },

    paint() {
      LP.mods.circle.setNight(this.want() === "night");

      const theme = LP.pref.get("theme", "__default__");
      if (!theme || theme === "__default__") LP.rootEl().style.removeProperty("--mp-theme");
    },
  };

  LP.mods.phase = phase;
}

{
  const proxyRow = {
    ui: null,

    mount(body) {
      const row = LP.el("div", "mp-set-row");
      row.append(LP.el("span", "mp-set-name", "反代"));

      const input = LP.el("input", "mp-set-input");
      input.type = "url";
      input.inputMode = "url";
      input.autocapitalize = "off";
      input.autocomplete = "off";
      input.spellcheck = false;
      
      input.placeholder = "部分接口和榜单需要";
      input.value = String(LP.pref.get("proxy", "") || "");
      row.append(input);
      body.append(row);
      this.ui = { row, input };
      
      LP.onReset(() => { window.setTimeout(() => { input.value = ""; }, 0); });

      const save = () => {
        const next = String(input.value || "").trim();
        const old = String(LP.pref.get("proxy", "") || "");
        if (next === old) return;
        if (next) LP.pref.set("proxy", next);
        else LP.pref.clear("proxy");
        if (LP.mods.online && LP.mods.online.forgetCharts) LP.mods.online.forgetCharts();
        if (LP.mods.settings) {
          LP.mods.settings.status(next ? LP.tip.proxySaved : LP.tip.proxyCleared, "ok");
        }
      };
      input.addEventListener("change", save);
      input.addEventListener("blur", save);
      input.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        input.blur();
      });
      return this;
    },
  };

  LP.mods.proxyRow = proxyRow;
}

})();

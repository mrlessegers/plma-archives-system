/* The demo: the script of the Google Sheet (sheet/build/Code.gs) running in this browser, on a stand-in for the Sheet
   that holds made-up records. Nothing leaves the browser. What a visitor changes is kept here until "Start over". */
(function () {
    var KEY = 'plma-demo', state, script;
    function load() {
        var seed = window.PLMA_SEED, saved;
        try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { saved = null; }
        state = saved && saved.made === seed.made ? saved : JSON.parse(JSON.stringify(seed));
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* too big or not allowed: it lasts until the page closes */ } }
    var bytesOf = function (text) { return Array.from(atob(text), function (c) { return c.charCodeAt(0); }); };
    var textOf = function (bytes) { var s = ''; for (var i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.slice(i, i + 8192)); return btoa(s); };
    function sheet(title) {
        var found = state.tabs.filter(function (t) { return t.title === title; })[0];
        if (!found) return null;
        var grid = found.grid, t = {
            getName: function () { return found.title; },
            getLastRow: function () { var n = grid.length; while (n && grid[n - 1].every(function (v) { return !v; })) n--; return n; },
            getLastColumn: function () { return Math.max.apply(null, grid.map(function (r) { return r.length; }).concat(1)); },
            getMaxRows: function () { return found.max; }, getMaxColumns: function () { return 200; }, insertColumnsAfter: function () {}, setFrozenRows: function () {},
            insertRowsAfter: function (_, n) { found.max += n; }, deleteRows: function (n, k) { grid.splice(n - 1, k); found.max -= k; }, deleteRow: function (n) { grid.splice(n - 1, 1); found.max--; },
            getRange: function (r, c, h, w) {
                var cells = function (f) { return Array.from({ length: h }, function (_, i) { return Array.from({ length: w }, function (_, k) { return f(r - 1 + i, c - 1 + k); }); }); };
                var range = {
                    getDisplayValues: function () { return cells(function (i, k) { return (grid[i] && grid[i][k]) || ''; }); }, getFormulas: function () { return cells(function () { return ''; }); },
                    setNumberFormat: function () { return range; }, copyTo: function () {},
                    setRichTextValues: function (v) {
                        v.forEach(function (row, i) {
                            while (grid.length < r + i) grid.push([]);
                            row.forEach(function (y, k) { var line = grid[r - 1 + i]; while (line.length < c + k) line.push(''); line[c - 1 + k] = y.text.charAt(0) === "'" ? y.text.slice(1) : y.text; });
                        });
                        return range;
                    }
                };
                return range;
            }
        };
        return t;
    }
    function store() { return { getProperty: function (k) { return k in state.props ? state.props[k] : null; }, setProperty: function (k, v) { state.props[k] = String(v); }, deleteProperty: function (k) { delete state.props[k]; }, getProperties: function () { return Object.assign({}, state.props); } }; }
    function start() {
        load();
        var spreadsheet = {
            getSheetByName: sheet,
            insertSheet: function (n) { state.tabs.push({ title: n, grid: [], max: 1000 }); return sheet(n); },
            deleteSheet: function () {}, toast: function () {}
        };
        script = window.PLMA_SCRIPT(
            { getActiveSpreadsheet: function () { return spreadsheet; }, flush: function () {}, newRichTextValue: function () { var text, b = { setText: function (v) { text = v; return b; }, build: function () { return { text: text }; } }; return b; } },
            { getScriptLock: function () { return { tryLock: function () { return true; }, releaseLock: function () {} }; } },
            { getScriptProperties: store, getUserProperties: store },
            { getEffectiveUser: function () { return { getEmail: function () { return state.user; } }; } },
            { MimeType: { JSON: 'json' }, createTextOutput: function (t) { var o = { text: t, setMimeType: function () { return o; }, getContent: function () { return t; } }; return o; } },
            {
                getUuid: function () { return crypto.randomUUID(); }, DigestAlgorithm: {}, Charset: {},
                // Nothing here is secret, so a session's name is just its text.
                computeDigest: function (_, s) { return Array.from(s, function (c) { return c.charCodeAt(0); }); }, base64EncodeWebSafe: function (bytes) { return textOf(bytes); }, base64Decode: bytesOf, base64Encode: textOf,
                newBlob: function (bytes) { return { bytes: bytes }; },
                formatDate: function (d) { return new Date(d.getTime() + 288e5).toISOString().slice(0, 10); }
            },
            { Files: {
                create: function (meta, blob) { var id = 'f' + (Object.keys(state.files).length + 1); state.files[id] = { trashed: false, data: blob ? textOf(blob.bytes) : '' }; return { id: id }; },
                get: function (id) { if (!state.files[id]) throw new Error('gone'); return state.files[id]; },
                update: function (meta, id) { Object.assign(state.files[id], meta); }
            } },
            { getOAuthToken: function () { return 'demo'; } },
            {
                fetch: function (url) { var f = state.files[url.match(/files\/([^?]+)/)[1]]; return { getResponseCode: function () { return f && !f.trashed ? 200 : 404; }, getContent: function () { return bytesOf(f.data); } }; },
                fetchAll: function (all) { return all.map(function () { return { getResponseCode: function () { return 503; }, getContentText: function () { return ''; } }; }); }
            }
        );
    }
    window.PLMA_DEMO = {
        form: function (text) { start(); var out = script.formCall(text); save(); return out; },
        send: function (request) { start(); var out = JSON.parse(script.doPost({ postData: { contents: JSON.stringify(request) } }).text); save(); return out; },
        reset: function () { localStorage.removeItem(KEY); location.reload(); }
    };
}());

/* The demo's public pages: the forms send to the stand-in Sheet in this browser. */
window.PLMA = {
    // The reading room is shown to a made-up researcher who is already signed in.
    demo: true, base: window.PLMA_DEMO_ADMIN.replace(/admin\/$/, ''), forget: function () {},
    who: function () { return { session: window.PLMA_SEED.reader }; },
    ask: function (body) {
        var out = window.PLMA_DEMO.send(body);
        if (out.ok !== true) return Promise.reject(Object.assign(new Error(out.message || 'That could not be done.'), { code: out.error, errors: out.errors }));
        return Promise.resolve(out);
    }
};
document.addEventListener('DOMContentLoaded', function () {
    var bar = document.createElement('div'), admin = document.createElement('a'), out = document.querySelector('.plma-out');
    bar.style.cssText = 'background:#F3E3C3;color:#4A3A12;font-size:14px;padding:8px 24px;';
    bar.textContent = 'Demo with made-up records. Nothing here is real. ';
    admin.href = window.PLMA_DEMO_ADMIN; admin.textContent = 'Open the admin side'; admin.style.fontWeight = '600';
    bar.appendChild(admin);
    var room = document.createElement('a');
    room.href = window.PLMA.base + 'collections/reading-room.html'; room.textContent = 'See the reading room'; room.style.marginLeft = '16px';
    bar.appendChild(room);
    document.body.insertBefore(bar, document.body.firstChild);
    if (out) out.textContent = 'Admin (demo)';
});

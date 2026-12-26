/* The demo's admin side: the same forms as the Sheet's own window, with Google replaced by the stand-in. */
window.google = { script: { host: { close: function () {} }, run: {
    withSuccessHandler: function (ok) { return { withFailureHandler: function (no) { return { formCall: function (text) { setTimeout(function () { try { ok(window.PLMA_DEMO.form(text)); } catch (e) { no(e); } }); } }; } }; }
} } };
document.getElementById('demo-reset').addEventListener('click', function () { window.PLMA_DEMO.reset(); });
PLMA.open('home', {});

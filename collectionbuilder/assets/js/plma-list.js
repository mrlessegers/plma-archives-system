/* PLMA: narrows and sorts the Public programs and Bulletin lists from the sidebar. Without it everything is shown. */
(function () {
    var list = document.querySelector('.plma-entries');
    if (!list) return;
    var items = [].slice.call(list.children), chosen = {}, today = new Date().toLocaleDateString('en-CA');
    items.forEach(function (li) { if (li.dataset.end) li.dataset.when = li.dataset.end < today ? 'past' : 'upcoming'; });
    function show() {
        var shown = 0;
        items.forEach(function (li) {
            var fits = ['when', 'type', 'year'].every(function (k) { return !chosen[k] || li.dataset[k] === chosen[k]; });
            li.hidden = !fits;
            if (fits) shown++;
        });
        (chosen.order ? items.slice().reverse() : items).forEach(function (li) { list.appendChild(li); });
        document.querySelector('.plma-none').hidden = shown > 0;
    }
    document.querySelectorAll('.plma-sorter button').forEach(function (b) {
        b.addEventListener('click', function () {
            var group = b.parentElement;
            chosen[group.dataset.group] = b.dataset.value;
            group.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
            show();
        });
    });
}());

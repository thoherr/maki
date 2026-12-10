// Browse page: search form helpers.
//
// The sort that travels with a form submit and the "a filter changed"
// trigger. Loaded by browse.html before the filter bar script, which calls
// onFilterChange(); both are globals on purpose (hx-vals and the filter bar
// reference them by name).
//
// Plain ES5, no template expressions.
// Sort to submit with the form. Follows the similarity filter's lifecycle:
// a `similar:` filter that was not in the previous URL (typed, Browse
// similar, or a query-image upload) switches to score order regardless of
// the sort that was active before; removing the filter drops a similarity
// sort again (the server would otherwise fall back to a meaningless id
// order). Anything else keeps the URL's sort, or "" = server default.
function getSubmitSort() {
    var params = new URLSearchParams(window.location.search);
    var sort = params.get('sort') || '';
    var qEl = document.querySelector('[name=q]');
    var simRe = /(^|\s)similar:/i;
    var hadSim = simRe.test(params.get('q') || '');
    var hasSim = simRe.test((qEl && qEl.value) || '');
    if (hasSim && !hadSim) return 'similarity_desc';
    if (!hasSim && /^similarity_/.test(sort)) return '';
    return sort;
}

// Browse page: filter changes trigger htmx form submit
function onFilterChange() {
    var form = document.querySelector('.search-bar');
    if (form) htmx.trigger(form, 'submit');
}
window.triggerSearch = onFilterChange;
window.onFilterChange = onFilterChange;

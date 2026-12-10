// Browse page: results grid chrome.
//
// The grid density buttons (remembered in localStorage) and the loading
// state of #results during an htmx request. Loaded by browse.html after
// batch.js.
//
// Plain ES5, no template expressions.
// --- Grid density ---
(function() {
    var stored = localStorage.getItem('maki-grid-density');
    if (stored && stored !== 'normal') {
        document.documentElement.setAttribute('data-density', stored);
    }

    function setActive() {
        var current = document.documentElement.getAttribute('data-density') || 'normal';
        document.querySelectorAll('.density-btn').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-density') === current);
        });
    }
    setActive();

    document.getElementById('results').addEventListener('click', function(e) {
        var btn = e.target.closest('.density-btn');
        if (!btn) return;
        var d = btn.getAttribute('data-density');
        if (d === 'normal') {
            document.documentElement.removeAttribute('data-density');
        } else {
            document.documentElement.setAttribute('data-density', d);
        }
        localStorage.setItem('maki-grid-density', d);
        setActive();
    });

    document.body.addEventListener('htmx:afterSwap', function(e) {
        if (e.detail.target && e.detail.target.id === 'results') setActive();
    });
})();

// --- Results loading indicator ---
(function() {
    var results = document.getElementById('results');
    function isResultsTarget(e) {
        var t = e.detail.target;
        return t && (t === results || t.id === 'results');
    }
    document.body.addEventListener('htmx:beforeRequest', function(e) {
        if (isResultsTarget(e)) results.classList.add('results-loading');
    });
    document.body.addEventListener('htmx:afterSwap', function(e) {
        if (isResultsTarget(e)) results.classList.remove('results-loading');
    });
    document.body.addEventListener('htmx:responseError', function(e) {
        if (isResultsTarget(e)) results.classList.remove('results-loading');
    });
    document.body.addEventListener('htmx:sendError', function(e) {
        results.classList.remove('results-loading');
    });
})();

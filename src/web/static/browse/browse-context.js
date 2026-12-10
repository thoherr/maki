// Browse page: context for the detail page.
//
// Stores the ids and page range of the current results in sessionStorage
// so the detail page can step through them, and resumes the lightbox
// after it paged past the end of a page (window._lightboxResumeIndex, set
// by the lightbox bridge).
//
// Plain ES5, no template expressions.
// --- Browse context for detail page navigation ---
(function() {
    function storeBrowseContext() {
        var cards = document.querySelectorAll('.asset-card');
        var ids = [];
        cards.forEach(function(c) { ids.push(c.getAttribute('data-asset-id')); });
        sessionStorage.setItem('maki-browse-ids', JSON.stringify(ids));
        sessionStorage.setItem('maki-browse-url', window.location.href);
        sessionStorage.setItem('maki-browse-home', window.location.href);
        var meta = document.getElementById('results-meta');
        if (meta) {
            // page-min / page-max track the range of pages currently
            // materialized in browseIds (the detail page extends this list
            // when the user navigates past a page boundary). On a fresh
            // browse render only one page is materialized, so min == max.
            // Keep the legacy `maki-browse-page` key in sync so old detail
            // tabs reading sessionStorage during a transition still work.
            sessionStorage.setItem('maki-browse-page', meta.dataset.page);
            sessionStorage.setItem('maki-browse-page-min', meta.dataset.page);
            sessionStorage.setItem('maki-browse-page-max', meta.dataset.page);
            sessionStorage.setItem('maki-browse-total-pages', meta.dataset.totalPages);
        }
    }
    storeBrowseContext();
    document.body.addEventListener('htmx:afterSwap', function(e) {
        if (e.detail.target && e.detail.target.id === 'results') {
            storeBrowseContext();
            // Resume lightbox on cross-page navigation
            if (typeof window._lightboxResumeIndex !== 'undefined' && window.damLightbox) {
                var idx = window._lightboxResumeIndex;
                delete window._lightboxResumeIndex;
                window.damLightbox.hideLoading();
                // Re-sync items from new grid cards
                var newCards = document.querySelectorAll('.asset-card');
                var newItems = Array.from(newCards).map(function(c) {
                    return {
                        id: c.getAttribute('data-asset-id'),
                        preview: c.getAttribute('data-preview'),
                        name: c.getAttribute('data-name'),
                        type: c.getAttribute('data-type'),
                        format: c.getAttribute('data-format'),
                        date: c.getAttribute('data-date'),
                        rating: parseInt(c.getAttribute('data-rating') || '0'),
                        label: c.getAttribute('data-label') || '',
                        variants: c.getAttribute('data-variants') || '',
                        videoUrl: c.getAttribute('data-video-url') || ''
                    };
                });
                window.damLightbox.setItems(newItems);
                if (newItems.length > 0) {
                    var openIdx = (idx === -1) ? newItems.length - 1 : idx;
                    window.damLightbox.open(openIdx);
                }
            }
        }
    });
})();

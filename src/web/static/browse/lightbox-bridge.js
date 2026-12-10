// Browse page: lightbox bridge.
//
// Feeds the shared lightbox (window.damLightbox, from lightbox_js.html,
// which must be loaded first) with the cards of the grid, and handles its
// callbacks: rating and label changes, paging past the ends of the page,
// the slideshow wrap. Reaches the other sections only through window.*
// (damKeyNav, damBatch).
//
// Plain ES5, no template expressions.
// --- Lightbox browse bridge ---
(function() {
    function getCards() { return Array.from(document.querySelectorAll('.asset-card')); }

    function syncLightboxItems() {
        var cards = getCards();
        var newItems = cards.map(function(c) {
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
    }

    // Sync items on page load
    syncLightboxItems();

    // Callbacks

    window.damLightbox.onClose = function() {
        if (window.damKeyNav) {
            window.damKeyNav.setFocusById(sessionStorage.getItem('maki-browse-focus'));
        }
    };
    window.damLightbox.onRatingChange = function(id, rating) {
        // Update card data attribute for consistency
        var cards = getCards();
        cards.forEach(function(c) {
            if (c.getAttribute('data-asset-id') === id) c.setAttribute('data-rating', String(rating));
        });
        syncLightboxItems();
        if (window.damBatch) window.damBatch.refreshResults();
    };
    window.damLightbox.onLabelChange = function(id, label) {
        var cards = getCards();
        cards.forEach(function(c) {
            if (c.getAttribute('data-asset-id') === id) c.setAttribute('data-label', label);
        });
        syncLightboxItems();
        if (window.damBatch) window.damBatch.refreshResults();
    };
    window.damLightbox.onImageClick = function(id) {
        sessionStorage.setItem('maki-browse-focus', id);
        document.getElementById('lb-detail-link').click();
    };
    window.damLightbox.onNavigateBeyond = function(delta) {
        var meta = document.getElementById('results-meta');
        if (!meta) return;
        var curPage = parseInt(meta.dataset.page);
        var totalPages = parseInt(meta.dataset.totalPages);
        var targetPage = (delta > 0) ? curPage + 1 : curPage - 1;

        // Slideshow wrap: when the slideshow is running in loop mode and
        // we hit the end of the last page (or the start of the first
        // page going backwards), jump to the opposite end of the result
        // set instead of bailing. Without this the slideshow would silently
        // freeze on the last asset of the last page.
        var looping = window.damLightbox &&
            window.damLightbox.isSlideshowRunning &&
            window.damLightbox.isSlideshowRunning() &&
            window.damLightbox.isSlideshowLooping();
        if (looping && delta > 0 && curPage >= totalPages) {
            targetPage = 1;
            window._lightboxResumeIndex = 0;
        } else if (looping && delta < 0 && curPage <= 1) {
            targetPage = totalPages;
            window._lightboxResumeIndex = -1;
        } else if (targetPage < 1 || targetPage > totalPages) {
            window.damLightbox.hideLoading();
            return;
        } else {
            window._lightboxResumeIndex = (delta > 0) ? 0 : -1;
        }

        // Build the target URL by replacing the page param in the current
        // URL — works for both adjacent-page navigation and slideshow
        // wrap (where target may be 1 or totalPages, not curPage ± 1).
        var url = new URL(window.location.href);
        url.searchParams.set('page', String(targetPage));
        // htmx swap into #results to keep the lightbox overlay alive.
        if (window.htmx) {
            htmx.ajax('GET', url.pathname + url.search, {target: '#results', swap: 'innerHTML'});
            history.pushState(null, '', url.pathname + url.search);
        } else {
            window.location.href = url.pathname + url.search;
        }
    };
    // Thumbnail click opens lightbox
    document.getElementById('results').addEventListener('click', function(e) {
        if (e.target.closest('.select-checkbox')) return;
        if (e.target.closest('.card-body')) return;
        var card = e.target.closest('.asset-card');
        if (!card) return;
        if (!e.target.closest('.thumb') && !e.target.closest('.thumb-placeholder')) return;
        e.preventDefault();
        syncLightboxItems();
        var cards = getCards();
        var idx = cards.indexOf(card);
        if (idx >= 0) {
            sessionStorage.setItem('maki-browse-focus', card.getAttribute('data-asset-id'));
            window.damLightbox.open(idx);
        }
    });
    // Auto-open lightbox if returning from detail page via "l" key
    var lbAsset = sessionStorage.getItem('maki-lightbox-asset');
    if (lbAsset) {
        sessionStorage.removeItem('maki-lightbox-asset');
        syncLightboxItems();
        window.damLightbox.openById(lbAsset);
    }
})();

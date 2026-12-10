// Browse page: page state.
//
// Browser back/forward for the filter widgets, the stack-collapse state
// (window.getStackCollapse / setStackCollapse, read by hx-vals), cache
// busting of regenerated thumbnails (window.bustChangedPreviews), the
// return from the detail page (bfcache), and "save current search".
// Loaded by browse.html after the filter bar script. The server-rendered
// collapse default arrives as window.makiCollapseStacks, set by an inline
// script just before this one.
//
// Plain ES5, no template expressions.
(function() {
    // Prevent native form submit on Enter
    var form = document.querySelector('.search-bar');
    if (form) form.addEventListener('keydown', function(e) { if (e.key === 'Enter') e.preventDefault(); });

    // Handle popstate (browser back/forward) for browse-specific state
    window.addEventListener('popstate', function() {
        var params = new URLSearchParams(window.location.search);
        // Tags
        var tagParam = params.get('tag') || '';
        var container = document.getElementById('tag-chips');
        if (container) {
            container.innerHTML = '';
            if (tagParam) tagParam.split(',').forEach(function(t) { t = t.trim(); if (t && window.damTags) { window.damTags.addTag(t); } else if (t) { /* fallback: simple chip */ var chip = document.createElement('span'); chip.className = 'tag-chip'; chip.setAttribute('data-tag', t); chip.textContent = t; var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'remove-tag'; btn.innerHTML = '&times;'; btn.onclick = function() { chip.remove(); window.onFilterChange(); }; chip.appendChild(btn); container.appendChild(chip); } });
        }
        // Rating, label
        if (window.setRatingFilter) window.setRatingFilter(params.get('rating') || '');
        if (window.setLabelFilter) window.setLabelFilter(params.get('label') || '');
        // Collection
        var colSel = document.querySelector('[name=collection]');
        if (colSel) colSel.value = params.get('collection') || '';
        // Path
        var pathInput = document.querySelector('[name=path]');
        if (pathInput) pathInput.value = params.get('path') || '';
    });

    // --- Stack collapse toggle ---
    var stackCollapse = window.makiCollapseStacks;
    // Restore from localStorage if this is a fresh page load (not a server-round-trip override)
    var storedCollapse = localStorage.getItem('maki-stack-collapse');
    if (storedCollapse !== null && new URLSearchParams(window.location.search).get('stacks') === null) {
        stackCollapse = storedCollapse;
    }

    function getStackCollapse() {
        return stackCollapse;
    }

    function setStackCollapse(val) {
        stackCollapse = val;
        localStorage.setItem('maki-stack-collapse', val);
    }

    // Expose for hx-vals
    window.getStackCollapse = getStackCollapse;
    window.setStackCollapse = setStackCollapse;

    // Bust cached thumbnails for assets whose previews were regenerated (rotation etc.)
    function bustChangedPreviews() {
        try {
            var changed = JSON.parse(sessionStorage.getItem('maki-previews-changed') || '{}');
            var ids = Object.keys(changed);
            if (ids.length === 0) return;
            var cards = document.querySelectorAll('.asset-card');
            cards.forEach(function(card) {
                var aid = card.getAttribute('data-asset-id');
                if (changed[aid]) {
                    var img = card.querySelector('.thumb');
                    if (img && img.src) {
                        var base = img.src.replace(/[?].*$/, '');
                        img.src = base + '?t=' + changed[aid];
                    }
                    // Also update the data-preview attribute for lightbox
                    var dp = card.getAttribute('data-preview');
                    if (dp) {
                        card.setAttribute('data-preview', dp.replace(/[?].*$/, '') + '?t=' + changed[aid]);
                    }
                }
            });
            sessionStorage.removeItem('maki-previews-changed');
        } catch(e) {}
    }

    // Also called by the batch module after every #results swap.
    window.bustChangedPreviews = bustChangedPreviews;

    // Handle bfcache restoration (back from detail/compare).
    // Only handle lightbox auto-open and focus sync.
    window.addEventListener('pageshow', function(event) {
        // Always bust changed previews (cache-busting for regenerated thumbnails)
        bustChangedPreviews();
        // Always clear dirty flag (fresh loads already have correct data)
        if (!event.persisted) {
            sessionStorage.removeItem('maki-browse-dirty');
        }
        if (event.persisted) {
            // Clear saved selection — JS Set is already intact via bfcache
            sessionStorage.removeItem('maki-browse-selection');

            // If detail page made changes, refresh the results grid
            if (sessionStorage.getItem('maki-browse-dirty')) {
                sessionStorage.removeItem('maki-browse-dirty');
                htmx.ajax('GET', window.location.href, {target: '#results', swap: 'innerHTML'});
                // Focus will be restored by htmx:afterSwap handler (by asset ID)
                return;
            }

            var lbAsset = sessionStorage.getItem('maki-lightbox-asset');
            if (lbAsset && window.damLightbox) {
                sessionStorage.removeItem('maki-lightbox-asset');
                // Sync items from current grid and open by ID
                var pgCards = document.querySelectorAll('.asset-card');
                var pgItems = Array.from(pgCards).map(function(c) {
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
                window.damLightbox.setItems(pgItems);
                window.damLightbox.openById(lbAsset);
                return;
            }
            var focId = sessionStorage.getItem('maki-browse-focus');
            if (focId && window.damKeyNav) {
                window.damKeyNav.setFocusById(focId);
            }
        }
    });

    // --- Save current search ---
    var saveBtn = document.getElementById('save-search-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', function() {
            var params = new URLSearchParams(window.location.search);
            // Quote a filter value if it contains spaces
            // Quote values with spaces (shared rule: MAKI.quoteFilterValue).
            function qv(prefix, val) { return prefix + MAKI.quoteFilterValue(val); }
            // Build query string from current filters
            var parts = [];
            var q = params.get('q') || document.querySelector('[name=q]').value || '';
            if (q.trim()) parts.push(q.trim());
            var t = params.get('type') || '';
            if (t) parts.push('type:' + t);
            var tag = params.get('tag') || window.getSelectedTags().join(',');
            if (tag) parts.push(qv('tag:', tag));
            var fmt = params.get('format') || '';
            if (fmt) parts.push('format:' + fmt);
            var rating = params.get('rating') || window.getFilterRating();
            if (rating) parts.push('rating:' + rating);
            var lbl = params.get('label') || window.getFilterLabel();
            if (lbl) parts.push(qv('label:', lbl));
            var pathVal = params.get('path') || (document.querySelector('[name=path]') || {value:''}).value;
            if (pathVal) parts.push(qv('path:', pathVal));
            var queryStr = parts.join(' ');
            var sort = params.get('sort') || 'date_desc';
            var sortVal = sort === 'date_desc' ? null : sort;

            // Check for duplicate query+sort before prompting for name
            MAKI.api.get('/api/saved-searches')
                .then(function(searches) {
                    var dup = searches.find(function(s) {
                        return s.query === queryStr && (s.sort || null) === sortVal;
                    });
                    if (dup) {
                        alert('This search is already saved as "' + dup.name + '".');
                        return;
                    }
                    var name = prompt('Name for this saved search:');
                    if (!name || !name.trim()) return;
                    name = name.trim();

                    MAKI.api.post('/api/saved-searches', {name: name, query: queryStr, sort: sortVal, favorite: true})
                    .then(function() { window.location.reload(); })
                    .catch(function(err) { console.error('Save search error:', err); });
                })
                .catch(function(err) { console.error('Save search error:', err); });
        });
    }
})();

// Browse page: stacks.
//
// The global collapse toggle and expanding or collapsing one stack in
// place (members fetched from /api/stack/<id>/members). Reaches the other
// sections only through window.* (getStackCollapse, setStackCollapse,
// damBatch).
//
// Plain ES5, no template expressions.
// --- Stack collapse toggle ---
(function() {
    document.getElementById('results').addEventListener('click', function(e) {
        var btn = e.target.closest('.stack-toggle-btn');
        if (!btn) return;
        var current = window.getStackCollapse();
        var next = current === '1' ? '0' : '1';
        window.setStackCollapse(next);
        // Re-trigger search to apply the new collapse state
        var form = document.querySelector('.search-bar');
        if (form) htmx.trigger(form, 'submit');
    });

    // Sync button state after htmx swaps. Read the source of truth from
    // the URL (htmx with hx-push-url updates window.location.search), not
    // from the in-memory `stackCollapse` variable — that variable is only
    // touched by the toggle button itself, so links that change stacks=
    // independently (e.g. the "X more in stacks" hint next to the result
    // count) would otherwise leave the button stuck at the old state, and
    // the user's first click on it would be a no-op as the toggle handler
    // overwrites the URL with the variable's stale value.
    document.body.addEventListener('htmx:afterSwap', function(e) {
        if (e.detail.target && e.detail.target.id === 'results') {
            var urlStacks = new URLSearchParams(window.location.search).get('stacks');
            if (urlStacks !== null && urlStacks !== window.getStackCollapse()) {
                window.setStackCollapse(urlStacks);
            }
            var btn = document.getElementById('stack-collapse-toggle');
            if (btn) {
                if (window.getStackCollapse() === '1') {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            }
        }
    });
})();

// --- Per-stack expand/collapse ---
(function() {
    var expandedStacks = {};  // stackId -> [inserted card elements]
    var labelColors = MAKI.labelColors;

    function buildCardHtml(m) {
        var stackStyle = m.stack_id ? '--stack-color: hsl(' + stackHue(m.stack_id) + ', 60%, 50%);' : '';
        var ratingHtml = '';
        if (m.rating > 0) {
            var stars = '';
            for (var i = 1; i <= 5; i++) stars += i <= m.rating ? '\u2605' : '\u2606';
            var labelDot = m.label ? ' <span class="card-label-dot" style="background:' + (labelColors[m.label] || '#999') + ';"></span>' : '';
            ratingHtml = '<div class="card-stars">' + stars + labelDot + '</div>';
        } else if (m.label) {
            ratingHtml = '<div class="card-stars"><span class="card-label-dot" style="background:' + (labelColors[m.label] || '#999') + ';"></span></div>';
        }
        return '<div class="asset-card stacked stack-expanded-member" data-asset-id="' + m.asset_id + '" data-preview="' + m.preview_url + '" data-name="' + MAKI.escHtml(m.name) + '" data-type="' + m.asset_type + '" data-format="' + m.format + '" data-date="' + m.date + '" data-rating="' + m.rating + '" data-label="' + (m.label || '') + '" data-variants="' + m.variant_count + '" data-rotation="' + m.preview_rotation + '" data-stack="' + (m.stack_id || '') + '" data-prev="" data-next="" data-video-url="" style="' + stackStyle + '">' +
            '<label class="select-checkbox" onclick="event.stopPropagation()">' +
                '<input type="checkbox" class="asset-select-cb" value="' + m.asset_id + '">' +
                '<span class="checkmark"></span>' +
            '</label>' +
            '<img class="thumb" src="' + m.preview_url + '" alt="' + MAKI.escHtml(m.name) + '" loading="lazy" draggable="false">' +
            '<a class="card-body" href="/asset/' + m.asset_id + '">' +
                '<div class="card-title">' + MAKI.escHtml(m.name) + '</div>' +
                '<div class="card-meta">' +
                    '<span class="badge badge-type-' + m.asset_type.toLowerCase() + '">' + m.asset_type + '</span>' +
                    '<span class="badge">' + m.format + '</span>' +
                    (m.variant_count > 1 ? '<span class="badge badge-count">' + m.variant_count + 'v</span>' : '') +
                    '<span>' + m.date + '</span>' +
                '</div>' +
                ratingHtml +
            '</a></div>';
    }

    function stackHue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h % 360; }

    // Find all server-rendered members of a stack in the grid (in DOM order)
    function findServerRenderedStack(stackId) {
        return Array.from(document.querySelectorAll('.results-grid .asset-card[data-stack="' + stackId + '"]:not(.stack-expanded-member)'));
    }

    document.getElementById('results').addEventListener('click', function(e) {
        var badge = e.target.closest('.badge-stack');
        if (!badge) return;
        e.preventDefault();
        e.stopPropagation();

        var stackId = badge.getAttribute('data-stack-id');
        if (!stackId) return;
        var card = badge.closest('.asset-card');
        if (!card) return;

        // If we have client-expanded cards, collapse them
        if (expandedStacks[stackId] && expandedStacks[stackId].length > 0) {
            expandedStacks[stackId].forEach(function(el) { el.remove(); });
            delete expandedStacks[stackId];
            // Update badge on the pick card
            var pickBadge = findServerRenderedStack(stackId)[0];
            if (pickBadge) {
                var pb = pickBadge.querySelector('.badge-stack');
                if (pb) pb.classList.remove('stack-expanded');
            }
            return;
        }

        // If server-rendered members are visible (global expand), hide all except the first (pick)
        var serverCards = findServerRenderedStack(stackId);
        var visibleCards = serverCards.filter(function(c) { return !c.classList.contains('stack-hidden'); });
        if (visibleCards.length > 1) {
            // First in DOM order is the pick (server sorts by stack_position)
            for (var i = 1; i < visibleCards.length; i++) {
                visibleCards[i].classList.add('stack-hidden');
            }
            expandedStacks[stackId] = []; // mark as collapsed (empty array = server-hidden)
            return;
        }

        // If we previously hid server members, restore them
        var hiddenCards = serverCards.filter(function(c) { return c.classList.contains('stack-hidden'); });
        if (hiddenCards.length > 0) {
            hiddenCards.forEach(function(el) { el.classList.remove('stack-hidden'); });
            delete expandedStacks[stackId];
            return;
        }

        // Fetch and expand (stacks are globally collapsed, need to load members)
        badge.classList.add('stack-loading');
        MAKI.api.get('/api/stack/' + stackId + '/members')
            .then(function(members) {
                badge.classList.remove('stack-loading');
                badge.classList.add('stack-expanded');
                var inserted = [];
                var insertAfter = card;
                var cardId = card.getAttribute('data-asset-id');
                members.forEach(function(m) {
                    if (m.asset_id === cardId) return; // skip the pick (already shown)
                    var tmp = document.createElement('div');
                    tmp.innerHTML = buildCardHtml(m);
                    var newCard = tmp.firstChild;
                    newCard.setAttribute('draggable', 'true');
                    insertAfter.parentNode.insertBefore(newCard, insertAfter.nextSibling);
                    inserted.push(newCard);
                    insertAfter = newCard;
                });
                expandedStacks[stackId] = inserted;
                // Sync checkboxes with selection state
                if (window.damBatch) {
                    inserted.forEach(function(el) {
                        var cb = el.querySelector('.asset-select-cb');
                        if (cb && window.damBatch.selected.has(cb.value)) {
                            cb.checked = true;
                            el.classList.add('selected');
                        }
                    });
                }
            })
            .catch(function(err) {
                badge.classList.remove('stack-loading');
                console.error('Stack expand error:', err);
            });
    });

    // Clean up expanded stacks on htmx page swap
    document.body.addEventListener('htmx:afterSwap', function(e) {
        if (e.detail.target && e.detail.target.id === 'results') {
            expandedStacks = {};
        }
    });
})();

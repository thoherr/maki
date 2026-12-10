// Browse page: map view.
//
// Leaflet map of the geotagged assets matching the current filter
// (/api/map), with clustered markers and popups that open the lightbox.
// Loaded after calendar.js; exposes window.damMap. Reaches the other
// sections only through window.* (damCalendar, damLightbox).
//
// Plain ES5, no template expressions.
/* ── Map view IIFE ───────────────────────────────────── */
window.damMap = (function() {
    var map = null;
    var clusterGroup = null;
    var container = document.getElementById('map-container');
    var truncatedDiv = null;

    var LABEL_COLORS = MAKI.labelColors;

    function initMap() {
        if (map) return;
        // Fix Leaflet icon paths for embedded assets
        L.Icon.Default.prototype.options.imagePath = '/static/images/';
        map = L.map('map-container', { zoomControl: true }).setView([30, 0], 2);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19
        }).addTo(map);
        clusterGroup = L.markerClusterGroup({
            maxClusterRadius: 50,
            spiderfyOnMaxZoom: true,
            showCoverageOnHover: false,
            disableClusteringAtZoom: 18
        });
        map.addLayer(clusterGroup);
    }

    function starsHtml(rating) {
        if (!rating) return '';
        var s = '';
        for (var i = 1; i <= 5; i++) s += (i <= rating) ? '\u2605' : '\u2606';
        return '<span class="popup-stars">' + s + '</span>';
    }

    function fetchAndRender() {
        initMap();
        var filterParams = window.damCalendar ? window.damCalendar.getFilterParams() : {};
        var qs = '';
        Object.keys(filterParams).forEach(function(k) {
            qs += (qs ? '&' : '') + encodeURIComponent(k) + '=' + encodeURIComponent(filterParams[k]);
        });
        MAKI.api.get('/api/map?' + qs)
            .then(function(data) {
                clusterGroup.clearLayers();
                if (truncatedDiv) { truncatedDiv.remove(); truncatedDiv = null; }

                var bounds = [];
                data.markers.forEach(function(m) {
                    var marker = L.marker([m.lat, m.lng]);
                    var popupHtml = '<div class="map-popup">';
                    if (m.preview) {
                        popupHtml += '<img class="map-popup-thumb" src="' + m.preview + '" loading="lazy" alt=""'
                            + ' data-id="' + m.id + '"'
                            + ' data-preview="' + m.preview + '"'
                            + ' data-name="' + MAKI.escHtml(m.name) + '"'
                            + ' data-rating="' + (m.rating || 0) + '"'
                            + ' data-label="' + (m.label || '') + '">';
                    }
                    popupHtml += '<a class="popup-detail-link" href="/asset/' + m.id + '">';
                    popupHtml += '<div class="popup-name">' + MAKI.escHtml(m.name) + '</div>';
                    popupHtml += '<div class="popup-meta">';
                    popupHtml += starsHtml(m.rating);
                    if (m.label && LABEL_COLORS[m.label]) {
                        popupHtml += '<span class="popup-label-dot" style="background:' + LABEL_COLORS[m.label] + '"></span>';
                    }
                    popupHtml += '</div>';
                    popupHtml += '</a>';
                    popupHtml += '</div>';
                    marker.bindPopup(popupHtml, { maxWidth: 200 });
                    clusterGroup.addLayer(marker);
                    bounds.push([m.lat, m.lng]);
                });

                if (bounds.length > 0) {
                    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
                }

                // Update results count with geo info
                var countEl = document.querySelector('.results-count');
                if (countEl && data.total > 0) {
                    var geoNote = ' (' + data.total + ' geotagged';
                    if (data.truncated) geoNote += ', showing first ' + data.markers.length;
                    geoNote += ')';
                    // Only append if not already there
                    if (countEl.textContent.indexOf('geotagged') === -1) {
                        countEl.textContent += geoNote;
                    }
                }

                if (data.truncated) {
                    truncatedDiv = document.createElement('div');
                    truncatedDiv.className = 'map-truncated';
                    truncatedDiv.textContent = 'Showing ' + data.markers.length + ' of ' + data.total + ' geotagged assets. Use filters to narrow results.';
                    container.parentNode.insertBefore(truncatedDiv, container.nextSibling);
                }
            })
            .catch(function(err) {
                console.error('Map fetch error:', err);
            });
    }

    function invalidateSize() {
        if (map) map.invalidateSize();
    }

    // Thumbnail click in map popup → open lightbox
    document.addEventListener('click', function(e) {
        var thumb = e.target.closest('.map-popup-thumb');
        if (!thumb) return;
        e.preventDefault();
        e.stopPropagation();
        if (!window.damLightbox) return;
        var assetId = thumb.getAttribute('data-id');
        // Find matching card in the grid (hidden but present in DOM)
        var cards = Array.from(document.querySelectorAll('.asset-card'));
        for (var i = 0; i < cards.length; i++) {
            if (cards[i].getAttribute('data-asset-id') === assetId) {
                window.damLightbox.open(i);
                return;
            }
        }
        // Fallback: standalone mode if card not on current page
        window.damLightbox.openWithData({
            id: assetId,
            preview: thumb.getAttribute('data-preview'),
            name: thumb.getAttribute('data-name'),
            rating: parseInt(thumb.getAttribute('data-rating') || '0'),
            label: thumb.getAttribute('data-label') || ''
        });
    });

    return { fetchAndRender: fetchAndRender, invalidateSize: invalidateSize };
})();

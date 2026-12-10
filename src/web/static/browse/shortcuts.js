// Browse page: entries for the keyboard help overlay (window.damHelp).
//
// Plain ES5, no template expressions.
if (window.damHelp) {
    window.damHelp.registerShortcuts([
        { title: 'Navigation', shortcuts: [
            { keys: '\u2190 \u2191 \u2192 \u2193', desc: 'Move focus between cards' },
            { keys: 'Shift+\u2190 / \u2192', desc: 'Previous / next page' },
            { keys: 'Enter / l', desc: 'Open lightbox' },
            { keys: 'd', desc: 'Open detail page' },
            window.makiAiEnabled ? { keys: 's', desc: 'Stroll from focused image' } : null,
            { keys: 'Escape', desc: 'Clear selection / focus' }
        ]},
        { title: 'Selection', shortcuts: [
            { keys: 'Space', desc: 'Toggle card selection' },
            { keys: '\u2318/Ctrl+A', desc: 'Select all on page' },
            { keys: 'Shift+\u2318/Ctrl+A', desc: 'Select all matching the current filter' },
            { keys: 'c', desc: 'Compare selected (2\u20134)' }
        ]},
        { title: 'Rating', shortcuts: [
            { keys: '1 \u2013 5', desc: 'Set rating' },
            { keys: '0', desc: 'Clear rating' }
        ]},
        { title: 'Color Label', shortcuts: [
            { keys: 'Alt+1\u20137', desc: 'Set label by number' },
            { keys: 'r, o, y, g, b, p, u', desc: 'Set label by color initial' },
            { keys: 'x, Alt+0', desc: 'Clear label' }
        ]},
        { title: 'Lightbox', shortcuts: [
            { keys: '\u2190 \u2192', desc: 'Previous / next' },
            { keys: 'Space', desc: 'Play / pause slideshow' },
            { keys: 'Click image', desc: 'Open detail page' },
            { keys: 'i', desc: 'Toggle info panel' },
            { keys: 'd', desc: 'Open detail page' },
            window.makiAiEnabled ? { keys: 's', desc: 'Stroll from this image' } : null,
            { keys: 'Escape', desc: 'Close lightbox' }
        ]},
        { title: 'Zoom (smart preview)', shortcuts: [
            { keys: ', (comma)', desc: 'Fit to view' },
            { keys: '. (period)', desc: 'Zoom to 100%' },
            { keys: '+ / =', desc: 'Zoom in' },
            { keys: '-', desc: 'Zoom out' }
        ]},
        { title: 'Views', shortcuts: [
            { keys: 'f', desc: 'Toggle facet sidebar' },
            { keys: 'Shift+F', desc: 'Toggle filter bar' },
            { keys: 'm', desc: 'Toggle map view' }
        ]},
        { title: 'General', shortcuts: [
            { keys: '?', desc: 'Show this help' }
        ]}
    ]);
}

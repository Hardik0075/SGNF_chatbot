/**
 * Small additions to the Decap admin UI.
 *
 * "sg-section": a heading that splits a long form into numbered sections
 * (Basic details, Photos, Price & stock...). Decap shows the field's label as the
 * heading and its hint as the line under it; admin.css styles and numbers them.
 * It is display-only: it has no default and never calls onChange, so Decap never
 * writes a value for it and the content files keep exactly the same shape.
 */
(function () {
    'use strict';
    if (!window.CMS || !window.h || !window.createClass) return;
    const h = window.h;

    const SectionControl = window.createClass({
        render: function () {
            return h('span', { className: 'sg-section-mark', id: this.props.forID, 'aria-hidden': 'true' });
        }
    });
    const SectionPreview = window.createClass({ render: function () { return null; } });

    CMS.registerWidget('sg-section', SectionControl, SectionPreview);
})();

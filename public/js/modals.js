/**
 * Modal management for LMS application
 * Handles closing modals on backdrop click
 */

(function() {
    'use strict';

    /**
     * Initialize modal handlers
     */
    function initModals() {
        // Close modal on backdrop click
        document.querySelectorAll('[data-modal="true"], .fixed.inset-0').forEach(function(modal) {
            modal.addEventListener('click', function(e) {
                if (e.target === modal) {
                    modal.classList.add('hidden');
                }
            });
        });

        // Close modal on button click
        document.querySelectorAll('[data-dismiss="modal"]').forEach(function(btn) {
            btn.addEventListener('click', function() {
                var modal = btn.closest('[data-modal="true"], .fixed.inset-0');
                if (modal) {
                    modal.classList.add('hidden');
                }
            });
        });
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initModals);
    } else {
        initModals();
    }
})();

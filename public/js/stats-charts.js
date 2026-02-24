/**
 * Statistics Charts for LMS Dashboard
 * Chart.js initialization and management
 */

(function() {
    'use strict';

    /**
     * Chart default configuration
     */
    var chartDefaults = {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
            y: {
                beginAtZero: true,
                grid: {
                    color: 'rgba(255, 255, 255, 0.1)'
                },
                ticks: {
                    color: '#9CA3AF'
                }
            },
            x: {
                grid: {
                    color: 'rgba(255, 255, 255, 0.1)'
                },
                ticks: {
                    color: '#9CA3AF'
                }
            }
        },
        plugins: {
            legend: {
                labels: {
                    color: '#E5E7EB'
                }
            }
        }
    };

    /**
     * Initialize registration trend chart
     * @param {HTMLCanvasElement} ctx - Canvas element
     * @param {Array} labels - Chart labels
     * @param {Array} data - Chart data
     */
    function initRegistrationChart(ctx, labels, data) {
        if (!ctx || !Chart) return;

        var chartData = {
            labels: labels,
            datasets: [{
                label: 'Новые пользователи',
                data: data,
                borderColor: 'rgb(75, 192, 192)',
                backgroundColor: 'rgba(75, 192, 192, 0.2)',
                tension: 0.1
            }]
        };

        new Chart(ctx, {
            type: 'line',
            data: chartData,
            options: chartDefaults
        });
    }

    /**
     * Initialize all charts on page
     */
    function initCharts() {
        // Registration chart
        var registrationCtx = document.getElementById('registrationChart');
        if (registrationCtx && window.chartRegistrationData) {
            initRegistrationChart(
                registrationCtx,
                window.chartRegistrationData.labels,
                window.chartRegistrationData.values
            );
        }
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCharts);
    } else {
        initCharts();
    }

    // Export for external use
    window.LMSCharts = {
        initRegistrationChart: initRegistrationChart,
        initCharts: initCharts,
        defaults: chartDefaults
    };
})();

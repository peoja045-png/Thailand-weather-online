/**
 * CFS Weather — Chart Manager
 * Uses Chart.js for temperature & precipitation visualizations
 */

const Charts = (() => {
  let tempChart = null;
  let precipChart = null;

  const CHART_DEFAULTS = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: {
          color: '#94a3b8',
          font: { family: "'Inter', sans-serif", size: 12 },
          padding: 20,
          usePointStyle: true,
          pointStyleWidth: 10,
        }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        titleColor: '#f1f5f9',
        bodyColor: '#94a3b8',
        borderColor: 'rgba(59, 130, 246, 0.3)',
        borderWidth: 1,
        cornerRadius: 8,
        padding: 12,
        titleFont: { family: "'Inter', sans-serif", weight: '600' },
        bodyFont: { family: "'Inter', sans-serif" },
        displayColors: true,
        boxPadding: 4,
      }
    },
    scales: {
      x: {
        ticks: {
          color: '#64748b',
          font: { family: "'Inter', sans-serif", size: 11 },
          maxRotation: 45,
        },
        grid: {
          color: 'rgba(255, 255, 255, 0.04)',
        }
      },
      y: {
        ticks: {
          color: '#64748b',
          font: { family: "'Inter', sans-serif", size: 11 },
        },
        grid: {
          color: 'rgba(255, 255, 255, 0.04)',
        }
      }
    }
  };

  // ===== Render Temperature Chart =====
  function renderTemperatureChart(canvasId, chartData) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (tempChart) tempChart.destroy();

    // Add confidence zones as background
    const confidencePlugin = {
      id: 'confidenceZones',
      beforeDraw: (chart) => {
        const { ctx, chartArea } = chart;
        if (!chartArea) return;
        const totalDays = chart.data.labels.length;

        // Zone: high confidence (green)
        const highEnd = Math.min(3, totalDays);
        drawZone(ctx, chartArea, 0, highEnd, totalDays, 'rgba(34, 197, 94, 0.03)');

        // Zone: medium confidence (yellow)
        const medEnd = Math.min(7, totalDays);
        drawZone(ctx, chartArea, highEnd, medEnd, totalDays, 'rgba(132, 204, 22, 0.03)');

        // Zone: low confidence (orange)
        const lowEnd = Math.min(15, totalDays);
        drawZone(ctx, chartArea, medEnd, lowEnd, totalDays, 'rgba(245, 158, 11, 0.03)');

        // Zone: trend only (red)
        if (totalDays > 15) {
          drawZone(ctx, chartArea, lowEnd, totalDays, totalDays, 'rgba(239, 68, 68, 0.03)');
        }
      }
    };

    tempChart = new Chart(ctx, {
      type: 'line',
      data: chartData,
      options: {
        ...CHART_DEFAULTS,
        scales: {
          ...CHART_DEFAULTS.scales,
          y: {
            ...CHART_DEFAULTS.scales.y,
            title: {
              display: true,
              text: '°C',
              color: '#64748b',
              font: { family: "'Inter', sans-serif", size: 12 },
            }
          }
        },
        plugins: {
          ...CHART_DEFAULTS.plugins,
          title: {
            display: false,
          }
        }
      },
      plugins: [confidencePlugin],
    });
  }

  function drawZone(ctx, area, startIdx, endIdx, total, color) {
    const w = area.right - area.left;
    const x1 = area.left + (startIdx / total) * w;
    const x2 = area.left + (endIdx / total) * w;
    ctx.fillStyle = color;
    ctx.fillRect(x1, area.top, x2 - x1, area.bottom - area.top);
  }

  // ===== Render Precipitation Chart =====
  function renderPrecipChart(canvasId, chartData) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (precipChart) precipChart.destroy();

    precipChart = new Chart(ctx, {
      type: 'bar',
      data: chartData,
      options: {
        ...CHART_DEFAULTS,
        scales: {
          ...CHART_DEFAULTS.scales,
          y: {
            ...CHART_DEFAULTS.scales.y,
            title: {
              display: true,
              text: 'มม.',
              color: '#64748b',
              font: { family: "'Inter', sans-serif", size: 12 },
            },
            beginAtZero: true,
          },
          y1: {
            position: 'right',
            title: {
              display: true,
              text: '%',
              color: '#64748b',
              font: { family: "'Inter', sans-serif", size: 12 },
            },
            min: 0,
            max: 100,
            ticks: {
              color: '#64748b',
              font: { family: "'Inter', sans-serif", size: 11 },
            },
            grid: { display: false },
          }
        }
      }
    });
  }

  // ===== Destroy Charts =====
  function destroyAll() {
    if (tempChart) { tempChart.destroy(); tempChart = null; }
    if (precipChart) { precipChart.destroy(); precipChart = null; }
  }

  return {
    renderTemperatureChart,
    renderPrecipChart,
    destroyAll,
  };
})();

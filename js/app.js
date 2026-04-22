/**
 * CFS Weather — Main Application Controller
 * Orchestrates data loading, processing, and UI rendering
 */

const App = (() => {
  let currentLocation = {
    name: 'กรุงเทพมหานคร',
    latitude: 13.7563,
    longitude: 100.5018,
    timezone: 'Asia/Bangkok',
  };

  let searchTimeout = null;

  // ===== Boot =====
  async function init() {
    UI.showLoading();
    UI.initUI();

    // Initialize data manager (IndexedDB)
    await DataManager.init();

    // Setup search
    initSearch();

    // Load weather data
    await loadWeather();

    UI.hideLoading();
  }

  // ===== Load All Weather Data =====
  async function loadWeather() {
    try {
      // 1. Fetch forecast (0-16 days)
      const forecastResult = await DataManager.getForecast(
        currentLocation.latitude,
        currentLocation.longitude
      );

      const forecastData = forecastResult.data;
      const source = forecastResult.source;

      // 2. Process data
      const current = Processor.processCurrent(forecastData);
      const hourly = Processor.processHourly(forecastData);
      const daily = Processor.processDaily(forecastData);

      // 3. Render current weather
      UI.renderHero(current, currentLocation.name);

      // 4. Render confidence bar (showing "day 0" position)
      UI.renderConfidenceBar(0);

      // 5. Render hourly strip
      UI.renderHourly(hourly);

      // 6. Render 7-day cards
      UI.renderDailyCards(daily);

      // 7. Render extended 8-16 days
      UI.renderExtended(daily);

      // 8. Charts
      const tempChartData = Processor.prepareTemperatureChartData(daily);
      const precipChartData = Processor.preparePrecipChartData(daily);
      Charts.renderTemperatureChart('chart-temperature', tempChartData);
      Charts.renderPrecipChart('chart-precipitation', precipChartData);

      // 9. Fetch seasonal data (15-30 days)
      let anomalyData = [];
      try {
        const seasonalResult = await DataManager.getSeasonalForecast(
          currentLocation.latitude,
          currentLocation.longitude
        );
        anomalyData = Processor.processSeasonalAnomalies(seasonalResult.data);
      } catch (err) {
        console.warn('Seasonal data unavailable:', err);
      }

      // 10. Render anomalies
      UI.renderAnomalies(anomalyData);

      // 11. Analyze & render alerts
      const alerts = Alerts.getAllAlerts(daily, anomalyData);
      UI.renderAlerts(alerts);

      // 12. Update status
      UI.updateDataStatus(source);
      UI.updateTimestamp();

      // 13. Update data source indicators
      updateSourceIndicators(source, forecastResult.fresh);

    } catch (error) {
      console.error('Failed to load weather:', error);
      showError(error.message);
    }
  }

  // ===== Search System =====
  function initSearch() {
    const input = document.getElementById('search-input');
    const suggestions = document.getElementById('search-suggestions');
    if (!input || !suggestions) return;

    input.addEventListener('input', (e) => {
      const query = e.target.value.trim();
      clearTimeout(searchTimeout);

      if (query.length < 2) {
        suggestions.classList.remove('active');
        return;
      }

      searchTimeout = setTimeout(async () => {
        const results = await DataManager.searchLocation(query);
        renderSearchResults(results, suggestions);
      }, 300);
    });

    input.addEventListener('focus', () => {
      if (input.value.trim().length >= 2) {
        suggestions.classList.add('active');
      }
    });

    // Close suggestions on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.location-search')) {
        suggestions.classList.remove('active');
      }
    });

    // Enter key
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = suggestions.querySelector('.search-suggestion-item');
        if (first) first.click();
      }
    });
  }

  function renderSearchResults(results, container) {
    container.innerHTML = '';

    if (results.length === 0) {
      container.innerHTML = '<div class="search-suggestion-item" style="color:var(--text-muted)">ไม่พบสถานที่ในประเทศไทย</div>';
      container.classList.add('active');
      return;
    }

    results.forEach(r => {
      const item = document.createElement('div');
      item.className = 'search-suggestion-item';
      // Build location detail: ตำบล > อำเภอ > จังหวัด
      const parts = [r.admin3, r.admin2, r.admin1].filter(Boolean);
      const detail = parts.length > 0 ? parts.join(' · ') : 'ไทย';
      item.innerHTML = `<span>📍</span> <span>${r.name}</span><span style="color:var(--text-muted);font-size:0.78em;margin-left:auto">${detail}</span>`;
      item.addEventListener('click', () => {
        // Build readable name: ชื่อสถานที่, อำเภอ, จังหวัด
        const nameParts = [r.name];
        if (r.admin2) nameParts.push(r.admin2);
        if (r.admin1) nameParts.push(r.admin1);
        currentLocation = {
          name: nameParts.join(', '),
          latitude: r.latitude,
          longitude: r.longitude,
          timezone: r.timezone,
        };
        document.getElementById('search-input').value = r.name;
        container.classList.remove('active');
        reloadWeather();
      });
      container.appendChild(item);
    });

    container.classList.add('active');
  }

  // ===== Reload Weather =====
  async function reloadWeather() {
    // Show subtle loading state
    document.querySelector('.hero-section')?.classList.add('skeleton');
    Charts.destroyAll();

    await loadWeather();

    document.querySelector('.hero-section')?.classList.remove('skeleton');
  }

  // ===== Update Source Indicators =====
  function updateSourceIndicators(source, fresh) {
    const primary = document.getElementById('source-primary');
    const fallback = document.getElementById('source-fallback');
    const cached = document.getElementById('source-cached');

    if (primary) primary.querySelector('.source-dot').className = `source-dot ${source === 'primary' ? 'active' : ''}`;
    if (fallback) fallback.querySelector('.source-dot').className = `source-dot ${source === 'fallback' ? 'active' : 'fallback'}`;
    if (cached) cached.querySelector('.source-dot').className = `source-dot ${!fresh ? 'active' : 'cached'}`;
  }

  // ===== Error Display =====
  function showError(message) {
    UI.hideLoading();
    const hero = document.querySelector('.hero-section');
    if (hero) {
      hero.innerHTML = `
        <div style="text-align:center;padding:40px;">
          <div style="font-size:3rem;margin-bottom:16px;">⚠️</div>
          <h2 style="margin-bottom:8px;">ไม่สามารถโหลดข้อมูลสภาพอากาศ</h2>
          <p style="color:var(--text-muted);margin-bottom:16px;">${message}</p>
          <button onclick="App.reload()" style="
            background:var(--gradient-accent);
            border:none;
            color:white;
            padding:10px 24px;
            border-radius:var(--radius-full);
            cursor:pointer;
            font-family:var(--font-sans);
            font-weight:600;
          ">ลองใหม่อีกครั้ง</button>
        </div>
      `;
    }
  }

  return {
    init,
    reload: reloadWeather,
  };
})();

// ===== Start Application =====
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

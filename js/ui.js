/**
 * CFS Weather — UI Renderer
 * Builds all DOM elements and handles interactions
 */

const UI = (() => {

  // ===== Background Particles =====
  function createParticles() {
    const container = document.querySelector('.bg-atmosphere');
    if (!container) return;
    for (let i = 0; i < 30; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      p.style.left = Math.random() * 100 + '%';
      p.style.animationDuration = (8 + Math.random() * 15) + 's';
      p.style.animationDelay = Math.random() * 10 + 's';
      p.style.width = (1 + Math.random() * 2) + 'px';
      p.style.height = p.style.width;
      container.appendChild(p);
    }
  }

  // ===== Loading Overlay =====
  function showLoading() {
    const el = document.getElementById('loading-overlay');
    if (el) {
      el.classList.remove('fade-out');
      el.style.display = 'flex';
    }
  }

  function hideLoading() {
    const el = document.getElementById('loading-overlay');
    if (el) {
      el.classList.add('fade-out');
      setTimeout(() => { el.style.display = 'none'; }, 500);
    }
  }

  // ===== Render Current Weather Hero =====
  function renderHero(current, locationName) {
    if (!current) return;

    document.getElementById('hero-location-name').textContent = locationName || 'กรุงเทพมหานคร';
    document.getElementById('hero-temp').innerHTML = `${current.temperature}<span class="unit">°C</span>`;
    document.getElementById('hero-condition').textContent = current.condition;
    document.getElementById('hero-weather-icon').textContent = current.icon;

    // Details
    document.getElementById('detail-feels').textContent = `${current.feelsLike}°C`;
    document.getElementById('detail-humidity').textContent = `${current.humidity}%`;
    document.getElementById('detail-wind').textContent = `${current.windSpeed} กม./ชม. ${current.windDirection.arrow}`;
    document.getElementById('detail-pressure').textContent = `${current.pressure} hPa`;

    // Animate
    document.querySelector('.hero-section').classList.add('fade-in');
  }

  // ===== Render Confidence Bar =====
  function renderConfidenceBar(currentDayIndex) {
    const fill = document.querySelector('.confidence-bar-fill');
    const marker = document.querySelector('.confidence-bar-marker');
    if (!fill || !marker) return;

    const totalDays = 30;
    const percent = Math.min(100, (currentDayIndex / totalDays) * 100);
    fill.style.width = '100%';
    marker.style.left = `${percent}%`;
  }

  // ===== Render Hourly Forecast =====
  function renderHourly(hourlyData) {
    const container = document.getElementById('hourly-strip');
    if (!container) return;
    container.innerHTML = '';

    hourlyData.forEach((h, i) => {
      const item = document.createElement('div');
      item.className = `hourly-item${h.isNow ? ' now' : ''}`;
      item.style.animationDelay = `${i * 40}ms`;
      item.innerHTML = `
        <span class="hourly-time">${h.isNow ? 'ตอนนี้' : h.timeStr}</span>
        <span class="hourly-icon">${h.icon}</span>
        <span class="hourly-temp">${h.temperature}°</span>
        ${h.precipProb > 0 ? `<span class="hourly-rain">💧 ${h.precipProb}%</span>` : ''}
      `;
      container.appendChild(item);
    });

    container.classList.add('stagger-in');
  }

  // ===== Render Daily Forecast (0-7 days) — Cards =====
  function renderDailyCards(dailyData) {
    const container = document.getElementById('daily-grid');
    if (!container) return;
    container.innerHTML = '';

    const shortRange = dailyData.slice(0, 7);

    shortRange.forEach((d, i) => {
      const card = document.createElement('div');
      card.className = `daily-card conf-${d.confidence.level}`;
      card.innerHTML = `
        <div class="daily-conf-dot" style="background:${d.confidence.color}" title="ความมั่นใจ: ${d.confidence.label}"></div>
        <div class="daily-day">${d.dayName}</div>
        <div class="daily-date">${d.dateStr}</div>
        <div class="daily-icon">${d.icon}</div>
        <div class="daily-temps">
          <span class="daily-high">${d.tempMax}°</span>
          <span class="daily-low">${d.tempMin}°</span>
        </div>
        ${d.precipProb > 0 ? `<div class="daily-rain-chance">💧 ${d.precipProb}%</div>` : '<div class="daily-rain-chance" style="color:var(--text-muted)">—</div>'}
      `;
      container.appendChild(card);
    });

    container.classList.add('stagger-in');
  }

  // ===== Render Extended Forecast (8-16 days) — Rows =====
  function renderExtended(dailyData) {
    const container = document.getElementById('extended-grid');
    if (!container) return;
    container.innerHTML = '';

    const extended = dailyData.slice(7);
    if (extended.length === 0) {
      container.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-muted);">ไม่มีข้อมูลพยากรณ์ 8-16 วัน</div>';
      return;
    }

    extended.forEach(d => {
      const row = document.createElement('div');
      row.className = 'extended-row';
      row.innerHTML = `
        <div class="extended-day">
          ${d.dayName}
          <div class="ext-date">${d.dateStr}</div>
        </div>
        <div class="extended-icon">${d.icon}</div>
        <div class="extended-temp-bar">
          <div class="extended-temp-range" style="left:${d.barLeft}%;width:${Math.max(d.barWidth, 5)}%"></div>
        </div>
        <div class="extended-temps">
          <span class="temp-low">${d.tempMin}°</span>
          <span class="temp-high">${d.tempMax}°</span>
        </div>
        <div class="extended-rain">${d.precipProb > 0 ? `💧${d.precipProb}%` : '—'}</div>
      `;
      container.appendChild(row);
    });
  }

  // ===== Render Anomaly Cards (Sub-seasonal) =====
  function renderAnomalies(anomalyData) {
    const container = document.getElementById('anomaly-grid');
    if (!container) return;
    container.innerHTML = '';

    if (!anomalyData || anomalyData.length === 0) {
      container.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-muted);">ไม่สามารถโหลดข้อมูลแนวโน้มระยะยาว</div>';
      return;
    }

    anomalyData.forEach(w => {
      // Temperature anomaly card
      const tempCard = document.createElement('div');
      const tempClass = w.tempAnomaly > 0.5 ? 'warm' : (w.tempAnomaly < -0.5 ? 'cool' : '');
      const valueClass = w.tempAnomaly > 0 ? 'positive' : (w.tempAnomaly < 0 ? 'negative' : 'neutral');
      tempCard.className = `anomaly-card ${tempClass}`;
      tempCard.innerHTML = `
        <div class="anomaly-header">
          <div class="anomaly-title">🌡️ อุณหภูมิเฉลี่ย</div>
          <div class="anomaly-period">สัปดาห์ ${w.weekNumber}</div>
        </div>
        <div class="anomaly-value ${valueClass}">${w.tempAnomaly > 0 ? '+' : ''}${w.tempAnomaly}°C</div>
        <div class="anomaly-interpretation">${w.tempInterpretation.emoji} ${w.tempInterpretation.text}</div>
        <div style="margin-top:8px;font-size:0.72rem;color:var(--text-muted)">
          ${w.startDate} — ${w.endDate} | ความมั่นใจ ${w.confidence}%
        </div>
      `;
      container.appendChild(tempCard);

      // Precipitation anomaly card
      const rainCard = document.createElement('div');
      const rainClass = w.rainAnomaly > 10 ? 'wet' : '';
      const rainValueClass = w.rainAnomaly > 0 ? 'positive' : (w.rainAnomaly < 0 ? 'negative' : 'neutral');
      rainCard.className = `anomaly-card ${rainClass}`;
      rainCard.innerHTML = `
        <div class="anomaly-header">
          <div class="anomaly-title">🌧️ ปริมาณฝน</div>
          <div class="anomaly-period">สัปดาห์ ${w.weekNumber}</div>
        </div>
        <div class="anomaly-value ${rainValueClass}">${w.rainAnomaly > 0 ? '+' : ''}${w.rainAnomaly}%</div>
        <div class="anomaly-interpretation">${w.rainInterpretation.emoji} ${w.rainInterpretation.text}</div>
        <div style="margin-top:8px;font-size:0.72rem;color:var(--text-muted)">
          เทียบกับค่าเฉลี่ยรายปี | ความมั่นใจ ${w.confidence}%
        </div>
      `;
      container.appendChild(rainCard);
    });
  }

  // ===== Render Alert Banner =====
  function renderAlerts(alerts) {
    const container = document.getElementById('alert-container');
    if (!container) return;
    container.innerHTML = '';

    if (!alerts || alerts.length === 0) {
      return;
    }

    alerts.forEach((alert, i) => {
      const banner = document.createElement('div');
      banner.className = 'alert-banner active';
      banner.style.animationDelay = `${i * 100}ms`;

      if (alert.severity === 'warning') {
        banner.style.background = 'linear-gradient(90deg, rgba(245, 158, 11, 0.12), rgba(251, 191, 36, 0.08))';
        banner.style.borderColor = 'rgba(245, 158, 11, 0.3)';
      }

      banner.innerHTML = `
        <div class="alert-icon">${alert.icon}</div>
        <div class="alert-text">
          <div class="alert-title">${alert.title}</div>
          <div class="alert-desc">${alert.description}</div>
        </div>
        <button class="alert-close" onclick="this.parentElement.remove()" aria-label="ปิดการแจ้งเตือน">✕</button>
      `;
      container.appendChild(banner);
    });
  }

  // ===== Update Data Source Status =====
  function updateDataStatus(source) {
    const dot = document.getElementById('status-dot');
    const text = document.getElementById('status-text');
    if (!dot || !text) return;

    const statusMap = {
      'primary': { class: '', text: 'Open-Meteo (หลัก)', dotClass: '' },
      'fallback': { class: 'warning', text: 'โหมดสำรอง', dotClass: 'warning' },
      'cached': { class: '', text: 'ข้อมูลแคช', dotClass: '' },
      'stale-cache': { class: 'warning', text: 'แคชเก่า', dotClass: 'warning' },
      'simulated': { class: 'warning', text: 'ข้อมูลจำลอง', dotClass: 'warning' },
    };

    const s = statusMap[source] || statusMap['primary'];
    dot.className = `status-dot ${s.dotClass}`;
    text.textContent = s.text;
  }

  // ===== Update Timestamp =====
  function updateTimestamp() {
    const el = document.getElementById('update-time');
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleString('th-TH', {
      dateStyle: 'long',
      timeStyle: 'short',
    });
  }

  // ===== Progressive Disclosure Toggle =====
  function initSubseasonalToggle() {
    const btn = document.getElementById('subseasonal-toggle');
    const content = document.getElementById('subseasonal-content');
    if (!btn || !content) return;

    btn.addEventListener('click', () => {
      btn.classList.toggle('expanded');
      content.classList.toggle('expanded');
    });
  }

  // ===== Chart Tab Switching =====
  function initChartTabs() {
    const tabs = document.querySelectorAll('.tab-btn[data-chart]');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        document.querySelectorAll('.chart-panel').forEach(p => p.style.display = 'none');
        const target = document.getElementById(tab.dataset.chart);
        if (target) target.style.display = 'block';
      });
    });
  }

  // ===== Init All UI =====
  function initUI() {
    createParticles();
    initSubseasonalToggle();
    initChartTabs();
  }

  return {
    showLoading,
    hideLoading,
    renderHero,
    renderConfidenceBar,
    renderHourly,
    renderDailyCards,
    renderExtended,
    renderAnomalies,
    renderAlerts,
    updateDataStatus,
    updateTimestamp,
    initUI,
  };
})();

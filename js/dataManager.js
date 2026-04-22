/**
 * CFS Weather — Data Manager
 * Handles API calls, caching (IndexedDB), and fallback mechanisms
 */

const DataManager = (() => {
  // ===== Configuration =====
  const CONFIG = {
    apis: {
      primary: {
        name: 'Open-Meteo',
        baseUrl: 'https://api.open-meteo.com/v1',
        forecast: '/forecast',
        seasonal: '/seasonal',
      },
      fallback: {
        name: 'Open-Meteo (Ensemble)',
        baseUrl: 'https://ensemble-api.open-meteo.com/v1',
        forecast: '/ensemble',
      }
    },
    cache: {
      dbName: 'CFSWeatherCache',
      dbVersion: 1,
      storeName: 'weatherData',
      maxAge: {
        current: 30 * 60 * 1000,       // 30 minutes
        hourly: 60 * 60 * 1000,         // 1 hour
        daily: 6 * 60 * 60 * 1000,      // 6 hours
        seasonal: 24 * 60 * 60 * 1000,  // 24 hours
      }
    },
    defaults: {
      latitude: 13.7563,   // Bangkok
      longitude: 100.5018,
      timezone: 'Asia/Bangkok',
    }
  };

  let db = null;
  let currentSource = 'primary';

  // ===== IndexedDB Cache =====
  async function initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(CONFIG.cache.dbName, CONFIG.cache.dbVersion);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(CONFIG.cache.storeName)) {
          db.createObjectStore(CONFIG.cache.storeName, { keyPath: 'key' });
        }
      };
      request.onsuccess = (e) => {
        db = e.target.result;
        resolve(db);
      };
      request.onerror = (e) => {
        console.warn('IndexedDB init failed, using memory cache', e);
        resolve(null);
      };
    });
  }

  async function getCached(key) {
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(CONFIG.cache.storeName, 'readonly');
        const store = tx.objectStore(CONFIG.cache.storeName);
        const request = store.get(key);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function setCache(key, data, type = 'daily') {
    if (!db) return;
    const maxAge = CONFIG.cache.maxAge[type] || CONFIG.cache.maxAge.daily;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(CONFIG.cache.storeName, 'readwrite');
        const store = tx.objectStore(CONFIG.cache.storeName);
        store.put({
          key,
          data,
          timestamp: Date.now(),
          expiresAt: Date.now() + maxAge,
          source: currentSource,
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  function isCacheValid(cached) {
    if (!cached) return false;
    return Date.now() < cached.expiresAt;
  }

  // ===== API Fetching with Fallback =====
  async function fetchWithFallback(buildUrl, cacheKey, cacheType = 'daily') {
    // Check cache first
    const cached = await getCached(cacheKey);
    if (isCacheValid(cached)) {
      currentSource = 'cached';
      return { data: cached.data, source: 'cached', fresh: false };
    }

    // Try primary API
    try {
      const url = buildUrl(CONFIG.apis.primary);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      currentSource = 'primary';
      await setCache(cacheKey, data, cacheType);
      return { data, source: 'primary', fresh: true };
    } catch (err) {
      console.warn('Primary API failed:', err.message);
    }

    // Try fallback API
    try {
      const url = buildUrl(CONFIG.apis.fallback);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      currentSource = 'fallback';
      await setCache(cacheKey, data, cacheType);
      return { data, source: 'fallback', fresh: true };
    } catch (err) {
      console.warn('Fallback API failed:', err.message);
    }

    // Return stale cache if available
    if (cached) {
      currentSource = 'stale-cache';
      return { data: cached.data, source: 'stale-cache', fresh: false };
    }

    throw new Error('All data sources unavailable');
  }

  // ===== Public API Methods =====

  /**
   * Get current + hourly + daily forecast (0-16 days)
   */
  async function getForecast(lat, lon) {
    lat = lat || CONFIG.defaults.latitude;
    lon = lon || CONFIG.defaults.longitude;
    const tz = CONFIG.defaults.timezone;

    const cacheKey = `forecast_${lat}_${lon}`;

    return fetchWithFallback((api) => {
      if (api.name === 'Open-Meteo') {
        return `${api.baseUrl}${api.forecast}?latitude=${lat}&longitude=${lon}` +
          `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure` +
          `&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m` +
          `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant` +
          `&timezone=${tz}&forecast_days=16`;
      } else {
        // Ensemble fallback
        return `${api.baseUrl}${api.forecast}?latitude=${lat}&longitude=${lon}` +
          `&hourly=temperature_2m,precipitation` +
          `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum` +
          `&timezone=${tz}&forecast_days=16`;
      }
    }, cacheKey, 'hourly');
  }

  /**
   * Get seasonal/sub-seasonal forecast (CFSv2 simulation)
   * Open-Meteo seasonal API provides 6 months ahead
   */
  async function getSeasonalForecast(lat, lon) {
    lat = lat || CONFIG.defaults.latitude;
    lon = lon || CONFIG.defaults.longitude;

    const cacheKey = `seasonal_${lat}_${lon}`;

    try {
      return await fetchWithFallback((api) => {
        return `https://seasonal-api.open-meteo.com/v1/seasonal?latitude=${lat}&longitude=${lon}` +
          `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum` +
          `&timezone=auto&forecast_days=30`;
      }, cacheKey, 'seasonal');
    } catch {
      // Generate simulated CFS anomaly data as ultimate fallback
      return {
        data: generateSimulatedAnomalies(lat, lon),
        source: 'simulated',
        fresh: true
      };
    }
  }

  /**
   * Geocoding — search for location (Thailand only, tambon level)
   */
  async function searchLocation(query) {
    if (!query || query.length < 2) return [];
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=20&language=th&format=json`;
      const response = await fetch(url);
      const data = await response.json();
      // Filter Thailand only
      const thaiResults = (data.results || []).filter(r => r.country_code === 'TH');
      return thaiResults.slice(0, 10).map(r => ({
        name: r.name,
        country: 'ไทย',
        admin1: r.admin1 || '',  // จังหวัด
        admin2: r.admin2 || '',  // อำเภอ
        admin3: r.admin3 || '',  // ตำบล
        latitude: r.latitude,
        longitude: r.longitude,
        timezone: r.timezone || 'Asia/Bangkok',
      }));
    } catch {
      return [];
    }
  }

  // ===== Simulated CFS Anomaly Data =====
  function generateSimulatedAnomalies(lat, lon) {
    const weeks = [];
    const now = new Date();
    const baseTemp = lat < 23.5 ? 30 : (lat < 40 ? 22 : 15); // Rough baseline

    for (let w = 2; w <= 4; w++) {
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() + (w * 7));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);

      // Simulated anomalies with some randomness
      const tempAnomaly = (Math.random() - 0.4) * 4; // Slight warm bias
      const rainAnomaly = (Math.random() - 0.5) * 60; // -30% to +30%

      weeks.push({
        weekNumber: w,
        startDate: weekStart.toISOString().split('T')[0],
        endDate: weekEnd.toISOString().split('T')[0],
        temperatureAnomaly: Math.round(tempAnomaly * 10) / 10,
        precipitationAnomaly: Math.round(rainAnomaly),
        baselineTemp: baseTemp,
        confidence: Math.max(15, 70 - (w * 10)), // Decreasing confidence
      });
    }

    return { weeks, source: 'CFSv2-simulated', generatedAt: now.toISOString() };
  }

  // ===== Initialization =====
  async function init() {
    await initDB();
  }

  // ===== Status =====
  function getStatus() {
    return {
      source: currentSource,
      cacheAvailable: db !== null,
    };
  }

  return {
    init,
    getForecast,
    getSeasonalForecast,
    searchLocation,
    getStatus,
    CONFIG,
  };
})();

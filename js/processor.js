/**
 * CFS Weather — Data Processor
 * Transforms raw API data into display-ready format
 * Handles anomaly calculation and confidence scoring
 */

const Processor = (() => {

  // ===== Weather Code Mapping =====
  const WEATHER_CODES = {
    0: { icon: '☀️', label: 'ท้องฟ้าแจ่มใส', labelEn: 'Clear sky' },
    1: { icon: '🌤️', label: 'ส่วนใหญ่แจ่มใส', labelEn: 'Mainly clear' },
    2: { icon: '⛅', label: 'มีเมฆบางส่วน', labelEn: 'Partly cloudy' },
    3: { icon: '☁️', label: 'มีเมฆมาก', labelEn: 'Overcast' },
    45: { icon: '🌫️', label: 'หมอกลง', labelEn: 'Fog' },
    48: { icon: '🌫️', label: 'หมอกแข็งตัว', labelEn: 'Rime fog' },
    51: { icon: '🌦️', label: 'ฝนปรอยเล็กน้อย', labelEn: 'Light drizzle' },
    53: { icon: '🌦️', label: 'ฝนปรอยปานกลาง', labelEn: 'Moderate drizzle' },
    55: { icon: '🌧️', label: 'ฝนปรอยหนัก', labelEn: 'Dense drizzle' },
    61: { icon: '🌧️', label: 'ฝนเล็กน้อย', labelEn: 'Slight rain' },
    63: { icon: '🌧️', label: 'ฝนปานกลาง', labelEn: 'Moderate rain' },
    65: { icon: '🌧️', label: 'ฝนตกหนัก', labelEn: 'Heavy rain' },
    71: { icon: '🌨️', label: 'หิมะเล็กน้อย', labelEn: 'Slight snow' },
    73: { icon: '🌨️', label: 'หิมะปานกลาง', labelEn: 'Moderate snow' },
    75: { icon: '❄️', label: 'หิมะตกหนัก', labelEn: 'Heavy snow' },
    80: { icon: '🌦️', label: 'ฝนซู่เล็กน้อย', labelEn: 'Slight showers' },
    81: { icon: '🌧️', label: 'ฝนซู่ปานกลาง', labelEn: 'Moderate showers' },
    82: { icon: '⛈️', label: 'ฝนซู่รุนแรง', labelEn: 'Violent showers' },
    95: { icon: '⛈️', label: 'พายุฝนฟ้าคะนอง', labelEn: 'Thunderstorm' },
    96: { icon: '⛈️', label: 'พายุฟ้าคะนอง+ลูกเห็บ', labelEn: 'Thunderstorm with hail' },
    99: { icon: '⛈️', label: 'พายุรุนแรง+ลูกเห็บ', labelEn: 'Severe thunderstorm' },
  };

  function getWeatherInfo(code) {
    return WEATHER_CODES[code] || { icon: '🌡️', label: 'ไม่ทราบสภาพอากาศ', labelEn: 'Unknown' };
  }

  // ===== Confidence Scoring =====
  function getConfidenceLevel(dayIndex) {
    if (dayIndex <= 2) return { level: 'high', label: 'สูง', color: '#22c55e', percent: 90 - (dayIndex * 5) };
    if (dayIndex <= 6) return { level: 'medium', label: 'ปานกลาง', color: '#84cc16', percent: 70 - ((dayIndex - 3) * 5) };
    if (dayIndex <= 14) return { level: 'low', label: 'ต่ำ', color: '#f59e0b', percent: 50 - ((dayIndex - 7) * 3) };
    return { level: 'trend', label: 'แนวโน้มเท่านั้น', color: '#ef4444', percent: Math.max(10, 30 - ((dayIndex - 15) * 1)) };
  }

  function getConfidenceBadgeClass(dayIndex) {
    const conf = getConfidenceLevel(dayIndex);
    return `badge-${conf.level}`;
  }

  // ===== Wind Direction =====
  function getWindDirection(degrees) {
    const directions = ['เหนือ', 'ตะวันออกเฉียงเหนือ', 'ตะวันออก', 'ตะวันออกเฉียงใต้', 'ใต้', 'ตะวันตกเฉียงใต้', 'ตะวันตก', 'ตะวันตกเฉียงเหนือ'];
    const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
    const index = Math.round(degrees / 45) % 8;
    return { name: directions[index], arrow: arrows[index] };
  }

  // ===== Process Current Weather =====
  function processCurrent(data) {
    if (!data || !data.current) return null;
    const c = data.current;
    const weather = getWeatherInfo(c.weather_code);
    const wind = getWindDirection(c.wind_direction_10m || 0);

    return {
      temperature: Math.round(c.temperature_2m),
      feelsLike: Math.round(c.apparent_temperature),
      humidity: c.relative_humidity_2m,
      pressure: Math.round(c.surface_pressure || 0),
      windSpeed: Math.round(c.wind_speed_10m),
      windDirection: wind,
      precipitation: c.precipitation || 0,
      weatherCode: c.weather_code,
      icon: weather.icon,
      condition: weather.label,
      conditionEn: weather.labelEn,
    };
  }

  // ===== Process Hourly Forecast =====
  function processHourly(data) {
    if (!data || !data.hourly) return [];
    const h = data.hourly;
    const now = new Date();
    const items = [];

    for (let i = 0; i < Math.min(h.time.length, 48); i++) {
      const time = new Date(h.time[i]);
      if (time < now - 3600000) continue; // Skip past hours (-1hr buffer)

      const weather = getWeatherInfo(h.weather_code?.[i] || 0);
      items.push({
        time: time,
        timeStr: time.getHours().toString().padStart(2, '0') + ':00',
        isNow: Math.abs(time - now) < 3600000,
        temperature: Math.round(h.temperature_2m[i]),
        precipProb: h.precipitation_probability?.[i] || 0,
        precipitation: h.precipitation?.[i] || 0,
        windSpeed: Math.round(h.wind_speed_10m?.[i] || 0),
        icon: weather.icon,
        condition: weather.label,
      });

      if (items.length >= 24) break;
    }

    return items;
  }

  // ===== Process Daily Forecast (0-16 days) =====
  function processDaily(data) {
    if (!data || !data.daily) return [];
    const d = data.daily;
    const days = [];
    const dayNames = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
    const monthNames = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

    // Calculate temp range for bar visualization
    let allTemps = [];
    for (let i = 0; i < d.time.length; i++) {
      allTemps.push(d.temperature_2m_min?.[i] || 0, d.temperature_2m_max?.[i] || 0);
    }
    const globalMin = Math.min(...allTemps);
    const globalMax = Math.max(...allTemps);
    const tempRange = globalMax - globalMin || 1;

    for (let i = 0; i < d.time.length; i++) {
      const date = new Date(d.time[i] + 'T00:00:00');
      const weather = getWeatherInfo(d.weather_code?.[i] || 0);
      const confidence = getConfidenceLevel(i);
      const tMin = Math.round(d.temperature_2m_min?.[i] || 0);
      const tMax = Math.round(d.temperature_2m_max?.[i] || 0);

      days.push({
        date: date,
        dayName: i === 0 ? 'วันนี้' : (i === 1 ? 'พรุ่งนี้' : dayNames[date.getDay()]),
        dateStr: `${date.getDate()} ${monthNames[date.getMonth()]}`,
        icon: weather.icon,
        condition: weather.label,
        conditionEn: weather.labelEn,
        tempMax: tMax,
        tempMin: tMin,
        precipSum: Math.round((d.precipitation_sum?.[i] || 0) * 10) / 10,
        precipProb: d.precipitation_probability_max?.[i] || 0,
        windMax: Math.round(d.wind_speed_10m_max?.[i] || 0),
        windDir: getWindDirection(d.wind_direction_10m_dominant?.[i] || 0),
        confidence: confidence,
        // Bar positioning (percentage)
        barLeft: ((tMin - globalMin) / tempRange * 100),
        barWidth: (((tMax - tMin) / tempRange) * 100),
        dayIndex: i,
      });
    }

    return days;
  }

  // ===== Process Seasonal/Anomaly Data =====
  function processSeasonalAnomalies(data) {
    if (!data) return [];

    // If it's simulated data with weeks
    if (data.weeks) {
      return data.weeks.map(w => ({
        weekNumber: w.weekNumber,
        startDate: w.startDate,
        endDate: w.endDate,
        tempAnomaly: w.temperatureAnomaly,
        rainAnomaly: w.precipitationAnomaly,
        baselineTemp: w.baselineTemp,
        confidence: w.confidence,
        tempInterpretation: interpretTempAnomaly(w.temperatureAnomaly),
        rainInterpretation: interpretRainAnomaly(w.precipitationAnomaly),
      }));
    }

    // If it's from seasonal API (daily data)
    if (data.daily) {
      const d = data.daily;
      const weeks = [];
      const DAYS_PER_WEEK = 7;

      for (let w = 0; w < Math.min(Math.floor(d.time.length / DAYS_PER_WEEK), 4); w++) {
        const start = w * DAYS_PER_WEEK;
        const end = start + DAYS_PER_WEEK;

        let sumMax = 0, sumMin = 0, sumRain = 0;
        for (let i = start; i < end && i < d.time.length; i++) {
          sumMax += d.temperature_2m_max?.[i] || 0;
          sumMin += d.temperature_2m_min?.[i] || 0;
          sumRain += d.precipitation_sum?.[i] || 0;
        }
        const count = Math.min(end, d.time.length) - start;
        const avgTemp = (sumMax + sumMin) / (2 * count);
        // Rough baseline: assume season average
        const baseline = 28; // Tropical default
        const tempAnomaly = Math.round((avgTemp - baseline) * 10) / 10;
        const baseRain = 5; // mm/day rough baseline
        const rainAnomaly = Math.round(((sumRain / count) - baseRain) / baseRain * 100);

        weeks.push({
          weekNumber: w + 3,
          startDate: d.time[start],
          endDate: d.time[Math.min(end - 1, d.time.length - 1)],
          tempAnomaly,
          rainAnomaly,
          baselineTemp: baseline,
          confidence: Math.max(15, 60 - (w * 8)),
          tempInterpretation: interpretTempAnomaly(tempAnomaly),
          rainInterpretation: interpretRainAnomaly(rainAnomaly),
        });
      }
      return weeks;
    }

    return [];
  }

  // ===== Anomaly Interpretation (Plain Language) =====
  function interpretTempAnomaly(anomaly) {
    if (anomaly > 3) return { text: 'ร้อนกว่าปกติมาก', severity: 'severe', emoji: '🔥' };
    if (anomaly > 1.5) return { text: 'ร้อนกว่าค่าเฉลี่ยหลายปี', severity: 'warning', emoji: '🌡️' };
    if (anomaly > 0.5) return { text: 'อุ่นกว่าปกติเล็กน้อย', severity: 'mild', emoji: '☀️' };
    if (anomaly > -0.5) return { text: 'ใกล้เคียงค่าปกติ', severity: 'normal', emoji: '🌤️' };
    if (anomaly > -1.5) return { text: 'เย็นกว่าปกติเล็กน้อย', severity: 'mild', emoji: '🌥️' };
    if (anomaly > -3) return { text: 'หนาวกว่าค่าเฉลี่ยหลายปี', severity: 'warning', emoji: '❄️' };
    return { text: 'หนาวกว่าปกติมาก', severity: 'severe', emoji: '🥶' };
  }

  function interpretRainAnomaly(anomaly) {
    if (anomaly > 40) return { text: 'ฝนตกชุกกว่าปกติมาก — ควรระวังน้ำท่วม', severity: 'severe', emoji: '🌊' };
    if (anomaly > 20) return { text: 'มีแนวโน้มฝนตกชุกกว่าค่าเฉลี่ยในรอบหลายปี', severity: 'warning', emoji: '🌧️' };
    if (anomaly > 5) return { text: 'ฝนมากกว่าปกติเล็กน้อย', severity: 'mild', emoji: '🌦️' };
    if (anomaly > -5) return { text: 'ปริมาณฝนใกล้เคียงค่าปกติ', severity: 'normal', emoji: '☁️' };
    if (anomaly > -20) return { text: 'ฝนน้อยกว่าปกติเล็กน้อย', severity: 'mild', emoji: '🌤️' };
    if (anomaly > -40) return { text: 'แห้งแล้งกว่าค่าเฉลี่ยหลายปี', severity: 'warning', emoji: '☀️' };
    return { text: 'แห้งแล้งมาก — ควรระวังภัยแล้ง', severity: 'severe', emoji: '🏜️' };
  }

  // ===== Prepare Chart Data =====
  function prepareTemperatureChartData(dailyData) {
    return {
      labels: dailyData.map(d => d.dateStr),
      datasets: [
        {
          label: 'อุณหภูมิสูงสุด',
          data: dailyData.map(d => d.tempMax),
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          fill: '+1',
          tension: 0.4,
          pointRadius: 3,
          pointHoverRadius: 6,
        },
        {
          label: 'อุณหภูมิต่ำสุด',
          data: dailyData.map(d => d.tempMin),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          fill: false,
          tension: 0.4,
          pointRadius: 3,
          pointHoverRadius: 6,
        }
      ]
    };
  }

  function preparePrecipChartData(dailyData) {
    return {
      labels: dailyData.map(d => d.dateStr),
      datasets: [
        {
          label: 'ปริมาณฝนสะสม (มม.)',
          data: dailyData.map(d => d.precipSum),
          backgroundColor: dailyData.map((d, i) => {
            const alpha = 0.3 + (0.7 * (1 - i / dailyData.length));
            return `rgba(59, 130, 246, ${alpha})`;
          }),
          borderColor: '#3b82f6',
          borderWidth: 1,
          borderRadius: 4,
        },
        {
          label: 'โอกาสฝน (%)',
          data: dailyData.map(d => d.precipProb),
          type: 'line',
          borderColor: '#8b5cf6',
          backgroundColor: 'transparent',
          tension: 0.4,
          pointRadius: 2,
          yAxisID: 'y1',
        }
      ]
    };
  }

  return {
    getWeatherInfo,
    getConfidenceLevel,
    getConfidenceBadgeClass,
    getWindDirection,
    processCurrent,
    processHourly,
    processDaily,
    processSeasonalAnomalies,
    interpretTempAnomaly,
    interpretRainAnomaly,
    prepareTemperatureChartData,
    preparePrecipChartData,
  };
})();

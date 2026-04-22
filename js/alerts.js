/**
 * CFS Weather — Alert System
 * Threshold-based weather alerts and warning generation
 */

const Alerts = (() => {

  // ===== Threshold Configuration =====
  const THRESHOLDS = {
    heatWave: {
      tempMax: 40,        // °C
      consecutiveDays: 3,
      icon: '🔥',
      titleTh: 'ระวังคลื่นความร้อน',
      titleEn: 'Heat Wave Warning',
      severity: 'danger',
    },
    heavyRain: {
      precipSum: 50,      // mm/day
      icon: '🌊',
      titleTh: 'ระวังฝนตกหนัก',
      titleEn: 'Heavy Rain Alert',
      severity: 'danger',
    },
    strongWind: {
      windSpeed: 60,      // km/h
      icon: '💨',
      titleTh: 'ระวังลมแรง',
      titleEn: 'Strong Wind Alert',
      severity: 'warning',
    },
    coldSpell: {
      tempMin: 10,        // °C
      consecutiveDays: 2,
      icon: '🥶',
      titleTh: 'ระวังอากาศหนาวจัด',
      titleEn: 'Cold Spell Warning',
      severity: 'warning',
    },
    drought: {
      rainAnomaly: -40,   // %
      icon: '🏜️',
      titleTh: 'แนวโน้มภัยแล้ง',
      titleEn: 'Drought Risk',
      severity: 'warning',
    },
    flood: {
      rainAnomaly: 50,    // %
      icon: '🌊',
      titleTh: 'ความเสี่ยงน้ำท่วม',
      titleEn: 'Flood Risk',
      severity: 'danger',
    },
  };

  // ===== Analyze Daily Data for Alerts =====
  function analyzeDailyAlerts(dailyData) {
    const alerts = [];

    if (!dailyData || dailyData.length === 0) return alerts;

    // --- Heat Wave Detection ---
    let heatStreak = 0;
    let heatStartDay = null;
    for (let i = 0; i < dailyData.length; i++) {
      if (dailyData[i].tempMax >= THRESHOLDS.heatWave.tempMax) {
        if (heatStreak === 0) heatStartDay = i;
        heatStreak++;
        if (heatStreak >= THRESHOLDS.heatWave.consecutiveDays) {
          const startDate = dailyData[heatStartDay].dateStr;
          const endDate = dailyData[i].dateStr;
          alerts.push({
            type: 'heatWave',
            icon: THRESHOLDS.heatWave.icon,
            title: THRESHOLDS.heatWave.titleTh,
            severity: THRESHOLDS.heatWave.severity,
            description: `คาดว่าอุณหภูมิจะสูงกว่า ${THRESHOLDS.heatWave.tempMax}°C ติดต่อกัน ${heatStreak} วัน (${startDate} – ${endDate}) ควรหลีกเลี่ยงกิจกรรมกลางแจ้งและดื่มน้ำให้เพียงพอ`,
            confidence: dailyData[heatStartDay].confidence,
            dayRange: `วันที่ ${heatStartDay + 1}-${i + 1}`,
          });
          break; // One alert is enough
        }
      } else {
        heatStreak = 0;
      }
    }

    // --- Heavy Rain Detection ---
    for (let i = 0; i < Math.min(dailyData.length, 7); i++) {
      if (dailyData[i].precipSum >= THRESHOLDS.heavyRain.precipSum) {
        alerts.push({
          type: 'heavyRain',
          icon: THRESHOLDS.heavyRain.icon,
          title: THRESHOLDS.heavyRain.titleTh,
          severity: THRESHOLDS.heavyRain.severity,
          description: `คาดว่า ${dailyData[i].dayName} (${dailyData[i].dateStr}) จะมีฝนตกหนักสะสม ${dailyData[i].precipSum} มม. ควรระวังน้ำท่วมฉับพลัน`,
          confidence: dailyData[i].confidence,
          dayRange: `วันที่ ${i + 1}`,
        });
      }
    }

    // --- Strong Wind Detection ---
    for (let i = 0; i < Math.min(dailyData.length, 7); i++) {
      if (dailyData[i].windMax >= THRESHOLDS.strongWind.windSpeed) {
        alerts.push({
          type: 'strongWind',
          icon: THRESHOLDS.strongWind.icon,
          title: THRESHOLDS.strongWind.titleTh,
          severity: THRESHOLDS.strongWind.severity,
          description: `คาดว่า ${dailyData[i].dayName} จะมีลมกระโชกแรง ${dailyData[i].windMax} กม./ชม. ควรระวังป้ายโฆษณาและสิ่งปลูกสร้างไม่แข็งแรง`,
          confidence: dailyData[i].confidence,
          dayRange: `วันที่ ${i + 1}`,
        });
        break;
      }
    }

    // --- Cold Spell Detection ---
    let coldStreak = 0;
    let coldStartDay = null;
    for (let i = 0; i < dailyData.length; i++) {
      if (dailyData[i].tempMin <= THRESHOLDS.coldSpell.tempMin) {
        if (coldStreak === 0) coldStartDay = i;
        coldStreak++;
        if (coldStreak >= THRESHOLDS.coldSpell.consecutiveDays) {
          alerts.push({
            type: 'coldSpell',
            icon: THRESHOLDS.coldSpell.icon,
            title: THRESHOLDS.coldSpell.titleTh,
            severity: THRESHOLDS.coldSpell.severity,
            description: `อุณหภูมิต่ำกว่า ${THRESHOLDS.coldSpell.tempMin}°C ติดต่อกัน ${coldStreak} วัน ตั้งแต่ ${dailyData[coldStartDay].dateStr} ควรเตรียมเครื่องกันหนาว`,
            confidence: dailyData[coldStartDay].confidence,
            dayRange: `วันที่ ${coldStartDay + 1}-${i + 1}`,
          });
          break;
        }
      } else {
        coldStreak = 0;
      }
    }

    return alerts;
  }

  // ===== Analyze Seasonal Anomaly Alerts =====
  function analyzeSeasonalAlerts(anomalyData) {
    const alerts = [];
    if (!anomalyData || anomalyData.length === 0) return alerts;

    for (const week of anomalyData) {
      // Drought risk
      if (week.rainAnomaly <= THRESHOLDS.drought.rainAnomaly) {
        alerts.push({
          type: 'drought',
          icon: THRESHOLDS.drought.icon,
          title: THRESHOLDS.drought.titleTh,
          severity: THRESHOLDS.drought.severity,
          description: `สัปดาห์ที่ ${week.weekNumber} (${week.startDate} – ${week.endDate}) มีแนวโน้มแห้งแล้งกว่าปกติ ${Math.abs(week.rainAnomaly)}% ควรวางแผนการใช้น้ำ`,
          confidence: { level: 'trend', percent: week.confidence },
          dayRange: `สัปดาห์ ${week.weekNumber}`,
        });
      }

      // Flood risk
      if (week.rainAnomaly >= THRESHOLDS.flood.rainAnomaly) {
        alerts.push({
          type: 'flood',
          icon: THRESHOLDS.flood.icon,
          title: THRESHOLDS.flood.titleTh,
          severity: THRESHOLDS.flood.severity,
          description: `สัปดาห์ที่ ${week.weekNumber} (${week.startDate} – ${week.endDate}) มีแนวโน้มฝนมากกว่าปกติ ${week.rainAnomaly}% ควรเฝ้าระวังน้ำท่วม`,
          confidence: { level: 'trend', percent: week.confidence },
          dayRange: `สัปดาห์ ${week.weekNumber}`,
        });
      }
    }

    return alerts;
  }

  // ===== Get All Alerts =====
  function getAllAlerts(dailyData, anomalyData) {
    const daily = analyzeDailyAlerts(dailyData);
    const seasonal = analyzeSeasonalAlerts(anomalyData);
    // Sort by severity (danger first)
    const all = [...daily, ...seasonal];
    all.sort((a, b) => {
      const order = { danger: 0, warning: 1, info: 2 };
      return (order[a.severity] || 2) - (order[b.severity] || 2);
    });
    return all;
  }

  return {
    analyzeDailyAlerts,
    analyzeSeasonalAlerts,
    getAllAlerts,
    THRESHOLDS,
  };
})();

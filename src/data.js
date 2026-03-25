const POLLEN_DATA = (() => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const START = Date.UTC(2024, 1, 1);
  const END = Date.UTC(2024, 4, 31);
  const TOTAL_DAYS = Math.round((END - START) / DAY_MS);

  const regions = [
    {
      id: "hokkaido",
      name: "北海道",
      anchor: { lat: 43.45, lng: 142.8 },
      source: { lat: 43.62, lng: 141.9 },
      city: { lat: 43.06, lng: 141.35 },
      wind: { lat: -0.02, lng: 0.18 },
      color: "#c7ff5c",
      weight: 5,
      phase: 1.2,
    },
    {
      id: "tohoku",
      name: "東北",
      anchor: { lat: 39.7, lng: 140.9 },
      source: { lat: 39.95, lng: 140.2 },
      city: { lat: 38.27, lng: 140.87 },
      wind: { lat: -0.03, lng: 0.2 },
      color: "#d8ff4d",
      weight: 9,
      phase: 2.1,
    },
    {
      id: "kanto",
      name: "関東",
      anchor: { lat: 36.4, lng: 139.6 },
      source: { lat: 36.75, lng: 139.2 },
      city: { lat: 35.68, lng: 139.76 },
      wind: { lat: -0.02, lng: 0.24 },
      color: "#f3ff76",
      weight: 40,
      phase: 2.8,
    },
    {
      id: "chubu",
      name: "中部",
      anchor: { lat: 36.15, lng: 137.8 },
      source: { lat: 36.4, lng: 137.1 },
      city: { lat: 35.17, lng: 136.91 },
      wind: { lat: -0.02, lng: 0.22 },
      color: "#ffe667",
      weight: 17,
      phase: 3.6,
    },
    {
      id: "kansai",
      name: "関西",
      anchor: { lat: 34.95, lng: 135.6 },
      source: { lat: 35.2, lng: 135.1 },
      city: { lat: 34.69, lng: 135.5 },
      wind: { lat: -0.01, lng: 0.18 },
      color: "#ffcf47",
      weight: 25,
      phase: 4.4,
    },
    {
      id: "chugoku_shikoku",
      name: "中国・四国",
      anchor: { lat: 34.15, lng: 133.55 },
      source: { lat: 34.45, lng: 132.55 },
      city: { lat: 34.39, lng: 132.46 },
      wind: { lat: 0.0, lng: 0.18 },
      color: "#ffb947",
      weight: 12,
      phase: 5.0,
    },
    {
      id: "kyushu",
      name: "九州",
      anchor: { lat: 32.35, lng: 130.8 },
      source: { lat: 32.75, lng: 130.35 },
      city: { lat: 33.59, lng: 130.4 },
      wind: { lat: 0.01, lng: 0.14 },
      color: "#ff9158",
      weight: 16,
      phase: 5.7,
    },
  ];

  const checkpoints = {
    hokkaido: [
      [0, 0], [20, 1], [35, 4], [52, 18], [68, 80], [84, 200],
      [95, 420], [104, 780], [112, 940], [120, 160],
    ],
    tohoku: [
      [0, 2], [18, 8], [32, 24], [46, 96], [58, 240], [72, 460],
      [84, 710], [96, 560], [108, 160], [120, 18],
    ],
    kanto: [
      [0, 6], [14, 18], [28, 66], [40, 260], [48, 620], [56, 930],
      [66, 760], [78, 360], [92, 84], [108, 18], [120, 2],
    ],
    chubu: [
      [0, 8], [14, 28], [28, 84], [38, 250], [48, 710], [56, 980],
      [66, 700], [78, 280], [92, 56], [110, 10], [120, 1],
    ],
    kansai: [
      [0, 14], [12, 40], [24, 112], [34, 320], [44, 860], [52, 1120],
      [62, 650], [76, 210], [90, 34], [108, 6], [120, 0],
    ],
    chugoku_shikoku: [
      [0, 12], [14, 34], [26, 88], [36, 260], [46, 710], [54, 930],
      [64, 540], [78, 170], [92, 30], [108, 5], [120, 0],
    ],
    kyushu: [
      [0, 30], [10, 86], [20, 180], [30, 460], [38, 980], [46, 760],
      [58, 300], [72, 84], [88, 14], [106, 2], [120, 0],
    ],
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function buildDailySeries(entries) {
    const series = new Array(TOTAL_DAYS + 1).fill(0);
    for (let i = 0; i < entries.length - 1; i += 1) {
      const [startDay, startValue] = entries[i];
      const [endDay, endValue] = entries[i + 1];
      const range = Math.max(1, endDay - startDay);
      for (let day = startDay; day <= endDay; day += 1) {
        const t = clamp((day - startDay) / range, 0, 1);
        series[day] = lerp(startValue, endValue, t);
      }
    }
    series[TOTAL_DAYS] = entries[entries.length - 1][1];
    return series;
  }

  const dailySeries = Object.fromEntries(
    Object.entries(checkpoints).map(([key, entries]) => [key, buildDailySeries(entries)])
  );

  function getDate(dayIndex) {
    return new Date(START + dayIndex * DAY_MS);
  }

  function formatDate(dayFloat) {
    const dayIndex = clamp(Math.floor(dayFloat), 0, TOTAL_DAYS);
    const date = getDate(dayIndex);
    return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
  }

  function getDailyBase(dayFloat) {
    const day = clamp(dayFloat, 0, TOTAL_DAYS);
    const lower = Math.floor(day);
    const upper = Math.min(TOTAL_DAYS, Math.ceil(day));
    const t = day - lower;
    return regions.map((region) => {
      const series = dailySeries[region.id];
      return {
        ...region,
        baseline: lerp(series[lower], series[upper], t),
      };
    });
  }

  function getPhase(nationalDensity, peakValue) {
    if (peakValue < 80) {
      return "SOURCE IGNITION";
    }
    if (peakValue < 280) {
      return "WESTERN BUILD";
    }
    if (peakValue < 520) {
      return "URBAN INFLOW";
    }
    if (peakValue < 850) {
      return "SATURATED AIR";
    }
    if (nationalDensity > 620) {
      return "RED POLLEN";
    }
    return "HYPER BLOOM";
  }

  function getAlertLevel(peakValue) {
    if (peakValue < 120) {
      return "LOW";
    }
    if (peakValue < 420) {
      return "MEDIUM";
    }
    if (peakValue < 800) {
      return "HIGH";
    }
    return "EXTREME";
  }

  function getStory(peakRegionName, phase, nationalDensity) {
    if (phase === "SOURCE IGNITION") {
      return `花粉の火種はまだ山沿い中心です。${peakRegionName}からゆっくり都市圏へ流れ始めています。`;
    }
    if (phase === "WESTERN BUILD") {
      return `${peakRegionName}の発生源から帯状の花粉が伸び、主要都市にかかり始めています。`;
    }
    if (phase === "URBAN INFLOW") {
      return `${peakRegionName}で濃度が増し、流れ込む粒子が都市の上空を厚く覆います。`;
    }
    if (phase === "SATURATED AIR") {
      return `ピークが都市圏を直撃しています。視覚密度を上げるため、粒子とグローを最大近くまで増幅しています。`;
    }
    if (phase === "RED POLLEN") {
      return `全国加重平均は ${Math.round(nationalDensity)} 個/m³。ピーク地域を中心に、空気が黄色い霧のように飽和しています。`;
    }
    return `${peakRegionName}のピークが極大化しています。画面タップで日付を固定し、濃度の山を止めて確認できます。`;
  }

  const weightedPopulation = regions.reduce((sum, region) => sum + region.weight, 0);

  const dailySummary = Array.from({ length: TOTAL_DAYS + 1 }, (_, dayIndex) => {
    const regionValues = getDailyBase(dayIndex);
    let nationalDensity = 0;
    let windAverage = 0;
    let peakRegion = regionValues[0];
    for (const region of regionValues) {
      nationalDensity += region.baseline * region.weight;
      windAverage += (14 + region.baseline * 0.018) * region.weight;
      if (region.baseline > peakRegion.baseline) {
        peakRegion = region;
      }
    }
    nationalDensity /= weightedPopulation;
    windAverage /= weightedPopulation;
    return {
      dayIndex,
      nationalDensity,
      windAverage,
      peakRegionId: peakRegion.id,
      peakValue: peakRegion.baseline,
    };
  });

  const peakDay = dailySummary.reduce((best, current) => {
    return current.nationalDensity > best.nationalDensity ? current : best;
  }, dailySummary[0]).dayIndex;

  function getFrame(dayFloat) {
    const day = clamp(dayFloat, 0, TOTAL_DAYS);
    const cycle = day % 1;
    const morningPulse = Math.exp(-Math.pow((cycle - 0.35) / 0.18, 2));
    const afternoonPulse = Math.exp(-Math.pow((cycle - 0.72) / 0.22, 2));
    const diurnalFactor = 0.48 + morningPulse * 0.42 + afternoonPulse * 0.24;
    const baseRegions = getDailyBase(day);

    const regionsFrame = baseRegions.map((region) => {
      const gustFactor = 0.92 + 0.12 * Math.sin(day * 0.28 + region.phase);
      const intensity = region.baseline * diurnalFactor * gustFactor;
      const windSpeed = 12 + region.baseline * 0.022 + Math.sin(day * 0.18 + region.phase) * 2.2;
      return {
        ...region,
        intensity,
        windSpeed,
        glow: clamp(intensity / 950, 0.12, 1.2),
      };
    });

    let peakRegion = regionsFrame[0];
    let nationalDensity = 0;
    let windAverage = 0;
    for (const region of regionsFrame) {
      nationalDensity += region.intensity * region.weight;
      windAverage += region.windSpeed * region.weight;
      if (region.intensity > peakRegion.intensity) {
        peakRegion = region;
      }
    }

    nationalDensity /= weightedPopulation;
    windAverage /= weightedPopulation;

    const phase = getPhase(nationalDensity, peakRegion.intensity);
    const alertLevel = getAlertLevel(peakRegion.intensity);

    return {
      day,
      cycle,
      dateLabel: formatDate(day),
      regions: regionsFrame,
      peakRegion,
      nationalDensity,
      windAverage,
      phase,
      alertLevel,
      story: getStory(peakRegion.name, phase, nationalDensity),
      alertBlink: peakRegion.intensity >= 820,
    };
  }

  return {
    totalDays: TOTAL_DAYS,
    regions,
    peakDay,
    bounds: {
      southWest: { lat: 30.1, lng: 128.0 },
      northEast: { lat: 46.3, lng: 146.8 },
    },
    initialView: { lat: 37.15, lng: 138.7, zoom: 4.8 },
    startLabel: "2/1",
    endLabel: "5/31",
    attribution:
      "環境省 花粉観測システム「はなこさん」公開情報・過去飛散結果の季節傾向を参照した地域別リファレンス値",
    getFrame,
    formatDate,
  };
})();

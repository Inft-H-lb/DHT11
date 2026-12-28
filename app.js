const STORAGE_KEY = "aerosense_user_limits_v1";

  // Aktuell "öffentliche" Schwellwerte (später per MQTT-Topic synchronisierbar)
  let publicLimits = { tMin: 18.0, tMax: 26.0, hMin: 40, hMax: 65 };

  const state = {
    temp: { current: 22.4, min: 18.0, max: 26.0, scaleMin: -10, scaleMax: 50, gap: 1.0 },
    hum: { current: 54, min: 40, max: 65, scaleMin: 0, scaleMax: 100, gap: 3 },
    driftTimer: null,
  };

  const $ = (id) => document.getElementById(id);

  function loadUserLimits() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return;
      state.temp.min = saved.tMin ?? state.temp.min;
      state.temp.max = saved.tMax ?? state.temp.max;
      state.hum.min = saved.hMin ?? state.hum.min;
      state.hum.max = saved.hMax ?? state.hum.max;
    } catch {
      // Fallback auf Standardwerte
    }
  }

  function saveUserLimits() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      tMin: state.temp.min,
      tMax: state.temp.max,
      hMin: state.hum.min,
      hMax: state.hum.max,
    }));
  }

  function pct(val, min, max) {
    return Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
  }

  function updateWidget(prefix, cfg, isTemp) {
    const fmt = (n) => (isTemp ? n.toFixed(1) : Math.round(n));
    const unit = isTemp ? " °C" : " %";

    $(`${prefix}Display`).textContent = fmt(cfg.current);
    $(`${prefix}MinVal`).textContent = `${fmt(cfg.min)}${unit}`;
    $(`${prefix}MaxVal`).textContent = `${fmt(cfg.max)}${unit}`;
    $(`${prefix}MinInput`).value = cfg.min;
    $(`${prefix}MaxInput`).value = cfg.max;

    const left = pct(cfg.min, cfg.scaleMin, cfg.scaleMax);
    const right = pct(cfg.max, cfg.scaleMin, cfg.scaleMax);
    $(`${prefix}ActiveTrack`).style.left = `${left}%`;
    $(`${prefix}ActiveTrack`).style.width = `${Math.max(0, right - left)}%`;
    $(`${prefix}LiveMarker`).style.left = `${pct(cfg.current, cfg.scaleMin, cfg.scaleMax)}%`;

    const card = $(`${prefix}Card`);
    const badge = $(`${prefix}StatusBadge`);
    const hint = $(`${prefix}AlarmHint`);
    const text = $(`${prefix}AlarmText`);

    card.classList.remove("alarm-high", "alarm-low");
    badge.classList.remove("ok", "high", "low");

    if (cfg.current > cfg.max) {
      card.classList.add("alarm-high");
      badge.classList.add("high");
      badge.textContent = isTemp ? "Zu warm!" : "Zu feucht!";
      text.textContent = `Über Obergrenze (${fmt(cfg.max)}${unit})`;
      hint.classList.remove("hidden");
    } else if (cfg.current < cfg.min) {
      card.classList.add("alarm-low");
      badge.classList.add("low");
      badge.textContent = isTemp ? "Zu kalt!" : "Zu trocken!";
      text.textContent = `Unter Untergrenze (${fmt(cfg.min)}${unit})`;
      hint.classList.remove("hidden");
    } else {
      badge.classList.add("ok");
      badge.textContent = "Optimal";
      hint.classList.add("hidden");
    }
  }

  function renderAll() {
    $("publicSummary").textContent =
      `Public: ${publicLimits.tMin.toFixed(1)}–${publicLimits.tMax.toFixed(1)} °C · ${publicLimits.hMin}–${publicLimits.hMax} %`;
    updateWidget("temp", state.temp, true);
    updateWidget("hum", state.hum, false);
  }

  function showToast(title, subtitle) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `<strong>${title}</strong><div style="font-size:0.78rem;opacity:0.85">${subtitle}</div>`;
    $("toastContainer").appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 250);
    }, 3000);
  }

  function bindDualSlider(minId, maxId, cfg, isTemp) {
    const minEl = $(minId);
    const maxEl = $(maxId);

    minEl.addEventListener("pointerdown", () => { minEl.style.zIndex = 5; maxEl.style.zIndex = 4; });
    maxEl.addEventListener("pointerdown", () => { maxEl.style.zIndex = 5; minEl.style.zIndex = 4; });

    minEl.addEventListener("input", () => {
      const val = parseFloat(minEl.value);
      cfg.min = Math.min(val, cfg.max - cfg.gap);
      if (isTemp) cfg.min = Number(cfg.min.toFixed(1));
      saveUserLimits();
      renderAll();
    });

    maxEl.addEventListener("input", () => {
      const val = parseFloat(maxEl.value);
      cfg.max = Math.max(val, cfg.min + cfg.gap);
      if (isTemp) cfg.max = Number(cfg.max.toFixed(1));
      saveUserLimits();
      renderAll();
    });
  }

  function bindStepButtons() {
    document.querySelectorAll(".step-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delta = parseFloat(btn.dataset.delta);
        const map = {
          tempMin: [state.temp, "min", true],
          tempMax: [state.temp, "max", true],
          humMin: [state.hum, "min", false],
          humMax: [state.hum, "max", false],
        };
        const [cfg, prop, isTemp] = map[btn.dataset.target];
        const next = cfg[prop] + delta;
        cfg[prop] = Math.max(cfg.scaleMin, Math.min(cfg.scaleMax, isTemp ? Number(next.toFixed(1)) : Math.round(next)));
        if (prop === "min" && cfg.min > cfg.max - cfg.gap) cfg.min = cfg.max - cfg.gap;
        if (prop === "max" && cfg.max < cfg.min + cfg.gap) cfg.max = cfg.min + cfg.gap;
        saveUserLimits();
        renderAll();
      });
    });
  }

  // Später für MQTT nutzbar:
  window.AeroSenseApp = {
    onSensorData({ temperature, humidity }) {
      if (typeof temperature === "number") {
        state.temp.current = Number(temperature.toFixed(1));
        $("simTempSlider").value = state.temp.current;
        $("simTempLabel").textContent = `${state.temp.current.toFixed(1)} °C`;
      }
      if (typeof humidity === "number") {
        state.hum.current = Math.round(humidity);
        $("simHumSlider").value = state.hum.current;
        $("simHumLabel").textContent = `${state.hum.current} %`;
      }
      renderAll();
    },
    setPublicLimitsFromMQTT(next) {
      publicLimits = { ...publicLimits, ...next };
      renderAll();
    },
  };

  function init() {
    loadUserLimits();
    bindDualSlider("tempMinInput", "tempMaxInput", state.temp, true);
    bindDualSlider("humMinInput", "humMaxInput", state.hum, false);
    bindStepButtons();

    $("pullPublicBtn").addEventListener("click", () => {
      state.temp.min = publicLimits.tMin;
      state.temp.max = publicLimits.tMax;
      state.hum.min = publicLimits.hMin;
      state.hum.max = publicLimits.hMax;
      saveUserLimits();
      renderAll();
      showToast("Public-Werte übernommen", "Deine Grenzen entsprechen jetzt dem Public-Stand.");
    });

    $("resetThresholdsBtn").addEventListener("click", () => {
      state.temp.min = 18.0; state.temp.max = 26.0;
      state.hum.min = 40; state.hum.max = 65;
      saveUserLimits();
      renderAll();
      showToast("Standardwerte geladen", "Temp: 18.0–26.0 °C · Feuchte: 40–65 %");
    });

    $("saveThresholdsBtn").addEventListener("click", () => {
      publicLimits = {
        tMin: state.temp.min, tMax: state.temp.max,
        hMin: state.hum.min, hMax: state.hum.max,
      };
      // TODO MQTT: mqttClient.publish("aerosense/limits/public", JSON.stringify(publicLimits), { retain: true })
      client.publish("mirko_kontroller/schwellwerte/temp/min", String(publicLimits.tMin), {qos: 2, retain: true});
      client.publish("mirko_kontroller/schwellwerte/temp/max", String(publicLimits.tMax), {qos: 2, retain: true});
      client.publish("mirko_kontroller/schwellwerte/humi/min", String(publicLimits.hMin), {qos: 2, retain: true});
      client.publish("mirko_kontroller/schwellwerte/humi/max", String(publicLimits.hMax), {qos: 2, retain: true});
      renderAll();
      showToast("Grenzwerte veröffentlicht", `Temp: ${publicLimits.tMin.toFixed(1)}–${publicLimits.tMax.toFixed(1)} °C · Feuchte: ${publicLimits.hMin}–${publicLimits.hMax} %`);
    });

    $("simTempSlider").addEventListener("input", (e) => window.AeroSenseApp.onSensorData({ temperature: parseFloat(e.target.value) }));
    $("simHumSlider").addEventListener("input", (e) => window.AeroSenseApp.onSensorData({ humidity: parseInt(e.target.value, 10) }));


    renderAll();
  }

  window.addEventListener("DOMContentLoaded", init);

  //=======================================================================================//
  //MQTT//

  client.on('message', function(topic, message){
    var rohText = message.toString();
    if (rohText === "") return;

    if (topic === "mirko_kontroller/aktuelle_temperatur") {
      var zahl = Number(rohText.trim());
      if (rohText.trim() === "" || !Number.isFinite(zahl)) return;
      state.temp.current = zahl;
      renderAll();
      return;
    }

    if (topic === "mirko_kontroller/aktuelle_feuchtigkeit") {
      var zahl = Number(rohText.trim());
      if (rohText.trim() === "" || !Number.isFinite(zahl)) return;
      state.hum.current = zahl;
      renderAll();
      return;
    }

    if (topic === "mirko_kontroller/schwellwerte/temp/min"){
      var zahl = Number(rohText.trim());
      if (rohText.trim() === "" || !Number.isFinite(zahl)) return;
      publicLimits.tMin = zahl;
      renderAll()
      return;
    }

    if (topic === "mirko_kontroller/schwellwerte/temp/max"){
      var zahl = Number(rohText.trim());
      if (rohText.trim() === "" || !Number.isFinite(zahl)) return;
      publicLimits.tMax = zahl;
      renderAll()
      return;
    }

    if (topic === "mirko_kontroller/schwellwerte/humi/min"){
      var zahl = Number(rohText.trim());
      if (rohText.trim() === "" || !Number.isFinite(zahl)) return;
      publicLimits.hMin = zahl;
      renderAll()
      return;
    }

    if (topic === "mirko_kontroller/schwellwerte/humi/max"){
      var zahl = Number(rohText.trim());
      if (rohText.trim() === "" || !Number.isFinite(zahl)) return;
      publicLimits.hMax = zahl;
      renderAll()
      return;
    }
  });

"use strict";

const latitude = 46.24;
const longitude = -63.13;
const locationName = "Charlottetown, PE";
const locationTimeZone = "America/Halifax";
const iconDirectory = new URL("./weather-code-icons/", document.currentScript.src);
const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
const weatherFields = [
  "temperature_2m",
  "relative_humidity_2m",
  "apparent_temperature",
  "is_day",
  "weather_code",
  "cloud_cover",
  "surface_pressure",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "visibility",
  "uv_index"
];

weatherUrl.search = new URLSearchParams({
  latitude: String(latitude),
  longitude: String(longitude),
  current: weatherFields.join(","),
  hourly: "temperature_2m,precipitation_probability",
  daily: "sunrise,sunset,moon_phase",
  timezone: locationTimeZone,
  temperature_unit: "celsius",
  wind_speed_unit: "kmh"
});

const descriptions = {
  0: ["Clear", "clear"],
  1: ["Mostly clear", "mostly_clear"],
  2: ["Partly cloudy", "partly_cloudy"],
  3: ["Overcast", "cloudy"],
  45: ["Fog", "fog"],
  48: ["Rime fog", "fog_light"],
  51: ["Light drizzle", "drizzle"],
  53: ["Drizzle", "drizzle"],
  55: ["Dense drizzle", "drizzle"],
  56: ["Freezing drizzle", "freezing_drizzle"],
  57: ["Dense freezing drizzle", "freezing_drizzle"],
  61: ["Light rain", "rain_light"],
  63: ["Rain", "rain"],
  65: ["Heavy rain", "rain_heavy"],
  66: ["Light freezing rain", "freezing_rain_light"],
  67: ["Heavy freezing rain", "freezing_rain_heavy"],
  71: ["Light snow", "snow_light"],
  73: ["Snow", "snow"],
  75: ["Heavy snow", "snow_heavy"],
  77: ["Snow grains", "flurries"],
  80: ["Light rain showers", "rain_light"],
  81: ["Rain showers", "rain"],
  82: ["Heavy rain showers", "rain_heavy"],
  85: ["Snow showers", "snow_light"],
  86: ["Heavy snow showers", "snow_heavy"],
  95: ["Thunderstorm", "tstorm"],
  96: ["Thunderstorm with hail", "tstorm"],
  99: ["Thunderstorm with heavy hail", "tstorm"]
};

const widget = document.querySelector(".widget");
const status = document.querySelector(".status");
let forecastChart;

function valueOrDash(value, digits = 0) {
  return Number.isFinite(value) ? Number(value).toFixed(digits) : "—";
}

function setValue(selector, value, digits = 0) {
  const element = document.querySelector(selector);
  if (element) element.textContent = valueOrDash(value, digits);
}

function setUvColor(value) {
  const valueElement = document.querySelector(".uvi .value");
  const unitElement = document.querySelector(".uvi .unit");
  if (!valueElement || !unitElement) return;

  const color = value >= 8 ? "#b91c1c" : value >= 6 ? "#d97706" : value >= 3 ? "#ca8a04" : "#15803d";
  valueElement.style.color = color;
  unitElement.style.color = color;
  unitElement.textContent = "UV";
}

function updateDateTime() {
  if (!document.querySelector(".date")) return;

  const now = new Date();
  const options = { timeZone: locationTimeZone };
  document.querySelector(".date").textContent = new Intl.DateTimeFormat("en-CA", {
    ...options,
    month: "long",
    day: "numeric"
  }).format(now);
  document.querySelector(".year").textContent = new Intl.DateTimeFormat("en-CA", {
    ...options,
    year: "numeric"
  }).format(now);
  document.querySelector(".time").textContent = new Intl.DateTimeFormat("en-GB", {
    ...options,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(now);
  document.querySelector(".place").textContent = locationName;
}

function getCondition(code, isDay) {
  const [description, baseIcon] = descriptions[code] || ["Conditions unavailable", "cloudy"];
  const icon = baseIcon === "clear" || baseIcon === "mostly_clear" || baseIcon === "partly_cloudy"
    ? `${baseIcon}_${isDay ? "day" : "night"}`
    : baseIcon;
  return { description, icon };
}

function updateCurrent(current) {
  const condition = getCondition(current.weather_code, current.is_day === 1);
  const icon = document.querySelector(".icon img");
  icon.src = new URL(`${condition.icon}.svg`, iconDirectory).href;
  icon.alt = condition.description;
  document.querySelector(".description span").textContent = condition.description;
  const windFrom = current.wind_direction_10m;
  const windToward = Number.isFinite(windFrom) ? (windFrom + 180) % 360 : 0;
  document.querySelector(".wind-dir").style.transform = `translate(-50%, -50%) rotate(${windToward}deg)`;
  const compassPoints = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const windCompass = document.querySelector(".wind-compass");
  if (windCompass) {
    windCompass.setAttribute("aria-label", Number.isFinite(windFrom)
      ? `Wind blowing toward ${compassPoints[Math.round(windToward / 22.5) % 16]}`
      : "Wind direction unavailable");
  }

  setValue(".temp span", current.temperature_2m);
  setValue(".feels-like-temp span", current.apparent_temperature);
  setValue(".wind .value", current.wind_speed_10m);
  setValue(".wind-gust .value", current.wind_gusts_10m);
  setValue(".humidity .value", current.relative_humidity_2m);
  setValue(".pressure .value", current.surface_pressure / 10, 1);
  setValue(".uvi .value", current.uv_index);
  setValue(".cloudiness .value", current.cloud_cover);
  const visibility = document.querySelector(".visibility-value");
  if (visibility) visibility.textContent = Number.isFinite(current.visibility)
    ? `${(current.visibility / 1000).toFixed(1)} km`
    : "— km";
  setUvColor(current.uv_index || 0);
}

function updateSunTimes(daily) {
  const sunrise = document.querySelector(".sunrise");
  const sunset = document.querySelector(".sunset");
  const moonPhase = document.querySelector(".moon-phase");
  if (!sunrise && !sunset && !moonPhase) return;

  if (sunrise) sunrise.textContent = daily?.sunrise?.[0]?.slice(11, 16) || "—";
  if (sunset) sunset.textContent = daily?.sunset?.[0]?.slice(11, 16) || "—";
  if (moonPhase) moonPhase.textContent = getMoonPhaseName(daily?.moon_phase?.[0]);
}

function getMoonPhaseName(value) {
  if (!Number.isFinite(value)) return "Moon phase unavailable";

  const phase = ((value % 1) + 1) % 1;
  if (phase < 0.03 || phase >= 0.97) return "New moon";
  if (phase < 0.22) return "Waxing crescent";
  if (phase < 0.28) return "First quarter";
  if (phase < 0.47) return "Waxing gibbous";
  if (phase < 0.53) return "Full moon";
  if (phase < 0.72) return "Waning gibbous";
  if (phase < 0.78) return "Last quarter";
  return "Waning crescent";
}

function drawHourlyForecast(hourly) {
  const canvas = document.querySelector("#hourlyForecastChart");
  if (!canvas || typeof Chart === "undefined") return;

  const count = Math.min(hourly.time.length, 10);
  const labels = hourly.time.slice(0, count).map((time) => time.slice(11, 16));
  const temperatures = hourly.temperature_2m.slice(0, count);
  const precipitation = hourly.precipitation_probability.slice(0, count);

  if (forecastChart) forecastChart.destroy();
  forecastChart = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Temperature (°C)",
          data: temperatures,
          yAxisID: "temperature",
          backgroundColor: "rgba(217, 111, 77, 0)",
          borderColor: "#d96f4d",
          pointRadius: 1.5,
          borderWidth: 2
        },
        {
          label: "Precipitation (%)",
          data: precipitation,
          yAxisID: "precipitation",
          backgroundColor: "rgba(22, 127, 131, 0)",
          borderColor: "#167f83",
          pointRadius: 1.5,
          borderWidth: 2
        }
      ]
    },
    options: {
      maintainAspectRatio: false,
      legend: {
        position: "top",
        labels: {
          boxWidth: 10,
          fontColor: "#687b7b",
          fontFamily: "Montserrat, Arial, sans-serif",
          fontSize: 10,
          usePointStyle: true
        }
      },
      tooltips: { mode: "index", intersect: false },
      scales: {
        xAxes: [
          { gridLines: { display: false }, ticks: { fontColor: "#687b7b", fontFamily: "Montserrat, Arial, sans-serif", fontSize: 9 } }
        ],
        yAxes: [
          {
            id: "temperature",
            type: "linear",
            position: "left",
            gridLines: { color: "rgba(24, 53, 53, .08)" },
            ticks: { fontColor: "#687b7b", fontFamily: "Montserrat, Arial, sans-serif", fontSize: 9 }
          },
          {
            id: "precipitation",
            type: "linear",
            position: "right",
            ticks: { min: 0, max: 100, fontColor: "#687b7b", fontFamily: "Montserrat, Arial, sans-serif", fontSize: 9 },
            gridLines: { display: false }
          }
        ]
      }
    }
  });
}

async function loadWeather() {
  if (status) status.textContent = "Loading weather…";
  try {
    const response = await fetch(weatherUrl);
    if (!response.ok) throw new Error(`Weather service returned ${response.status}`);

    const data = await response.json();
    if (!data.current || !data.hourly) throw new Error("Weather service returned incomplete data");

    if (document.querySelector(".temp span")) {
      updateDateTime();
      updateCurrent(data.current);
    }
    updateSunTimes(data.daily);
    drawHourlyForecast(data.hourly);
    widget.classList.remove("anim");
    void widget.offsetWidth;
    widget.classList.add("anim");
    if (status) status.textContent = "";
  } catch (error) {
    console.error("Unable to load weather:", error);
    if (status) status.textContent = "Weather data is temporarily unavailable.";
  }
}

loadWeather();
window.setInterval(loadWeather, 15 * 60 * 1000);
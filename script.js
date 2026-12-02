// === Работа с публичным API Open-Meteo (без ключа) ===

const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// Русские описания погодных кодов WMO, которые отдаёт Open-Meteo
const WMO_CODES = {
  0: "Ясно",
  1: "Преимущественно ясно",
  2: "Переменная облачность",
  3: "Пасмурно",
  45: "Туман",
  48: "Изморозь",
  51: "Слабая морось",
  53: "Морось",
  55: "Сильная морось",
  61: "Слабый дождь",
  63: "Дождь",
  65: "Сильный дождь",
  71: "Слабый снег",
  73: "Снег",
  75: "Сильный снег",
  80: "Ливень",
  81: "Сильный ливень",
  82: "Очень сильный ливень",
  95: "Гроза",
  96: "Гроза с градом",
  99: "Сильная гроза с градом"
};

const els = {
  form: document.getElementById("search-form"),
  input: document.getElementById("city-input"),
  geoBtn: document.getElementById("geo-btn"),
  status: document.getElementById("status"),
  weather: document.getElementById("weather"),
  place: document.getElementById("place-name"),
  temp: document.getElementById("temperature"),
  cond: document.getElementById("condition"),
  humidity: document.getElementById("humidity"),
  wind: document.getElementById("wind"),
  updatedAt: document.getElementById("updated-at"),
};

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.classList.toggle("error", isError);
}

function showWeather(place, data) {
  const c = data.current;
  els.place.textContent = place;
  els.temp.textContent = Math.round(c.temperature_2m) + "°C";
  els.cond.textContent = WMO_CODES[c.weather_code] ?? "Код погоды: " + c.weather_code;
  els.humidity.textContent = c.relative_humidity_2m + "%";
  els.wind.textContent = c.wind_speed_10m + " км/ч";
  els.updatedAt.textContent = new Date().toLocaleString("ru-RU");
  els.weather.classList.remove("hidden");
}

async function fetchJson(url, label) {
  let response;
  try {
    response = await fetch(url);
  } catch (networkError) {
    // Сюда попадаем при обрыве сети, DNS-ошибке или блокировке запроса
    console.error(`Сетевая ошибка запроса ${label}:`, networkError);
    throw new Error("Нет соединения с API. Проверьте интернет и попробуйте снова.");
  }
  if (!response.ok) {
    console.error(`API ${label} вернул статус ${response.status}`);
    throw new Error(`API вернул ошибку ${response.status}. Попробуйте позже.`);
  }
  return response.json();
}

async function loadWeatherByCoords(lat, lon, label) {
  setStatus("Загружаю погоду…");
  els.weather.classList.add("hidden");

  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
  });

  try {
    const data = await fetchJson(`${FORECAST_URL}?${params}`, "forecast");
    showWeather(label, data);
    setStatus("");
  } catch (error) {
    // Ошибка обработана: показываем сообщение пользователю и логируем
    setStatus(error.message, true);
  }
}

async function searchCity(name) {
  setStatus("Ищу город…");
  els.weather.classList.add("hidden");

  const params = new URLSearchParams({ name, count: 1, language: "ru", format: "json" });

  try {
    const data = await fetchJson(`${GEO_URL}?${params}`, "geocoding");

    if (!data.results || data.results.length === 0) {
      setStatus(`Город «${name}» не найден. Проверьте написание.`, true);
      return;
    }

    const place = data.results[0];
    await loadWeatherByCoords(place.latitude, place.longitude, place.name);
  } catch (error) {
    setStatus(error.message, true);
  }
}

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = els.input.value.trim();
  if (city) {
    searchCity(city);
  } else {
    setStatus("Введите название города.", true);
  }
});

els.geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Геолокация не поддерживается вашим браузером.", true);
    return;
  }
  setStatus("Определяю местоположение…");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      loadWeatherByCoords(
        position.coords.latitude,
        position.coords.longitude,
        "Моё местоположение"
      );
    },
    (geoError) => {
      // Пользователь запретил доступ или геолокация недоступна — это не ошибка API
      console.warn("Геолокация недоступна:", geoError.message);
      setStatus("Не удалось определить местоположение. Введите город вручную.", true);
    }
  );
});

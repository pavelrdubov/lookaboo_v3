# Lookaboo для Android (Capacitor)

Приложение — это сайт из корня репозитория, упакованный внутрь Android-приложения (Capacitor 8).
Код сайта общий: в приложении дополнительно работает `js/native.js` — системная геопозиция,
уведомления (утро, прогулка, сон), «Поделиться» и кнопка «назад».

## Как получить APK
Ничего собирать не нужно: после каждого изменения в `main` GitHub Actions (`.github/workflows/android.yml`)
собирает приложение и выкладывает **lookaboo.apk** сюда:
https://github.com/pavelrdubov/lookaboo_v3/releases/tag/android-latest

Скачайте файл на телефон и откройте. Новая сборка ставится поверх старой (подпись одинаковая —
тестовый ключ `android/app/lookaboo-test.keystore`; для Google Play/RuStore нужен будет отдельный секретный).

## Собрать у себя (нужны Node.js и Android Studio)
```
cd app
npm ci
npm run sync          # копирует сайт в app/www и в android-проект
npx cap open android  # открыть в Android Studio → Run
```

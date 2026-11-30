# Перенос бэкенда Smeta Maker в Cloudflare Workers

Фронтенд продолжит обращаться по прежнему адресу Yandex API Gateway. Gateway передаст запрос в Cloudflare Worker. Worker запустит Express и будет обращаться к текущему Supabase и Gemini. Перенос базы и пересборка фронтенда для этого не нужны.

## 1. Подготовьте доступы и сохраните настройки Yandex

1. Войдите в Cloudflare и откройте **Workers & Pages**. Настройте поддомен `workers.dev`, если Cloudflare предложит сделать это при первом деплое.
2. В Google AI Studio откройте **Projects** и **API Keys**. Выберите проект, проверьте доступ к Free Tier, создайте ключ и сохраните его. Модель `gemini-3.8-flash` уже указана в конфигурации. Её бесплатная квота зависит от проекта. Проверьте условия использования Gemini для ваших пользователей и страну из списка доступных регионов. Для теста возьмите вымышленную смету без персональных и конфиденциальных данных. [Ключи AI Studio](https://aistudio.google.com/api-keys) · [Квоты](https://aistudio.google.com/rate-limit) · [Регионы](https://ai.google.dev/gemini-api/docs/available-regions) · [Условия Google](https://ai.google.dev/gemini-api/terms)
3. В Yandex Cloud откройте текущую функцию. Из её активной версии возьмите URL проекта Supabase и используемый ключ Supabase. Если функция получает ключ из Lockbox, используйте значение соответствующего секрета.
4. В Yandex Cloud откройте **API Gateway → ваш шлюз → Редактировать**. Скопируйте всю текущую спецификацию в `gateway-before-cloudflare.yaml` и сохраните отдельно. Запишите публичный адрес и префикс, по которым фронтенд вызывает шлюз. Оставьте старую функцию доступной для отката.

## 2. Распакуйте файлы и заполните окружение

Установите Node.js 24, если он ещё не установлен. Распакуйте архив и откройте PowerShell в каталоге, где лежат `package.json` и `wrangler.toml`. Если работаете в исходном репозитории, перейдите в `backend`.

```powershell
npm ci --workspaces=false
Copy-Item .dev.vars.example .dev.vars
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
notepad .dev.vars
```

Впишите значения справа от `=`.

| Имя | Что указать |
| --- | --- |
| `SUPABASE_URL` | URL действующего проекта вида `https://PROJECT.supabase.co` |
| `SUPABASE_SECRET_KEY` | Действующий серверный ключ из функции. Если функция использует `SUPABASE_PUBLISHABLE_KEY`, уберите строку `SUPABASE_SECRET_KEY` и заполните `SUPABASE_PUBLISHABLE_KEY` |
| `AI_API_KEY` | Новый ключ Gemini из AI Studio |
| `GATEWAY_SHARED_SECRET` | Строка из 64 символов, которую напечатала команда Node.js |

`.dev.vars` используется локально и загружается в Cloudflare как набор секретов. Храните файл у себя, вне архива и Git. URL Gemini и ID модели заданы в `wrangler.toml`. Бэкенд добавляет к URL суффикс `/chat/completions`. [Загрузка секретов в Cloudflare](https://developers.cloudflare.com/workers/configuration/secrets/#upload-secrets-alongside-code)

## 3. Соберите и опубликуйте Worker

```powershell
npm run cf:build
npm run cf:login
npm run cf:deploy
```

Первая команда проверяет TypeScript и собирает Worker локально. Вторая откроет авторизацию Cloudflare. Третья загружает Worker и настройки из `.dev.vars`. Скопируйте опубликованный URL из вывода. Если имя `smeta-maker-backend` уже занято другим Worker в вашем аккаунте, задайте уникальное `name` в `wrangler.toml` до запуска команды деплоя.

Проверьте Worker напрямую. Вставьте только его адрес, без `/api` в конце.

```powershell
$workerUrl = 'https://smeta-maker-backend.YOUR_SUBDOMAIN.workers.dev'
curl.exe -i "$workerUrl/api/units"
$gatewaySecret = ((Get-Content .dev.vars | Where-Object { $_ -like 'GATEWAY_SHARED_SECRET=*' }) -split '=', 2)[1]
Invoke-RestMethod "$workerUrl/api/units" -Headers @{ 'X-Gateway-Secret' = $gatewaySecret }
```

У первого запроса ожидается `403`. Второй должен вернуть данные справочника из Supabase. При ошибке откройте логи командой `npm run cf:tail`. Настройка `placement.region` выбирает размещение рядом с указанным регионом и не гарантирует географию исходящего запроса. Доступ к Gemini проверяется в шаге 4. [Cloudflare Placement](https://developers.cloudflare.com/workers/configuration/placement/)

## 4. Проверьте схему на временном Yandex API Gateway

1. Сделайте локальную копию `yandex-gateway.example.yaml`. В ней замените оба вхождения `smeta-maker-backend.WORKER_SUBDOMAIN.workers.dev` хостом из вывода деплоя, без `https://`. Замените `REPLACE_WITH_GATEWAY_SHARED_SECRET` значением из `.dev.vars`. Храните заполненную спецификацию вне Git.
2. В Yandex Cloud откройте **API Gateway → Создать API-шлюз**. Вставьте содержимое заполненной копии в поле **Спецификация** и сохраните тестовый шлюз.
3. Откройте `https://<домен-тестового-шлюза>/api/units`. Должен вернуться тот же справочник, что при прямой проверке Worker с заголовком.
4. В PowerShell отправьте тестовое сообщение. Схема уже содержит обязательные поля сметы.

```powershell
$testGatewayUrl = 'https://TEST_GATEWAY_DOMAIN'
$aiBody = @{
  message = 'What can you help with?'
  history = @()
  plans = @()
  estimate = @{
    objectName = 'Test'
    places = @()
    transportCost = 0
    trashCost = 0
    isTransportCost = $false
    isTrashCost = $false
  }
} | ConvertTo-Json -Depth 6
Invoke-RestMethod "$testGatewayUrl/api/ai/estimate" -Method Post -ContentType 'application/json' -Body $aiBody
```

Ожидается ответ с текстом в поле `message`. `429` от Gemini означает, что исчерпана квота или превышена частота запросов. Ошибка `User location is not supported` указывает на ограничение доступности Google. Если Gemini отвечает слишком долго, текущий бэкенд прерывает запрос к модели через 45 секунд.

5. Проверьте CORS и Excel через тестовый шлюз. Подставьте фактический адрес фронтенда в заголовок `Origin`.

```powershell
curl.exe -i -X OPTIONS "$testGatewayUrl/api/ai/estimate" -H "Origin: https://YOUR_FRONTEND_DOMAIN" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
$xlsxBody = @{
  object = 'Test'
  places = @{
    Room = @(@{ name = 'Painting'; unit = 'm2'; quantity = 2; price = 100 })
  }
} | ConvertTo-Json -Depth 6
Invoke-WebRequest "$testGatewayUrl/api/make-smeta" -Method Post -ContentType 'application/json' -Body $xlsxBody -OutFile 'test-smeta.xlsx'
curl.exe -i -F "excel_file=@test-smeta.xlsx" "$testGatewayUrl/api/import-smeta"
```

У `OPTIONS` ожидается `204` и заголовок `Access-Control-Allow-Origin`. Файл `test-smeta.xlsx` должен открываться, а импорт — возвращать `success: true`. Повторите проверку с типичным для вас файлом. При лимите CPU на Workers Free можно оставить `/api/import-smeta` и `/api/make-smeta` на Yandex Cloud Function и переключить только прошедшие проверку маршруты. Yandex API Gateway ограничивает размер запроса и ответа 2,5 МБ. [Лимиты Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Лимиты API Gateway](https://yandex.cloud/ru/docs/api-gateway/concepts/limits)

## 5. Переключите действующий шлюз

1. Откройте **API Gateway → действующий шлюз → Редактировать**. Сохраните текущие публичные пути, методы, авторизацию и настройки CORS. Для маршрутов, проверенных в шаге 4, замените только блоки `x-yc-apigateway-integration` с `type: cloud_functions` на HTTP-блок из шаблона. Сохраните передачу заголовков и query-параметров и задайте для Gateway общий таймаут не меньше 60 секунд.
2. Если в текущей спецификации есть только общий маршрут `/api/{path+}`, перенесите HTTP-интеграцию из шаблона целиком. Если на каждый путь есть отдельная операция, укажите её полный адрес в Worker. Например, для `POST /api/ai/estimate` укажите `https://ВАШ_WORKER/api/ai/estimate` без `{path}`. Если публичный префикс у вас другой, сохраните его в Gateway и направьте на соответствующий внутренний путь под `/api` в Worker.
3. Сохраните шлюз. Через обычный фронтенд проверьте справочники, один запрос в Сметовике, экспорт и импорт. Проверьте, что в Cloudflare появляются логи ожидаемых запросов.
4. После проверки удалите временный шлюз, если он больше не нужен. Секрет между Gateway и Worker защищает прямой URL Worker. Если сам Gateway общедоступен, этот секрет не ограничивает вызовы ИИ через Gateway, а счётчик запросов в памяти Worker действует отдельно в каждом экземпляре. Для публичного использования примените авторизацию или лимитирование на входе в соответствии с вашим способом доступа.

[HTTP-интеграция Yandex Gateway](https://yandex.cloud/ru/docs/api-gateway/concepts/extensions/http) · [Редактирование шлюза](https://yandex.cloud/ru/docs/api-gateway/operations/api-gw-update)

## 6. Откат

В действующем шлюзе восстановите содержимое `gateway-before-cloudflare.yaml` и сохраните. Повторите проверку справочника и экспорта через обычный фронтенд. После отката запросы пойдут на старую функцию. Для следующего деплоя Worker повторите `npm run cf:build` и `npm run cf:deploy` из того же каталога.

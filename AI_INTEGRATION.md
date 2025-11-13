# AI Integration Guide - poe-api Setup

## Warum poe-api statt direkte APIs?

**Kosten-Ersparnis**: $0/Monat statt ~$200/Monat
- Nutzt bestehende ChatGPT Plus ($20/Monat) und Claude Pro ($20/Monat) Abonnements
- Kein Pay-per-Token
- Zugang zu neuesten Modellen (o1-preview, Claude Opus)

**poe.com** ist eine Plattform von Quora, die Zugriff auf alle großen LLMs bietet. Mit einem ChatGPT Plus und Claude Pro Abo kannst du beide über poe.com nutzen.

---

## Setup-Anleitung

### Schritt 1: Poe.com Account erstellen

1. Gehe zu https://poe.com
2. Erstelle einen Account oder logge dich ein
3. Verbinde deine ChatGPT Plus und Claude Pro Accounts

### Schritt 2: POE_COOKIE extrahieren

#### Option A: Chrome/Edge

1. Öffne https://poe.com in Chrome/Edge
2. Logge dich ein
3. Öffne Developer Tools (`F12` oder `Ctrl+Shift+I`)
4. Gehe zum **Application** Tab
5. Im linken Menü: **Storage** → **Cookies** → `https://poe.com`
6. Suche den Cookie mit dem Namen `p-b`
7. Kopiere den **Value** (sehr langer String)
8. Das ist dein `POE_COOKIE`!

**Beispiel**:
```
p-b=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ...
```

#### Option B: Firefox

1. Öffne https://poe.com in Firefox
2. Logge dich ein
3. Öffne Developer Tools (`F12`)
4. Gehe zum **Storage** Tab
5. Erweitere **Cookies** → `https://poe.com`
6. Suche `p-b`
7. Kopiere den Value

#### Option C: Automatisch mit Browser-Extension

Install: https://chrome.google.com/webstore/detail/cookie-editor

1. Öffne https://poe.com
2. Klicke auf Cookie Editor Extension
3. Suche `p-b`
4. Kopiere den Wert

### Schritt 3: Cookie in .env eintragen

```bash
# .env
POE_COOKIE=dein_extrahierter_cookie_hier
```

**WICHTIG**: Cookie NIEMALS in Git committen!

---

## Cookie-Validierung

Teste ob dein Cookie funktioniert:

```bash
# Test-Script
npm run test:ai-connection
```

Oder manuell:

```typescript
import Poe from 'poe-api';

const client = new Poe.Client({
  cookie: process.env.POE_COOKIE,
});

// Test GPT-4
console.log('Testing GPT-4...');
for await (const chunk of client.sendMessage({
  bot: 'GPT-4-Turbo',
  message: 'Hello, respond with "OK" if you receive this.',
})) {
  console.log(chunk.text);
}

// Test Claude
console.log('Testing Claude...');
for await (const chunk of client.sendMessage({
  bot: 'Claude-3-Opus',
  message: 'Hello, respond with "OK" if you receive this.',
})) {
  console.log(chunk.text);
}

console.log('✅ Both AIs working!');
```

---

## Verfügbare Modelle

### GPT-Familie
- `GPT-4-Turbo` (empfohlen)
- `GPT-4`
- `GPT-3.5-Turbo`
- `o1-preview` (nur mit ChatGPT Plus)
- `o1-mini`

### Claude-Familie
- `Claude-3-Opus` (empfohlen)
- `Claude-3-Sonnet`
- `Claude-3-Haiku`
- `Claude-2.1`
- `Claude-instant`

### Empfehlung für dieses Projekt
- **GPT-4**: `GPT-4-Turbo` (beste Balance)
- **Claude**: `Claude-3-Opus` (höchste Qualität)

---

## Troubleshooting

### Problem: "Invalid cookie"

**Ursache**: Cookie abgelaufen oder falsch kopiert

**Lösung**:
1. Logge dich neu bei poe.com ein
2. Extrahiere Cookie erneut
3. Stelle sicher, dass der KOMPLETTE Value kopiert wurde (oft >1000 Zeichen)

### Problem: "Rate limit exceeded"

**Ursache**: Zu viele Requests in kurzer Zeit

**Lösung**:
- Reduziere `AI_RATE_LIMIT_REQUESTS` in .env
- Erhöhe `AI_RATE_LIMIT_WINDOW_MS`
- Implementiere exponential backoff (bereits in Code)

### Problem: "Bot not available"

**Ursache**: Modell-Name falsch oder Abo nicht aktiv

**Lösung**:
- Prüfe ob ChatGPT Plus / Claude Pro Abo aktiv ist
- Überprüfe Modell-Namen (case-sensitive!)
- Verwende `poe-api` CLI zum Testen: `npx poe-api list-bots`

### Problem: Cookie wird alle 24h ungültig

**Ursache**: Poe.com rotiert Cookies aus Sicherheitsgründen

**Lösung**:
- **Workaround 1**: Automatisches Cookie-Refresh via Playwright
  ```typescript
  // src/modules/ai/services/cookie-refresher.service.ts
  import { chromium } from 'playwright';

  async refreshCookie() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // Load old cookie
    await context.addCookies([{
      name: 'p-b',
      value: process.env.POE_COOKIE,
      domain: '.poe.com',
      path: '/',
    }]);

    // Visit poe.com to refresh
    await page.goto('https://poe.com');
    await page.waitForTimeout(3000);

    // Extract new cookie
    const cookies = await context.cookies();
    const poeCookie = cookies.find(c => c.name === 'p-b');

    if (poeCookie) {
      // Update .env or store in DB
      process.env.POE_COOKIE = poeCookie.value;
    }

    await browser.close();
  }
  ```

- **Workaround 2**: Playwright Browser Automation (persistent session)
  ```typescript
  // Keep browser open in background, simulate real user
  const browser = await chromium.launchPersistentContext('./poe-session', {
    headless: false, // Keep open
  });

  const page = await browser.newPage();
  await page.goto('https://poe.com');
  // Login manually ONCE, then keep browser running
  ```

---

## Rate Limits

### poe.com Limits (Stand 2024)

**Mit ChatGPT Plus**:
- GPT-4: ~40 Messages / 3 Stunden
- o1-preview: ~50 Messages / Tag

**Mit Claude Pro**:
- Claude-3-Opus: ~45 Messages / 5 Stunden
- Claude-3-Sonnet: Unlimited

### Empfehlung für Production

Um Rate Limits zu vermeiden:

1. **Batch Processing**: Analysiere max. 10 Vulnerabilities gleichzeitig
2. **Caching**: Speichere AI-Analysen in DB, re-use bei identischen CVEs
3. **Prioritization**: Priorisiere CRITICAL > HIGH > MEDIUM
4. **Smart Queuing**: Nutze BullMQ für Rate-Limit-aware Queuing

```typescript
// src/modules/remediation/jobs/remediation.processor.ts

@Processor('remediation-queue')
export class RemediationProcessor {
  @Process()
  async process(job: Job) {
    const { vulnerabilities } = job.data;

    // Process in batches with rate limiting
    for (let i = 0; i < vulnerabilities.length; i += 10) {
      const batch = vulnerabilities.slice(i, i + 10);

      await Promise.all(batch.map(v => this.processVulnerability(v)));

      // Wait 2 minutes between batches
      if (i + 10 < vulnerabilities.length) {
        await this.sleep(120000);
      }
    }
  }
}
```

---

## Alternative: Browser Automation (Fallback)

Falls poe-api nicht funktioniert, verwende Playwright:

```typescript
// src/modules/ai/services/playwright-ai.service.ts

import { chromium } from 'playwright';

@Injectable()
export class PlaywrightAIService {
  private browser: Browser;
  private page: Page;

  async onModuleInit() {
    this.browser = await chromium.launch({ headless: true });
    const context = await this.browser.newContext();
    this.page = await context.newPage();

    // Login to poe.com
    await this.page.goto('https://poe.com');
    await this.page.waitForSelector('input[placeholder="Message"]');
  }

  async sendMessage(bot: string, message: string): Promise<string> {
    // Navigate to bot
    await this.page.goto(`https://poe.com/${bot}`);

    // Type message
    await this.page.fill('input[placeholder="Message"]', message);
    await this.page.press('input[placeholder="Message"]', 'Enter');

    // Wait for response
    await this.page.waitForSelector('.Message_botMessageBubble__aYctV', { timeout: 60000 });

    // Extract response
    const response = await this.page.locator('.Message_botMessageBubble__aYctV').last().innerText();

    return response;
  }

  async onModuleDestroy() {
    await this.browser.close();
  }
}
```

---

## Security Best Practices

### 1. Cookie Storage

**NIEMALS**:
- Cookie in Git committen
- Cookie in Logs ausgeben
- Cookie in Error Messages zeigen

**IMMER**:
- Cookie in `.env` (gitignored)
- Cookie in Kubernetes Secrets (encrypted)
- Cookie rotieren (alle 7 Tage)

### 2. Kubernetes Secrets

```bash
# Create secret
kubectl create secret generic poe-cookie \
  --from-literal=POE_COOKIE='your_cookie_here' \
  -n auto-remediation-prod

# Use in deployment
apiVersion: apps/v1
kind: Deployment
spec:
  template:
    spec:
      containers:
      - name: app
        env:
        - name: POE_COOKIE
          valueFrom:
            secretKeyRef:
              name: poe-cookie
              key: POE_COOKIE
```

### 3. Cookie Rotation

```typescript
// src/common/guards/cookie-health.guard.ts

@Injectable()
export class CookieHealthGuard implements CanActivate {
  async canActivate(): Promise<boolean> {
    const lastValidated = await this.getLastCookieValidation();
    const daysSinceValidation = (Date.now() - lastValidated) / (1000 * 60 * 60 * 24);

    if (daysSinceValidation > 7) {
      // Cookie too old, trigger alert
      await this.alertService.sendCookieRotationNeeded();
      return false;
    }

    return true;
  }
}
```

---

## Monitoring

### Health Check Endpoint

```typescript
// src/modules/ai/controllers/ai-health.controller.ts

@Controller('api/ai/health')
export class AIHealthController {
  constructor(private poeClient: PoeClientService) {}

  @Get()
  async checkHealth() {
    const results = {
      gpt4: { status: 'unknown', latency: 0 },
      claude: { status: 'unknown', latency: 0 },
      cookie: { valid: false, expiresIn: 0 },
    };

    // Test GPT-4
    try {
      const start = Date.now();
      await this.poeClient.sendMessage('GPT-4-Turbo', 'ping');
      results.gpt4.latency = Date.now() - start;
      results.gpt4.status = 'healthy';
    } catch {
      results.gpt4.status = 'unhealthy';
    }

    // Test Claude
    try {
      const start = Date.now();
      await this.poeClient.sendMessage('Claude-3-Opus', 'ping');
      results.claude.latency = Date.now() - start;
      results.claude.status = 'healthy';
    } catch {
      results.claude.status = 'unhealthy';
    }

    // Check cookie validity
    results.cookie.valid = results.gpt4.status === 'healthy' && results.claude.status === 'healthy';

    return results;
  }
}
```

### Prometheus Metrics

```typescript
// src/modules/ai/services/ai-metrics.service.ts

@Injectable()
export class AIMetricsService {
  private aiRequestDuration = new prometheus.Histogram({
    name: 'ai_request_duration_seconds',
    help: 'Duration of AI requests',
    labelNames: ['ai_service', 'status'],
  });

  private aiRequestTotal = new prometheus.Counter({
    name: 'ai_requests_total',
    help: 'Total number of AI requests',
    labelNames: ['ai_service', 'status'],
  });

  recordRequest(aiService: 'gpt4' | 'claude', duration: number, status: 'success' | 'error') {
    this.aiRequestDuration.labels(aiService, status).observe(duration / 1000);
    this.aiRequestTotal.labels(aiService, status).inc();
  }
}
```

---

## Next Steps

1. ✅ Extract POE_COOKIE from browser
2. ✅ Add to .env file
3. ✅ Run test script: `npm run test:ai-connection`
4. ✅ Verify both GPT-4 and Claude work
5. ✅ Setup cookie rotation job (optional)
6. ✅ Configure Kubernetes secrets (production)

**Du bist bereit für KI-Integration!**

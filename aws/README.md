# WinterWise — AWS Lambda + API Gateway Backend

This folder contains the serverless backend for WinterWise. It bundles to a **single, zero-dependency file** (`aws/dist/index.mjs`) using Node.js 20+ native `fetch`, reusing the exact same Open-Meteo mapper and transparent recommendation engine as the frontend.

---

## 1. Build & Test Locally (No AWS Account Needed Yet)

From `d:\Project winterwise`:

```powershell
# 1. Build the single-file Lambda bundle (aws/dist/index.mjs)
node aws/build.mjs

# 2. Run automated Lambda handler tests
node --test aws/tests/handler.test.ts

# 3. Optional: Run a local API Gateway simulator on http://localhost:4000
node aws/local-server.mjs
```

To test the React frontend against the local simulator:
1. Edit `private\.env.local` in the project root with:
   ```env
   VITE_API_BASE_URL=http://localhost:4000
   ```
2. Restart `npm.cmd run dev` inside `winterwise-app/`.
3. Open `http://localhost:3000` — the **Today** footer should now read **`AWS Lambda + Open-Meteo · Updated ...`**.

---

## 2. Deploy to Real AWS (Option A: AWS Console — Beginner Friendly, No CLI Required)

1. **Package the bundle**:
   ```powershell
   Compress-Archive -Path "d:\Project winterwise\aws\dist\index.mjs" -DestinationPath "d:\Project winterwise\aws\dist\winterwise-lambda.zip" -Force
   ```
2. **Create the Lambda Function**:
   * Open **AWS Console → Lambda → Create function** → **Author from scratch**.
   * Name: `winterwise-weather-api`
   * Runtime: **Node.js 20.x** (or 22.x), Architecture: `arm64` or `x86_64`.
   * Under **Code source**, choose **Upload from → .zip file** and upload `aws/dist/winterwise-lambda.zip`.
   * Under **Runtime settings → Handler**, make sure it is set to `index.handler`.
3. **Create the API Gateway HTTP API**:
   * Open **AWS Console → API Gateway → Create API → HTTP API → Build**.
   * Add integration: **Lambda** → select `winterwise-weather-api`.
   * API name: `winterwise-api`.
   * Configure routes:
     * `GET /weather` → `winterwise-weather-api`
     * `GET /locations` → `winterwise-weather-api`
     * `GET /health` → `winterwise-weather-api`
   * Leave stage as `$default` (auto-deploy enabled) and click **Create**.
4. **Enable CORS in API Gateway**:
   * Open your API → **CORS** → **Configure**:
     * `Access-Control-Allow-Origin`: `*` (or your deployed frontend URL)
     * `Access-Control-Allow-Methods`: `GET`, `OPTIONS`
     * `Access-Control-Allow-Headers`: `Content-Type`
5. **Connect Frontend to Your Live AWS Endpoint**:
   * Copy the **Invoke URL** from API Gateway (e.g. `https://abc123def.execute-api.us-east-1.amazonaws.com`).
   * Test `https://YOUR_INVOKE_URL/health` in your browser.
   * Put it in `private\.env.local` (in the project root):
     ```env
     VITE_API_BASE_URL=https://YOUR_INVOKE_URL
     ```
   * Restart `npm.cmd run dev` and open `http://localhost:3000`.

---

## 3. Deploy to Real AWS (Option B: AWS SAM CLI)

If you install AWS CLI + SAM CLI:

```powershell
node aws/build.mjs
cd aws
sam deploy --guided
```

Copy the `ApiInvokeUrl` output into `private\.env.local` as `VITE_API_BASE_URL=...`.

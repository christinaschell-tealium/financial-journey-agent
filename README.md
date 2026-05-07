# Teal Financial — AI Journey Agent

A real-time AI personalization demo for [financial.tealiumdemo.com](https://financial.tealiumdemo.com). When a visitor loads the site, an OpenAI agent reads their Tealium visitor profile via the [Tealium Managed MCP Server](https://docs.tealium.com/server-side/moments-api/managed-mcp-server/) and makes a live decision about what CTA they should see, whether risky products should be hidden, and what message to show in a banner.

Built with the [OpenAI Agents SDK](https://github.com/openai/openai-agents-python), GPT-4.1, and Tealium's Moments API.

---

## How It Works

```
Visitor loads site
  → Tampermonkey script fires (browser)
  → POST /decision to local Node.js server (via ngrok for remote demos)
  → OpenAI Agent calls Tealium MCP tool to fetch visitor profile
  → Agent returns: { next_best_step, risk_block, banner_message }
  → Tampermonkey updates the page in real time
```

Three things can change on the page based on the agent's decision:
- **Banner** — a contextual message appears at the top of the page
- **Hero CTA** — the primary "Start Now" button is replaced with a personalized action (e.g. "Resume Your Application", "Activate Your Card")
- **Risk block** — self-service product links are visually disabled for at-risk visitors

---

## Project Structure

```
financial-journey-api/
├── financialAgent.js      # OpenAI agent definition + runWorkflow export
├── index.js               # Express server with POST /decision endpoint
├── tampermonkey.user.js   # Browser script — install via Tampermonkey extension
├── .env                   # Your secrets — never commit this (see .env.example)
├── .env.example           # Template showing required env variables
└── package.json
```

---

## Prerequisites

- [Node.js](https://nodejs.org) v18+
- An [OpenAI API key](https://platform.openai.com/api-keys) with GPT-4.1 access
- A Tealium MCP API key (request from your Tealium account team or internal support)
- A configured [Tealium Moments API engine](https://docs.tealium.com/server-side/moments-api/) in your Tealium account
- [ngrok](https://ngrok.com) (free account) for exposing the server during remote demos
- [Tampermonkey](https://www.tampermonkey.net) browser extension

---

## Setup

### 1. Clone and install

```bash
git clone <this-repo>
cd financial-journey-api
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | Your OpenAI API key from platform.openai.com/api-keys |
| `TEALIUM_MCP_API_KEY` | Your Tealium MCP API key (different from a standard Tealium API key) |
| `TEALIUM_MOMENTS_ENGINE_ID` | The engine ID from your Tealium Moments API engine |
| `NGROK_URL` | Your ngrok URL (for reference — used in the Tampermonkey script) |

### 3. Configure the agent for your Tealium account

In `financialAgent.js`, update the system prompt to match your Tealium account, profile, and attribute IDs:

```js
account: "your-account-name"       // your Tealium account slug
profile: "your-profile-name"       // the profile your MAPI engine is on
attributeId: "YOUR_ATTRIBUTE_ID"   // the attribute ID for email lookup in your engine
```

The `engineId` is already read from `TEALIUM_MOMENTS_ENGINE_ID` in your `.env`.

### 4. Start the server

```bash
node index.js
```

Server starts on port 3000 (or `PORT` env var if set). You should see:
```
Financial Journey API running on port 3000
```

### 5. (Optional) Expose with ngrok for remote demos

```bash
# With a static domain (recommended — free with ngrok account)
ngrok http --domain=your-static-domain.ngrok-free.app 3000

# Without static domain (URL changes every session)
ngrok http 3000
```

### 6. Install the Tampermonkey script

1. Open Chrome → Tampermonkey extension → Dashboard → **Create new script**
2. Paste the contents of `tampermonkey.user.js`
3. Update the `API_URL` at the top of the script:
   - For local testing: `http://localhost:3000/decision` (default)
   - For demos on another machine or shared: your ngrok URL
4. Save the script

### 7. Warm up the demo profile

Browse [financial.tealiumdemo.com](https://financial.tealiumdemo.com) for a couple of minutes as a visitor. This populates your Tealium MAPI engine with visitor data. To get your visitor ID for testing:

```js
// Run in browser DevTools console on the demo site
utag.data.tealium_visitor_id
```

---

## Testing the API Directly

```bash
# Health check
curl http://localhost:3000/

# Decision endpoint
curl -X POST http://localhost:3000/decision \
  -H "Content-Type: application/json" \
  -d '{"tealium_visitor_id": "YOUR_VISITOR_ID", "customer_email": ""}'
```

Expected response shape:
```json
{
  "next_best_step": "resume_application",
  "risk_block": false,
  "banner_message": "Your application is almost complete — pick up where you left off."
}
```

---

## Troubleshooting

| Error | Fix |
|---|---|
| `Missing credentials: OPENAI_API_KEY` | Make sure `.env` exists and `import 'dotenv/config'` is at the top of `financialAgent.js` |
| `404 from Tealium MAPI` | Add `Authorization: Bearer YOUR_TEALIUM_MCP_API_KEY` header. Confirm `account`, `profile`, and `engineId` match your Tealium setup. |
| `Page doesn't change` | Open DevTools → Console and look for `[TealJourney]` logs. Check the Tampermonkey script is enabled for `financial.tealiumdemo.com`. |
| `No tealium_visitor_id found` | Browse the demo site for a minute first so the Tealium tag fires and sets `utag.data.tealium_visitor_id`. |
| `ngrok: tunnel not found` | Restart ngrok. If using a static domain, pass `--domain=` flag. Update `API_URL` in Tampermonkey if URL changed. |
| `Agent result is undefined` | The MCP tool call failed inside the agent. Test the MAPI endpoint directly with curl first to confirm it returns data. |

---

## Related Resources

- [Tealium Managed MCP Server docs](https://docs.tealium.com/server-side/moments-api/managed-mcp-server/)
- [OpenAI Agents SDK](https://github.com/openai/openai-agents-python)
- [ngrok static domains](https://ngrok.com/docs/network-edge/domains/)
- [Tampermonkey docs](https://www.tampermonkey.net/documentation.php)

---

## Notes

This is a demo project built for [Tealium](https://tealium.com) solutions consulting. It demonstrates how Tealium's real-time customer data platform can power AI agent decisions. The pattern is intentionally simple so it can be adapted to other demo environments (retail, travel, etc.) by swapping the account/profile config and the page personalization logic in the Tampermonkey script.

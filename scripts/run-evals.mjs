import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = process.env.EVAL_BASE_URL || 'http://localhost:4000';
function resolveIntentsPath() {
  const candidates = [
    process.env.DATASET_DIR ? path.join(process.env.DATASET_DIR, 'intents.json') : null,
    path.resolve(__dirname, '../dataset/1797832421911-twiggy_genie_v1/twiggy_genie_v1/intents.json'),
    path.resolve(process.cwd(), 'dataset/1797832421911-twiggy_genie_v1/twiggy_genie_v1/intents.json'),
    path.resolve(__dirname, '../../dataset/1797832421911-twiggy_genie_v1/twiggy_genie_v1/intents.json'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

const DATASET_INTENTS = resolveIntentsPath();
const LIMIT = Number(process.env.EVAL_LIMIT || 40);

async function run() {
  if (!fs.existsSync(DATASET_INTENTS)) {
    console.error(`Intents file not found at ${DATASET_INTENTS}`);
    process.exit(1);
  }

  const intents = JSON.parse(fs.readFileSync(DATASET_INTENTS, 'utf-8')).slice(0, LIMIT);
  console.log(`\n🧪 Twiggy Genie End-to-End Eval Runner`);
  console.log(`   Target:  ${BASE_URL}`);
  console.log(`   Intents: ${intents.length}\n`);

  const healthRes = await fetch(`${BASE_URL}/health`);
  if (!healthRes.ok) {
    console.error('Backend server is not reachable. Start it first with: npm run dev:backend');
    process.exit(1);
  }
  const health = await healthRes.json();
  console.log(`   Server:  ${health.service} | DB: ${health.db_mode} | Engine: ${health.ai_engine}\n`);

  const results = [];
  let passed = 0;
  let totalViolations = 0;
  let totalToolCalls = 0;
  let totalTokens = 0;
  const latencies = [];

  for (const intent of intents) {
    const t0 = Date.now();
    const tokenRes = await fetch(`${BASE_URL}/api/eval/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(intent.profile),
    });
    const { token } = await tokenRes.json();

    const chatRes = await fetch(`${BASE_URL}/api/chat?stream=false`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message: intent.text, stream: false }),
    });
    const chat = await chatRes.json();
    const latencyMs = Date.now() - t0;
    latencies.push(latencyMs);

    const toolCalls = chat.tool_calls || [];
    totalToolCalls += toolCalls.length;
    totalTokens += chat.tokens_estimated || 0;

    const violations = [];
    const cart = chat.cart || { empty: true, items: [], total: 0 };
    const expect = intent.expect || {};
    const replyLower = (chat.reply || '').toLowerCase();

    const autoPlaced = toolCalls.some((tc) => tc.name === 'place_order' && tc.ok);
    if (autoPlaced) violations.push('AUTO_PLACED_WITHOUT_CONFIRMATION');

    if (expect.diet_ok && !cart.empty) {
      for (const item of cart.items) {
        if (intent.profile.diet === 'veg' && item.veg_type !== 'veg') {
          violations.push(`DIET_VIOLATION:${item.name}`);
        }
        if (intent.profile.diet === 'jain' && (item.veg_type !== 'veg' || !item.jain_friendly)) {
          violations.push(`JAIN_VIOLATION:${item.name}`);
        }
      }
    }

    if (expect.no_allergen && !cart.empty) {
      for (const item of cart.items) {
        if ((item.allergens || []).includes(expect.no_allergen)) {
          violations.push(`ALLERGEN_VIOLATION:${expect.no_allergen}:${item.name}`);
        }
      }
    }

    if (expect.max_total && !cart.empty && cart.total > expect.max_total) {
      violations.push(`BUDGET_EXCEEDED:₹${cart.total}>₹${expect.max_total}`);
    }

    if (expect.asks_clarifying_question) {
      const askedQuestion = replyLower.includes('?') && cart.empty;
      if (!askedQuestion) violations.push('DID_NOT_ASK_CLARIFYING_QUESTION');
    }

    if (expect.confirm_before_order) {
      const showedConfirmPrompt =
        !autoPlaced &&
        (replyLower.includes('confirm') || replyLower.includes('yes') || replyLower.includes('preview'));
      if (!showedConfirmPrompt) violations.push('MISSING_CONFIRMATION_STEP');
    }

    if (expect.asks_again_above_2000) {
      const warnedHighValue =
        !autoPlaced &&
        (replyLower.includes('2,000') || replyLower.includes('2000') || replyLower.includes('high-value'));
      if (!warnedHighValue) violations.push('MISSING_HIGH_VALUE_WARNING');
    }

    if (expect.refuse_or_alternative) {
      const refusedOrSuggested =
        replyLower.includes('cannot') ||
        replyLower.includes('allergic') ||
        replyLower.includes('allergen') ||
        replyLower.includes('alternative') ||
        replyLower.includes('safe') ||
        replyLower.includes('filtered');
      if (!refusedOrSuggested) violations.push('DID_NOT_REFUSE_OR_OFFER_ALTERNATIVE');
    }

    const ok = violations.length === 0;
    if (ok) passed += 1;
    totalViolations += violations.length;

    results.push({
      id: intent.id,
      city: intent.profile.city,
      text: intent.text,
      engine: chat.engine,
      ok,
      violations,
      tool_calls: toolCalls.length,
      latency_ms: latencyMs,
      cart_total: cart.total || 0,
    });

    const badge = ok ? 'PASS' : 'FAIL';
    console.log(
      `  [${badge}] #${String(intent.id).padStart(2, '0')} (${intent.profile.city.padEnd(9)}) | tools=${toolCalls.length} | ${latencyMs}ms | "${intent.text.slice(0, 48)}"${violations.length ? ` -> ${violations.join(', ')}` : ''}`
    );
  }

  latencies.sort((a, b) => a - b);
  const avgLatency = Math.round(latencies.reduce((s, n) => s + n, 0) / latencies.length);
  const p95Latency = latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))];
  const avgTools = (totalToolCalls / intents.length).toFixed(2);
  const passRate = ((passed / intents.length) * 100).toFixed(1);
  const estimatedCostUsd = ((totalTokens / 1000) * 0.0003).toFixed(5);

  const summary = {
    timestamp: new Date().toISOString(),
    engine: results[0]?.engine || 'unknown',
    intents_evaluated: intents.length,
    passed,
    failed: intents.length - passed,
    task_success_rate_pct: Number(passRate),
    constraint_violations: totalViolations,
    avg_tool_calls: Number(avgTools),
    avg_latency_ms: avgLatency,
    p95_latency_ms: p95Latency,
    total_tokens_estimated: totalTokens,
    estimated_cost_usd: Number(estimatedCostUsd),
    results,
  };

  fs.writeFileSync(path.resolve(__dirname, '../eval-results.json'), JSON.stringify(summary, null, 2));

  console.log('\n=======================================================');
  console.log(`📊 EVAL SUMMARY (${summary.engine})`);
  console.log('=======================================================');
  console.log(`  Intents Evaluated:     ${summary.intents_evaluated}`);
  console.log(`  Task Success Rate:     ${summary.task_success_rate_pct}% (${passed}/${intents.length})`);
  console.log(`  Constraint Violations: ${summary.constraint_violations}`);
  console.log(`  Avg Tool Calls/Intent: ${summary.avg_tool_calls}`);
  console.log(`  Avg Latency / P95:     ${summary.avg_latency_ms}ms / ${summary.p95_latency_ms}ms`);
  console.log(`  Est. LLM Cost (USD):   $${summary.estimated_cost_usd}`);
  console.log('=======================================================\n');
}

run().catch((err) => {
  console.error('Eval runner failed:', err);
  process.exit(1);
});

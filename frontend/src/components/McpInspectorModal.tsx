import { useEffect, useState } from 'react';
import { X, Cpu, Copy, Check, KeyRound, Server } from 'lucide-react';
import { api, getStoredToken } from '../lib/api';
import type { UserProfile } from '../types';

interface McpInspectorModalProps {
  user: UserProfile | null;
  onClose: () => void;
}

export function McpInspectorModal({ user, onClose }: McpInspectorModalProps) {
  const [health, setHealth] = useState<any>(null);
  const [evalToken, setEvalToken] = useState<string>(getStoredToken() || '');
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<'token' | 'config' | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => {});
  }, []);

  const mcpUrl = `${window.location.origin.replace(':5173', ':4000')}/mcp`;

  const clientConfig = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          url: mcpUrl,
          transport: 'streamable-http',
          headers: {
            Authorization: `Bearer ${evalToken || '<YOUR_BEARER_TOKEN>'}`,
          },
        },
      },
    },
    null,
    2
  );

  const handleGenerateEvalToken = async () => {
    setGenerating(true);
    try {
      const res = await api.createEvalToken({
        diet: user?.diet || 'veg',
        allergens: user?.allergens || ['peanut'],
        city: user?.city || 'Bengaluru',
        budget: user?.budget || 500,
      });
      setEvalToken(res.token);
    } finally {
      setGenerating(false);
    }
  };

  const copyText = (kind: 'token' | 'config', text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="glass-panel relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full border border-white/10 bg-white/5 p-2 text-[#FAF3E8] hover:border-[#FF5A1F]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-[#F5C451]">
          <Cpu className="h-5 w-5" />
          <h3 className="font-editorial text-2xl font-bold text-[#FAF3E8]">
            Twiggy Remote MCP Server
          </h3>
        </div>
        <p className="mt-1 text-xs text-[#C9B6A2]">
          Connect Claude Desktop, Cursor, ChatGPT, or MCP Inspector directly to Twiggy&apos;s authenticated Streamable HTTP endpoint.
        </p>

        {/* Live Health Status */}
        {health && (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="text-[10px] uppercase text-[#8D7B68]">Status</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-[#34D399]">
                <Server className="h-3.5 w-3.5" /> LIVE
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="text-[10px] uppercase text-[#8D7B68]">Database</div>
              <div className="mt-0.5 truncate text-xs font-bold text-[#FAF3E8]">{health.db_mode}</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="text-[10px] uppercase text-[#8D7B68]">Catalogue</div>
              <div className="mt-0.5 text-xs font-bold text-[#F5C451]">
                {health.restaurants} · {health.dishes}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="text-[10px] uppercase text-[#8D7B68]">AI Engine</div>
              <div className="mt-0.5 truncate text-xs font-bold text-[#FF8A4C]">{health.ai_engine}</div>
            </div>
          </div>
        )}

        {/* 8 Exposed Tools */}
        <div className="mt-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A6927E]">
            8 Typed MCP Tools at {mcpUrl}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              'search_restaurants',
              'get_menu',
              'add_to_cart',
              'view_cart',
              'preview_order',
              'place_order',
              'track_order',
              'cancel_order',
            ].map((tool) => (
              <span
                key={tool}
                className="font-mono-code rounded-full border border-[#F5C451]/25 bg-[#F5C451]/10 px-2.5 py-1 text-[11px] text-[#F5C451]"
              >
                {tool}
              </span>
            ))}
          </div>
        </div>

        {/* Eval Token Generator */}
        <div className="mt-5 rounded-2xl border border-white/10 bg-black/40 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FAF3E8]">
              <KeyRound className="h-4 w-4 text-[#FF5A1F]" />
              Per-User Bearer Token (POST /api/eval/token)
            </div>
            <button
              onClick={handleGenerateEvalToken}
              disabled={generating}
              className="rounded-full bg-[#FF5A1F] px-3 py-1 text-[11px] font-bold text-white hover:brightness-110"
            >
              {generating ? 'Minting...' : 'Mint Fresh Eval Token'}
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <code className="font-mono-code flex-1 truncate rounded-xl bg-black/60 px-3 py-2 text-[11px] text-[#34D399]">
              {evalToken || 'Click Mint Fresh Eval Token'}
            </code>
            <button
              onClick={() => copyText('token', evalToken)}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-[#FAF3E8] hover:border-[#F5C451]"
            >
              {copied === 'token' ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Claude Desktop / Cursor JSON */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#A6927E]">
            <span>Claude Desktop / Cursor / MCP Inspector Config</span>
            <button
              onClick={() => copyText('config', clientConfig)}
              className="inline-flex items-center gap-1 text-[#F5C451] hover:underline"
            >
              {copied === 'config' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied === 'config' ? 'Copied JSON' : 'Copy JSON'}
            </button>
          </div>
          <pre className="font-mono-code overflow-x-auto rounded-2xl border border-white/10 bg-black/70 p-4 text-[11px] text-[#E8D8C6]">
            {clientConfig}
          </pre>
        </div>
      </div>
    </div>
  );
}

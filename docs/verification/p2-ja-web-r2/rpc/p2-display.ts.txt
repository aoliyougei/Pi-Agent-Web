// Load alongside phase2-acceptance-extension.ts in a temporary test agent only.
export default function (pi: any) {
  pi.registerVirtualModel({ provider: 'p2-router', id: 'echo', name: 'P2 Router', contextWindow: 4096,
    route(_request: unknown, ctx: any) { return { model: ctx.modelRegistry.find('phase2', 'echo') }; },
  });
  pi.registerCommand('p2-parallel', {
    handler: async (_args: string, ctx: any) => {
      const timeout = 60000;
      await Promise.all([
        ctx.ui.input('Fixture only', 'Synthetic', { blockedKind: 'auth', timeout }),
        ctx.ui.confirm('Fixture only', 'Synthetic', { blockedKind: 'permission', timeout }),
        ctx.ui.select('Fixture only', ['a', 'b'], { blockedKind: 'question', timeout }),
      ]);
    },
  });
  pi.registerCommand('p2-usage', {
    handler: async () => {
      for (const kind of ['cache_warm', 'fixture']) pi.appendUsage({ kind, provider: 'phase2', model: 'echo', usage: {
        input: 5, output: 3, cacheRead: 2, cacheWrite: 1, totalTokens: 11,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, totalFromProvider: true },
      } });
    },
  });
}

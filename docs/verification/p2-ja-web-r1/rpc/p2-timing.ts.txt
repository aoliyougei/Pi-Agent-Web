// Synthetic dialogs only. Load from a temporary agent, never from production.
export default function (pi: any) {
  for (const mode of ['abort', 'expire', 'overlap']) {
    pi.registerCommand(`p2-${mode}`, {
      handler: async (_args: string, ctx: any) => {
        const control = new AbortController();
        const dialog = ctx.ui.confirm('Fixture', 'Synthetic', {
          blockedKind: 'permission', signal: control.signal, timeout: mode === 'expire' ? 4000 : 60000,
        });
        const timer = mode === 'expire' ? undefined : setTimeout(() => control.abort(), 4000);
        try {
          await dialog;
          if (mode === 'overlap') await ctx.ui.input('Fixture', 'Synthetic', {blockedKind:'question',timeout:60000});
        } finally { clearTimeout(timer); }
      },
    });
  }
}

// One Playwright route per isolated page. Never save a body or authentication headers.
export function gate(sid, mode, kind) {
  const hit = Promise.withResolvers(), release = Promise.withResolvers();
  let used = false;
  return {hit:hit.promise, release:release.resolve, async handle(route) {
    const req = route.request(), url = new URL(req.url());
    const session = `/api/sessions/${sid}`;
    const matches = kind === 'approval'
      ? req.method()==='POST' && url.pathname===`/api/agent/${sid}` && req.postDataJSON()?.type==='extension_ui_response'
      : req.method()==='GET' && (kind==='detail' ? url.pathname===session :
        url.pathname===session+'/state' && (url.searchParams.get('pendingExtensionUi')==='full')===(kind==='full'));
    if (used || !matches) return route.continue();
    used = true;
    try {
      const response = mode==='before' ? null : await route.fetch({maxRetries:0,maxRedirects:0,timeout:15000});
      hit.resolve({at:Date.now(),kind,mode,status:response?.status()??null});
      await release.promise;
      if (mode==='delay') await route.fulfill({response});
      else await route.abort('failed');
    } catch (error) {hit.reject(error); throw error;}
  }};
}

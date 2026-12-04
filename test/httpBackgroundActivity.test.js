import { expect,it,vi } from 'vitest';
it('keeps background requests tracked without foreground spinner and still reports failures',async()=>{
 vi.resetModules();
 let resolve;
 const fetch=vi.fn(()=>new Promise(r=>{resolve=r;}));
 vi.stubGlobal('window',{fetch,location:{origin:'https://example.test'}});
 const {installHttpActivityTracking,useHttpActivity,HTTP_BACKGROUND}=await import('../src/composables/useHttpActivity.js');
 installHttpActivityTracking();
 const activity=useHttpActivity();
 const request=window.fetch('https://example.test/status',{[HTTP_BACKGROUND]:true});
 expect(activity.isActive.value).toBe(false);
 expect(activity.backgroundLabels.value).toHaveLength(1);
 expect(fetch.mock.calls[0][1][HTTP_BACKGROUND]).toBeUndefined();
 resolve(new Response(JSON.stringify({error:'status unavailable'}),{status:503}));
 await request;
 expect(activity.backgroundLabels.value).toHaveLength(0);
 expect(activity.errors.some(e=>e.message==='status unavailable')).toBe(true);
 const foreground=window.fetch('https://example.test/status');
 expect(activity.isActive.value).toBe(true);
 resolve(new Response('{}'));
 await foreground;
 expect(activity.isActive.value).toBe(false);
 vi.unstubAllGlobals();
});

it('lets silent requests fail without banner or activity',async()=>{
 vi.resetModules();
 const fetch=vi.fn(()=>Promise.reject(new Error('offline')));
 vi.stubGlobal('window',{fetch,location:{origin:'https://example.test'}});
 const {installHttpActivityTracking,useHttpActivity,HTTP_SILENT}=await import('../src/composables/useHttpActivity.js');
 installHttpActivityTracking();
 const activity=useHttpActivity();
 await expect(window.fetch('https://example.test/version.json',{[HTTP_SILENT]:true})).rejects.toThrow('offline');
 expect(activity.errors).toHaveLength(0);
 expect(activity.backgroundLabels.value).toHaveLength(0);
 vi.unstubAllGlobals();
});

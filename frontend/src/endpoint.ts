// Only the published Vercel frontend uses the remote demo. Local installations stay local.
export const remote = location.origin === 'https://voltera-woad.vercel.app';
export const backend = remote ? 'https://voltera-7f0w.onrender.com' : '';
export const apiFetch = (path:string, init?:RequestInit) => fetch(backend+path,init);
export const streamUrl = (backend||location.origin).replace(/^http/,'ws')+'/ws';

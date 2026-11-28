// Read-only progress listener. Does not enqueue, interrupt, or modify any job.
const [base, clientId, promptId] = process.argv.slice(2);
if (!base || !clientId || !promptId) throw new Error('server, client ID and prompt ID required');
const wsUrl = new URL('/ws', base);
wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:';
wsUrl.searchParams.set('clientId', clientId);
const ws = new WebSocket(wsUrl);
const stop = setTimeout(() => ws.close(), 180000);
ws.addEventListener('open', () => console.log(JSON.stringify({status: 'progress_listener_connected'})));
ws.addEventListener('message', event => {
  if (typeof event.data !== 'string') return;
  const msg = JSON.parse(event.data);
  if (msg.data?.prompt_id && msg.data.prompt_id !== promptId) return;
  if (msg.type === 'progress_state') {
    const running = Object.values(msg.data?.nodes ?? {}).filter(node => node.state === 'running')
      .map(node => ({node: node.node_id, value: node.value, max: node.max}));
    console.log(JSON.stringify({type: 'progress_state', running}));
    return;
  }
  if (['executing', 'progress', 'progress_state', 'execution_error', 'execution_success'].includes(msg.type)) {
    console.log(JSON.stringify(msg));
  }
});
ws.addEventListener('close', () => clearTimeout(stop));
ws.addEventListener('error', () => { console.error('Progress WebSocket connection error'); ws.close(); });

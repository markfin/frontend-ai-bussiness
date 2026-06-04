function getBaseUrl() {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    throw new Error('NEXT_PUBLIC_API_URL is not defined');
  }
  return base;
}

export async function fetchAnalyze(ticker) {
  const baseUrl = getBaseUrl();
  const res = await fetch(`${baseUrl}/api/bi?ticker=${encodeURIComponent(ticker)}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    },
    cache: 'no-store'
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API error: ${res.status} ${text}`.trim());
  }

  return await res.json();
}

function toWebSocketUrl(httpUrl) {
  // http://host:8000 -> ws://host:8000
  // https://host -> wss://host
  if (httpUrl.startsWith('https://')) return httpUrl.replace('https://', 'wss://');
  if (httpUrl.startsWith('http://')) return httpUrl.replace('http://', 'ws://');
  // fallback
  return httpUrl;
}

export function createRealtimeAnalyzeSocket({
  ticker,
  onMessage,
  onError,
  onStatus
}) {
  const baseUrl = getBaseUrl();
  const wsUrl = `${toWebSocketUrl(baseUrl)}/ws`;

  const socket = new WebSocket(wsUrl);

  socket.addEventListener('open', () => {
    try {
      onStatus?.('connected');
      // server expects JSON text
      socket.send(JSON.stringify({ ticker }));
    } catch (e) {
      onError?.(e);
    }
  });

  socket.addEventListener('message', (event) => {
    try {
      const parsed = JSON.parse(event.data);
      onMessage?.(parsed);
    } catch (e) {
      onMessage?.({ raw: event.data });
    }
  });

  socket.addEventListener('error', (e) => {
    onError?.(e);
  });

  socket.addEventListener('close', () => {
    onStatus?.('disconnected');
  });

  return {
    socket,
    sendTick: () => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ ticker }));
      }
    },
    close: () => socket.close()
  };
}



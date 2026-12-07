export function subscribeToRoomSocket(
  open: () => Promise<WebSocket>,
  refresh: () => void,
  failed: (expired: boolean) => void,
) {
  let stopped = false;
  let socket: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retries = 0;

  function retry() {
    // Failed upgrades do not expose their HTTP status in browsers. A room GET
    // distinguishes expired sessions / missing seats from transient failures.
    if (retries >= 5) {
      failed(false);
      return;
    }
    timer = setTimeout(connect, 1000 * 2 ** retries++);
    refresh();
  }

  async function connect() {
    if (stopped) return;
    let ws: WebSocket;
    try {
      ws = await open();
    } catch {
      if (!stopped) retry();
      return;
    }
    if (stopped) {
      ws.close();
      return;
    }
    socket = ws;
    ws.onopen = () => {
      if (stopped || socket !== ws) return;
      retries = 0;
      refresh();
    };
    ws.onmessage = ({ data }) => {
      if (stopped || socket !== ws || typeof data !== 'string') return;
      try {
        if (JSON.parse(data)?.type === 'room.updated') refresh();
      } catch {
        // Unknown/malformed events do not invalidate the current snapshot.
      }
    };
    ws.onclose = ({ code }) => {
      if (stopped || socket !== ws) return;
      socket = undefined;
      if (code === 1008) failed(true);
      else retry();
    };
  }

  void connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
      socket = undefined;
    }
  };
}

// node cdp-eval.mjs <ws-url> <expression> — evaluates in the WebView, prints the JSON result
const [ws, expr] = process.argv.slice(2);
const sock = new WebSocket(ws);
sock.onopen = () =>
  sock.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: true } }));
sock.onmessage = (m) => {
  const r = JSON.parse(m.data);
  if (r.id !== 1) return;
  console.log(JSON.stringify(r.result.result.value ?? r.result, null, 1));
  sock.close();
};

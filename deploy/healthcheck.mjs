// Container healthcheck without curl in the images: exits 0 when the URL
// answers 2xx (redirects followed) within 3 seconds, 1 otherwise.
// Usage: node healthcheck.mjs http://127.0.0.1:3000/api/health
const url = process.argv[2];
if (url === undefined) {
  console.error("Usage: node healthcheck.mjs <url>");
  process.exit(2);
}

try {
  const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
  process.exit(response.ok ? 0 : 1);
} catch {
  process.exit(1);
}

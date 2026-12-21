/** GET /api/health — liveness probe for Docker / load balancers. */
export default defineEventHandler(() => ({
  status: 'ok',
  uptime: Math.round(process.uptime()),
  timestamp: new Date().toISOString(),
}))

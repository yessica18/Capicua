/**
 * CAPICÚA — Netlify Serverless Function: Health Check
 * Endpoint: GET /api/health  (o /.netlify/functions/health)
 *
 * Sirve para monitoreo (UptimeRobot) y para comprobar de un vistazo
 * que el backend esta vivo y que integraciones tienen sus llaves
 * configuradas. NUNCA devuelve el valor de una llave: solo true/false.
 */

const os = require('os');
const config = require('../../server/config');

const startTime = Date.now();

exports.handler = async function (event) {
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  const memory = process.memoryUsage();

  const body = {
    status: 'healthy',
    service: 'capicua-backend',
    version: '3.5.0',
    environment: config.env,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    memory: {
      rssMb: Math.round(memory.rss / (1024 * 1024)),
      heapUsedMb: Math.round(memory.heapUsed / (1024 * 1024))
    },
    system: {
      nodeVersion: process.version,
      platform: process.platform,
      cpuCount: os.cpus().length
    },
    // Solo booleanos: indica si la llave existe, jamas su contenido.
    integrations: {
      supabase: Boolean(config.supabase.url && config.supabase.anonKey),
      wompi: Boolean(config.wompi.privateKey),
      geminiAi: Boolean(config.ai.geminiApiKey)
    }
  };

  return { statusCode: 200, headers, body: JSON.stringify(body) };
};

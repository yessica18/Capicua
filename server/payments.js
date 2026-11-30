/**
 * CAPICÚA 888 — Payments & Membership Verification Service (Wompi)
 * Handles checkout creation, signature generation, webhook verification, and idempotency.
 */
const crypto = require('crypto');
const config = require('./config');

const PLANS_CATALOG = {
  orbita: {
    id: 'orbita',
    name: 'Órbita',
    monthly: 0,
    semestral: 0,
    annual: 0,
    free: true
  },
  chispa: {
    id: 'chispa',
    name: 'Chispa',
    monthly: 1900,
    semestral: 9690,
    annual: 16000,
    free: false
  },
  cometa: {
    id: 'cometa',
    name: 'Cometa',
    monthly: 3900,
    semestral: 19890,
    annual: 32800,
    free: false
  },
  nova: {
    id: 'nova',
    name: 'Nova',
    monthly: 6900,
    semestral: 35190,
    annual: 58000,
    free: false
  }
};

// Cache for processed event IDs (in-memory idempotency check, capped)
const processedWebhooks = new Map();
const MAX_TRACKED_WEBHOOKS = 500;
const MAX_EVENT_AGE_MS = 5 * 60 * 1000; // anti-replay: 5 minutos

function markProcessed(id) {
  if (!id) return;
  processedWebhooks.set(id, Date.now());
  if (processedWebhooks.size > MAX_TRACKED_WEBHOOKS) {
    const oldest = processedWebhooks.keys().next().value;
    processedWebhooks.delete(oldest);
  }
}

function checksumsMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readPath(data, dottedPath) {
  return String(dottedPath).split('.').reduce(
    (acc, key) => (acc == null ? undefined : acc[key]),
    data
  );
}

function createCheckoutSession(params) {
  const { planId, period = 'monthly', currency = 'COP', userId } = params;

  const plan = PLANS_CATALOG[planId];
  if (!plan) {
    throw new Error('Plan de membresía no válido.');
  }

  if (plan.free) {
    return {
      ok: true,
      free: true,
      planId: plan.id,
      planName: plan.name,
      message: 'El plan Órbita es gratuito de forma permanente.'
    };
  }

  const amount = period === 'annual' ? plan.annual : period === 'semestral' ? plan.semestral : plan.monthly;
  const amountInCents = amount * 100;
  const reference = `CAP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  // Wompi Integrity Signature formula: SHA256(reference + amountInCents + currency + integritySecret)
  let signature = null;
  const integritySecret = config.wompi.integritySecret;
  if (integritySecret) {
    const rawString = `${reference}${amountInCents}${currency}${integritySecret}`;
    signature = crypto.createHash('sha256').update(rawString).digest('hex');
  }

  return {
    ok: true,
    reference,
    amount,
    amountInCents,
    currency,
    planId: plan.id,
    planName: plan.name,
    period,
    wompi: {
      publicKey: config.wompi.publicKey,
      signature,
      redirectUrl: `${config.appUrl}/#membresias.confirmacion?ref=${reference}`
    },
    sandbox: config.wompi.sandbox
  };
}

/**
 * Verifica un evento de webhook de Wompi. Fail-closed (RM-11): sin
 * secreto configurado, sin firma completa, sin timestamp valido o
 * con un checksum que no coincide, el evento se RECHAZA (lanza error)
 * en vez de aceptarse "por si acaso". Nunca se activa una membresia
 * a partir de un evento no verificado criptograficamente.
 */
function verifyWebhook(body) {
  if (!body || typeof body !== 'object') {
    throw new Error('Payload de webhook inválido');
  }

  // 1. El secreto DEBE existir.
  const eventsSecret = config.wompi.eventsSecret;
  if (!eventsSecret) {
    throw new Error('Verificación de pagos no disponible (WOMPI_EVENTS_SECRET no configurado)');
  }

  // 2. La firma DEBE venir completa.
  const signature = body.signature;
  if (!signature || !signature.checksum || !Array.isArray(signature.properties)) {
    throw new Error('Firma requerida');
  }
  if (!body.timestamp) {
    throw new Error('Timestamp requerido');
  }

  // 3. Anti-replay: el evento no puede ser viejo.
  const tsMs = Number(body.timestamp) * 1000;
  if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > MAX_EVENT_AGE_MS) {
    throw new Error('Evento expirado');
  }

  // 4. Recalcular el checksum tal como lo define Wompi, en tiempo constante.
  const concat =
    signature.properties.map(p => {
      const v = readPath(body.data, p);
      return v === undefined || v === null ? '' : String(v);
    }).join('') + body.timestamp + eventsSecret;
  const computedChecksum = crypto.createHash('sha256').update(concat).digest('hex');

  if (!checksumsMatch(computedChecksum, signature.checksum)) {
    throw new Error('Firma criptográfica de webhook Wompi no válida.');
  }

  // ── A partir de aquí el evento está verificado. ──
  const eventId = body.id || `${body.event}:${signature.checksum}`;
  if (processedWebhooks.has(eventId)) {
    return { received: true, duplicate: true, note: 'Evento ya procesado previamente' };
  }
  markProcessed(eventId);

  if (body.event === 'transaction.updated' && body.data && body.data.transaction) {
    const tx = body.data.transaction;
    return {
      received: true,
      status: tx.status, // 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'
      reference: tx.reference,
      amountInCents: tx.amount_in_cents,
      currency: tx.currency,
      paymentMethodType: tx.payment_method_type,
      transactionId: tx.id
    };
  }

  return { received: true, handled: false };
}

module.exports = {
  PLANS_CATALOG,
  createCheckoutSession,
  verifyWebhook
};

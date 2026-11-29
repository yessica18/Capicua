/**
 * CAPICÚA — Netlify Serverless Function: Webhook de Pagos (Wompi)
 * Endpoint: POST /api/payment-webhook
 *
 * El servidor es la unica autoridad sobre los pagos (RM-11). Este
 * endpoint es publico en internet, asi que se asume que cualquiera
 * puede enviarle datos falsos: TODO evento debe probar su firma antes
 * de ser tomado en cuenta.
 *
 * Reglas de seguridad aplicadas aqui:
 *  1. Fail-closed: si falta el secreto, la firma o el timestamp, se
 *     rechaza. Nunca se acepta un evento "porque no venia firmado".
 *  2. Comparacion de firma en tiempo constante (timingSafeEqual) para
 *     no filtrar el checksum byte por byte midiendo la respuesta.
 *  3. Ventana de tiempo: un evento viejo no se reprocesa (anti-replay).
 *  4. Idempotencia por ID de evento: el mismo evento repetido responde
 *     "ya procesado" en vez de activar la membresia dos veces.
 *  5. Los errores internos no se devuelven al cliente, solo se registran.
 */

const crypto = require("crypto");

// Tolerancia anti-replay: un evento con mas de 5 min se descarta.
const MAX_EVENT_AGE_MS = 5 * 60 * 1000;

/**
 * Memoria de eventos ya procesados.
 *
 * ATENCION: esto solo cubre el tiempo de vida del contenedor caliente.
 * La idempotencia definitiva debe apoyarse en la tabla webhook_events
 * (esquema de 28 tablas) con el id del evento como clave unica. Mientras
 * esa tabla no este conectada, esto evita el caso frecuente (reintentos
 * de Wompi en rafaga) pero no el reinicio del contenedor.
 */
const processedEvents = new Map();
const MAX_TRACKED = 500;

function alreadyProcessed(id) {
  if (!id) return false;
  const seen = processedEvents.has(id);
  if (!seen) {
    processedEvents.set(id, Date.now());
    if (processedEvents.size > MAX_TRACKED) {
      // Descartar el mas antiguo para no crecer sin limite.
      const oldest = processedEvents.keys().next().value;
      processedEvents.delete(oldest);
    }
  }
  return seen;
}

/** Comparacion en tiempo constante de dos checksums hex. */
function checksumsMatch(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/** Lee una ruta tipo "transaction.status" dentro de body.data. */
function readPath(data, dottedPath) {
  return String(dottedPath).split(".").reduce(
    (acc, key) => (acc == null ? undefined : acc[key]),
    data
  );
}

exports.handler = async function (event) {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  const reject = (code, msg) => ({
    statusCode: code,
    headers,
    body: JSON.stringify({ ok: false, error: msg })
  });

  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers, body: "" };
  if (event.httpMethod !== "POST") return reject(405, "Método no permitido");

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return reject(400, "Cuerpo inválido");
  }

  // ── 1. El secreto DEBE existir. Sin el no se puede verificar nada. ──
  const eventsSecret = process.env.WOMPI_EVENTS_SECRET;
  if (!eventsSecret) {
    console.error("[webhook] WOMPI_EVENTS_SECRET no configurado: evento rechazado.");
    return reject(503, "Verificación de pagos no disponible");
  }

  // ── 2. La firma DEBE venir completa. Sin firma no hay confianza. ──
  const signature = body.signature;
  if (!signature || !signature.checksum || !Array.isArray(signature.properties)) {
    console.warn("[webhook] Evento sin firma válida: rechazado.");
    return reject(401, "Firma requerida");
  }
  if (!body.timestamp) {
    return reject(401, "Timestamp requerido");
  }

  // ── 3. Anti-replay: el evento no puede ser viejo. ──
  const tsMs = Number(body.timestamp) * 1000;
  if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > MAX_EVENT_AGE_MS) {
    console.warn("[webhook] Evento fuera de la ventana de tiempo: rechazado.");
    return reject(401, "Evento expirado");
  }

  // ── 4. Recalcular el checksum tal como lo define Wompi. ──
  const concat =
    signature.properties.map((p) => {
      const v = readPath(body.data, p);
      return v === undefined || v === null ? "" : String(v);
    }).join("") +
    body.timestamp +
    eventsSecret;

  const computed = crypto.createHash("sha256").update(concat).digest("hex");

  if (!checksumsMatch(computed, signature.checksum)) {
    console.warn("[webhook] Checksum no coincide: evento rechazado.");
    return reject(401, "Firma inválida");
  }

  // ── A partir de aqui el evento esta verificado. ──
  try {
    const eventId = body.id || `${body.event}:${signature.checksum}`;
    if (alreadyProcessed(eventId)) {
      // Repetido: se confirma recepcion sin volver a aplicar efectos.
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ ok: true, duplicated: true, note: "Evento ya procesado" })
      };
    }

    const tx = body.data && body.data.transaction;
    if (body.event === "transaction.updated" && tx) {
      console.log(`[webhook] Transacción ${tx.id} estado ${tx.status} ref ${tx.reference}`);

      if (tx.status === "APPROVED") {
        // Paso pendiente de conectar (requiere tabla payments/subscriptions):
        // marcar el pago como aprobado y activar la suscripción, usando
        // la referencia como clave y registrando el evento en webhook_events.
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ ok: true, status: tx.status, ref: tx.reference })
      };
    }

    // Evento firmado pero de un tipo que aun no se maneja: se acusa
    // recibo para que Wompi no reintente, sin aplicar ningun efecto.
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: true, handled: false })
    };
  } catch (err) {
    // El detalle va al log del servidor, nunca al cliente.
    console.error("[webhook] Error procesando evento verificado:", err);
    return reject(500, "Error procesando el evento");
  }
};

// Vercel Serverless Function: PayPhone transaction confirmation
// Set PAYPHONE_TOKEN in Vercel Project Settings > Environment Variables.
// Response URL configured in PayPhone Developer: https://plazabarber.vercel.app/api/confirm
export default async function handler(req, res) {
  const id = Number(req.query?.id);
  const clientTxId = String(req.query?.clientTransactionId || '');

  if (!Number.isInteger(id) || id <= 0 || !clientTxId || clientTxId.length > 50) {
    return res.status(400).send(page('No se pudo identificar el pago', 'Faltan los parámetros id o clientTransactionId.'));
  }

  const token = process.env.PAYPHONE_TOKEN;
  if (!token) {
    return res.status(500).send(page('Configuración pendiente', 'El administrador aún no configuró PAYPHONE_TOKEN en Vercel.'));
  }

  try {
    const response = await fetch('https://paymentbox.payphonetodoesposible.com/api/confirm', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ id, clientTxId })
    });
    const data = await response.json();

    if (!response.ok) {
      return res.status(502).send(page('No se pudo confirmar el pago', 'PayPhone no pudo confirmar la transacción. Contacta a PlazaBarber antes de repetir el pago.'));
    }

    const approved = data?.transactionStatus === 'Approved' && Number(data?.statusCode) === 3;
    // This endpoint confirms the provider response. Production should also compare the
    // transaction amount/clientTxId against an order record before marking an order paid.
    return res.status(approved ? 200 : 402).send(
      page(approved ? '¡Pago aprobado!' : 'Pago no aprobado',
           approved ? 'PayPhone confirmó la transacción. Guarda este comprobante y contacta a PlazaBarber para seguimiento.' :
           'PayPhone no reportó la transacción como aprobada. No consideres el pedido pagado.')
    );
  } catch (e) {
    return res.status(502).send(page('Error de confirmación', 'Ocurrió un error al consultar PayPhone. No consideres el pedido pagado hasta verificarlo.'));
  }
}

function page(title, message) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle} - PlazaBarber</title><style>body{font-family:Arial,sans-serif;background:#0f0a1a;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0}.box{max-width:520px;margin:20px;padding:28px;background:#1c1430;border:1px solid #c9971f;border-radius:16px;text-align:center}h1{color:#ffc62b}a{display:inline-block;margin-top:20px;color:#160c2b;background:#ffc62b;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold}</style></head><body><div class="box"><h1>${safeTitle}</h1><p>${safeMessage}</p><a href="/">Volver a PlazaBarber</a></div></body></html>`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

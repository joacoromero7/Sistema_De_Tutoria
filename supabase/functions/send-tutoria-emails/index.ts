import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type EmailJob = {
  id: string
  email: string
  asunto: string
  cuerpo: string
  estado: 'pending' | 'failed' | 'sending'
  intentos: number
  updated_at: string
}

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond({ error: 'Método no permitido.' }, 405)

  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return respond({ error: 'Se requiere una sesión válida.' }, 401)

  let requestBodyValue: unknown
  try {
    requestBodyValue = await request.json()
  } catch {
    return respond({ error: 'El cuerpo de la solicitud no es JSON válido.' }, 400)
  }
  if (!requestBodyValue || typeof requestBodyValue !== 'object' || Array.isArray(requestBodyValue)) {
    return respond({ error: 'El cuerpo de la solicitud debe ser un objeto JSON.' }, 400)
  }
  const requestBody = requestBodyValue as Record<string, unknown>

  const tutoriaId = Number(requestBody.tutoria_id)
  if (!Number.isSafeInteger(tutoriaId) || tutoriaId < 1) {
    return respond({ error: 'El identificador de tutoría no es válido.' }, 400)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const resendApiKey = Deno.env.get('RESEND_API_KEY')
  const emailFrom = Deno.env.get('EMAIL_FROM')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('Faltan las variables de entorno de Supabase.')
    return respond({ error: 'La función de correo no está configurada correctamente.' }, 500)
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: userData, error: userError } = await callerClient.auth.getUser()
  if (userError || !userData.user) return respond({ error: 'La sesión no es válida.' }, 401)

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: profile, error: profileError } = await serviceClient
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle()
  if (profileError) {
    console.error('No se pudo verificar el rol de quien solicitó el envío.')
    return respond({ error: 'No se pudo verificar el permiso de envío.' }, 500)
  }

  const { data: tutoria, error: tutoriaError } = await serviceClient
    .from('tutorias')
    .select('id, docente_id, created_by')
    .eq('id', tutoriaId)
    .maybeSingle()
  if (tutoriaError) {
    console.error('No se pudo verificar la tutoría solicitada.')
    return respond({ error: 'No se pudo verificar la tutoría.' }, 500)
  }
  if (!tutoria) return respond({ error: 'No se encontró la tutoría.' }, 404)

  const esAdministrador = profile?.role === 'admin'
  const esDocentePropietario = profile?.role === 'teacher'
    && tutoria.docente_id === userData.user.id
    && tutoria.created_by === userData.user.id
  if (!esAdministrador && !esDocentePropietario) {
    return respond({ error: 'No tenés permiso para enviar avisos de esta tutoría.' }, 403)
  }
  if (!resendApiKey || !emailFrom) {
    return respond({ error: 'Configurá RESEND_API_KEY y EMAIL_FROM en los secretos de Supabase.' }, 503)
  }

  const { data: jobs, error: jobsError } = await serviceClient
    .from('avisos_email_pendientes')
    .select('id, email, asunto, cuerpo, estado, intentos, updated_at')
    .eq('tutoria_id', tutoriaId)
    .in('estado', ['pending', 'failed', 'sending'])
    .order('created_at')
  if (jobsError) {
    console.error('No se pudieron cargar los avisos pendientes.')
    return respond({ error: 'No se pudieron cargar los avisos de correo.' }, 500)
  }

  const resendUrl = 'https://api.resend.com/emails'
  const retrySendingBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString()
  let sent = 0
  let failed = 0
  let inProgress = 0

  for (const job of (jobs ?? []) as EmailJob[]) {
    const updatedAt = new Date(job.updated_at).getTime()
    if (job.estado === 'sending' && updatedAt >= Date.parse(retrySendingBefore)) {
      inProgress += 1
      continue
    }

    const updateTime = new Date().toISOString()
    const claimResult = job.estado === 'sending'
      ? await serviceClient.from('avisos_email_pendientes')
        .update({ estado: 'sending', intentos: job.intentos + 1, error: null, updated_at: updateTime })
        .eq('id', job.id)
        .eq('estado', 'sending')
        .lt('updated_at', retrySendingBefore)
        .select('id')
        .maybeSingle()
      : await serviceClient.from('avisos_email_pendientes')
        .update({ estado: 'sending', intentos: job.intentos + 1, error: null, updated_at: updateTime })
        .eq('id', job.id)
        .in('estado', ['pending', 'failed'])
        .select('id')
        .maybeSingle()
    if (claimResult.error) {
      console.error(`No se pudo reservar el aviso ${job.id} para envío.`)
      return respond({ error: 'No se pudo preparar un aviso para el envío.' }, 500)
    }
    if (!claimResult.data) continue

    let sendError = ''
    let resendResponse: Response | null = null
    try {
      resendResponse = await fetch(resendUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': job.id,
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [job.email],
          subject: job.asunto,
          text: job.cuerpo,
        }),
      })
    } catch {
      sendError = 'No se pudo conectar con Resend.'
    }
    if (resendResponse && !resendResponse.ok) {
      sendError = `Resend respondió con HTTP ${resendResponse.status}. Revisá la clave API y el remitente verificado.`
    }

    if (sendError) {
      const { data: failedJob, error: saveError } = await serviceClient.from('avisos_email_pendientes')
        .update({ estado: 'failed', error: sendError, updated_at: new Date().toISOString() })
        .eq('id', job.id)
        .eq('estado', 'sending')
        .eq('updated_at', updateTime)
        .select('id')
        .maybeSingle()
      if (saveError) {
        console.error(`No se pudo registrar el fallo del aviso ${job.id}.`)
        return respond({ error: 'Falló un envío y no se pudo actualizar su estado.' }, 500)
      }
      if (!failedJob) continue
      failed += 1
      continue
    }

    const sentAt = new Date().toISOString()
    const { data: sentJob, error: sentError } = await serviceClient.from('avisos_email_pendientes')
      .update({ estado: 'sent', error: null, sent_at: sentAt, updated_at: sentAt })
      .eq('id', job.id)
      .eq('estado', 'sending')
      .eq('updated_at', updateTime)
      .select('id')
      .maybeSingle()
    if (sentError) {
      console.error(`El aviso ${job.id} se envió, pero no se pudo guardar su estado.`)
      return respond({ error: 'El correo se envió, pero no se pudo actualizar su estado.' }, 500)
    }
    if (!sentJob) continue
    sent += 1
  }

  return respond({ sent, failed, in_progress: inProgress })
})

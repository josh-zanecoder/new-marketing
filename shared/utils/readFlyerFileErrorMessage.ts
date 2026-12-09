/** Readable reason from a failed flyer file / print response (h3 JSON error body or status). */
export async function readFlyerFileErrorMessage(res: Response): Promise<string> {
  const fallback = `Flyer file HTTP ${res.status}`
  try {
    const body: unknown = await res.json()
    if (body && typeof body === 'object') {
      const { message, statusMessage } = body as { message?: unknown; statusMessage?: unknown }
      if (typeof message === 'string' && message.trim()) return message.trim()
      if (typeof statusMessage === 'string' && statusMessage.trim()) return statusMessage.trim()
    }
    return fallback
  } catch {
    // ignore: body is not JSON (e.g. proxy HTML); the status is still meaningful
    return fallback
  }
}

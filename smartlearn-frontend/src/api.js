export const API = import.meta.env.VITE_API_URL || "http://localhost:8000"

const UPLOAD_TIMEOUT_MS = 150_000
const CHAT_TIMEOUT_MS = 75_000

async function readJSON(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.detail || `Request failed (${response.status})`)
  }
  return data
}

async function withTimeout(url, options, timeoutMs) {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("The request timed out. Please try again.", {
        cause: error,
      })
    }
    throw error
  } finally {
    window.clearTimeout(timeout)
  }
}

export async function uploadPDF(file, chatId) {
  const formData = new FormData()
  formData.append("file", file)

  const response = await withTimeout(
    `${API}/upload?chat_id=${encodeURIComponent(chatId)}`,
    { method: "POST", body: formData },
    UPLOAD_TIMEOUT_MS,
  )
  return readJSON(response)
}

export async function askQuestion(message, chatId, apiKey) {
  const response = await withTimeout(
    `${API}/chat`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message, chat_id: chatId }),
    },
    CHAT_TIMEOUT_MS,
  )
  return readJSON(response)
}

export function getDocumentFileURL(chatId, page = 1) {
  const fileURL = `${API}/documents/${encodeURIComponent(chatId)}/file`
  return `${fileURL}#page=${Math.max(1, Number(page) || 1)}&view=FitH`
}

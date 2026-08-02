const VERIFIER_KEY = "smartlearn_openrouter_pkce_verifier"

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")
}

function callbackUrl() {
  return `${window.location.origin}${window.location.pathname}`
}

export async function startOpenRouterOAuth() {
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(48)))
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  )
  const challenge = base64Url(new Uint8Array(digest))

  sessionStorage.setItem(VERIFIER_KEY, verifier)
  const authorizationUrl = new URL("https://openrouter.ai/auth")
  authorizationUrl.searchParams.set("callback_url", callbackUrl())
  authorizationUrl.searchParams.set("code_challenge", challenge)
  authorizationUrl.searchParams.set("code_challenge_method", "S256")
  window.location.assign(authorizationUrl)
}

export async function consumeOpenRouterCallback() {
  const currentUrl = new URL(window.location.href)
  const code = currentUrl.searchParams.get("code")
  if (!code) return null

  const verifier = sessionStorage.getItem(VERIFIER_KEY)
  sessionStorage.removeItem(VERIFIER_KEY)
  currentUrl.searchParams.delete("code")
  window.history.replaceState({}, "", currentUrl)

  if (!verifier) {
    throw new Error("OpenRouter sign-in expired. Please connect again.")
  }

  const response = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      code_verifier: verifier,
      code_challenge_method: "S256",
    }),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.key) {
    throw new Error(data.error || "OpenRouter could not complete sign-in.")
  }
  return data.key
}

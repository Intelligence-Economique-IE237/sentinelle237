import { apiClient } from "./client"
import { setAccessToken } from "./tokenStore"
import type {
  RegisterPayload,
  RegisterResponse,
  MessageResponse,
} from "./types"

import type { User } from "./types"

export async function getMe(): Promise<User> {
  const { data } = await apiClient.get<{ user: User } | User>("/users/me")
  console.log("réponse getMe:", data)
  return (data as { user?: User }).user ?? (data as User)
}

export async function registerUser(
  payload: RegisterPayload
): Promise<RegisterResponse> {
  const { data } = await apiClient.post<RegisterResponse>(
    "/auth/register",
    payload
  )
  return data
}

export async function verifyEmail(token: string): Promise<MessageResponse> {
  const { data } = await apiClient.get<MessageResponse>(
    "/auth/verify-email",
    { params: { token } }
  )
  return data
}

export async function resendVerification(
  mail: string
): Promise<MessageResponse> {
  const { data } = await apiClient.post<MessageResponse>(
    "/auth/resend-verification",
    { mail }
  )
  return data
}

export type LoginResult =
  | { requiresTotp: true; tempToken: string }
  | { requiresTotp: false }

export async function loginUser(mail: string, password: string): Promise<LoginResult> {
  const res = await apiClient.post("/auth/login", { mail, password })

  if (res.data.requiresTotp) {
    return { requiresTotp: true, tempToken: res.data.tempToken }
  }

  setAccessToken(res.data.accessToken)
  return { requiresTotp: false }
}

export async function verifyTotpLogin(tempToken: string, code: string) {
  const res = await apiClient.post("/auth/login/totp", { tempToken, code })
  setAccessToken(res.data.accessToken)
  return res.data.user
}

export async function logoutUser() {
  await apiClient.post("/auth/logout")
  setAccessToken(null)
}


/** Demande un lien de réinitialisation (réponse identique que le compte existe ou non). */
export async function requestPasswordReset(mail: string): Promise<MessageResponse> {
  const { data } = await apiClient.post<MessageResponse>("/auth/forgot-password", { mail })
  return data
}

/** Choisit un nouveau mot de passe avec le jeton reçu par e-mail. */
export async function resetPassword(token: string, newPassword: string): Promise<MessageResponse> {
  const { data } = await apiClient.post<MessageResponse>("/auth/reset-password", { token, newPassword })
  return data
}

/* ---------------- Inscription V3 : e-mail → code à 6 chiffres → compte ---------------- */

/** Envoie le code ; renvoie le délai (en secondes) avant de pouvoir en redemander un. */
export async function envoyerCodeInscription(mail: string): Promise<number> {
  const { data } = await apiClient.post<{ renvoiDans: number }>("/auth/signup/code", { mail })
  return data.renvoiDans
}

export async function verifierCodeInscription(mail: string, code: string): Promise<string> {
  const { data } = await apiClient.post<{ signupToken: string }>("/auth/signup/verifier", { mail, code })
  return data.signupToken
}

export async function terminerInscription(payload: {
  signupToken: string
  pseudo: string
  password: string
  pays: string
  region?: string
  ville: string
}): Promise<User> {
  const { data } = await apiClient.post<{ accessToken: string; user: User }>("/auth/signup/terminer", payload)
  setAccessToken(data.accessToken)
  return data.user
}

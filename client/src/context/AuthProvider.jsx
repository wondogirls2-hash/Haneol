import { useEffect, useState } from 'react'
import {
  autoLoginUser,
  clearToken,
  clearUser,
  getStoredUser,
  getToken,
  loginUser as apiLoginUser,
  normalizeUser,
  saveToken,
  saveUser,
} from '../api/client'
import { isAdminUser } from '../utils/auth'
import { AuthContext } from './authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [initializing, setInitializing] = useState(true)

  useEffect(() => {
    const restoreSession = async () => {
      const token = getToken()

      if (!token) {
        setInitializing(false)
        return
      }

      const cachedUser = getStoredUser()
      if (cachedUser) {
        setUser(normalizeUser(cachedUser))
      }

      try {
        const result = await autoLoginUser()
        const freshUser = normalizeUser(result.data)
        setUser(freshUser)
        saveUser(freshUser)
      } catch {
        clearToken()
        clearUser()
        setUser(null)
      } finally {
        setInitializing(false)
      }
    }

    restoreSession()
  }, [])

  const login = async ({ email, password, autoLogin = false }) => {
    const result = await apiLoginUser({ email, password, autoLogin })

    saveToken(result.token, autoLogin)
    const userData = normalizeUser(result.data)
    saveUser(userData)
    setUser(userData)

    return result
  }

  const completeSocialLogin = async (result, autoLogin = false) => {
    saveToken(result.token, autoLogin)

    let userData = result.data
    if (!userData) {
      const session = await autoLoginUser()
      userData = session.data
    }

    userData = normalizeUser(userData)
    saveUser(userData)
    setUser(userData)

    return { ...result, data: userData }
  }

  const logout = () => {
    clearToken()
    clearUser()
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        isLoggedIn: !!user,
        isAdmin: isAdminUser(user),
        login,
        completeSocialLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

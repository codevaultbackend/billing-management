import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import authApi from "../api/authApi";

import {
  getAccessToken,
  getRefreshToken,
  clearTokens,
} from "../api/axios";

const AuthContext = createContext(null);

// ==========================================
// USER RESPONSE HELPER
// ==========================================

const getUserData = (response) => {

  const data =
    response?.user ||
    response?.data?.user ||
    response?.data ||
    response;

  if (
    !data ||
    typeof data !== "object" ||
    (data.id == null && !data.email)
  ) {
    throw new Error("Invalid user response");
  }

  return {

    id: data.id,

    name:
      data.name ||
      data.full_name ||
      [data.first_name, data.last_name]
        .filter(Boolean)
        .join(" ") ||
      data.email ||
      "User",

    email: data.email,

    role: data.role,

    is_staff: data.is_staff,

    is_superuser: data.is_superuser,

  };
};


// ==========================================
// ERROR MESSAGE HELPER
// ==========================================

const getErrorMessage = (error) => {

  if (error.code === "ECONNABORTED") {

    return "Server is taking longer than expected. Please try again.";

  }

  if (!error.response) {

    return "Unable to connect to the server. Please try again.";

  }

  const status = error.response.status;

  const data = error.response.data;

  if (status >= 500) {

    return "Server error. Please try again later.";

  }

  if (status === 429) {

    return "Too many login attempts. Please try again later.";

  }

  if (typeof data?.message === "string") {

    return data.message;

  }

  if (typeof data?.detail === "string") {

    return data.detail;

  }

  if (Array.isArray(data?.non_field_errors)) {

    return data.non_field_errors[0];

  }

  if (status === 401 || status === 400) {

    return "Invalid email or password.";

  }

  return "Something went wrong. Please try again.";

};


// ==========================================
// AUTH PROVIDER
// ==========================================

export function AuthProvider({ children }) {

  const [user, setUser] = useState(null);

  const [loading, setLoading] = useState(true);


  // ========================================
  // RESTORE USER SESSION
  // ========================================

  useEffect(() => {

    let active = true;

    const handleSessionExpired = () => {

      sessionStorage.removeItem("billing-user");

      if (active) {

        setUser(null);

        setLoading(false);

      }

    };

    window.addEventListener(
      "billing:auth-expired",
      handleSessionExpired
    );

    const restoreSession = async () => {

      try {

        const accessToken = getAccessToken();

        const refreshToken = getRefreshToken();

        if (!accessToken && !refreshToken) {

          sessionStorage.removeItem("billing-user");

          if (active) {

            setUser(null);

          }

          return;

        }

        // Verify current user through backend.

        const response = await authApi.getMe();

        const userData = getUserData(response);

        if (
          active &&
          (getAccessToken() || getRefreshToken())
        ) {

          sessionStorage.setItem(

            "billing-user",

            JSON.stringify(userData)

          );

          setUser(userData);

        }

      } catch {

        if (active) {

          clearTokens();

          sessionStorage.removeItem("billing-user");

          setUser(null);

        }

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    };

    restoreSession();

    return () => {

      active = false;

      window.removeEventListener(

        "billing:auth-expired",

        handleSessionExpired

      );

    };

  }, []);


  // ========================================
  // LOGIN
  // ========================================

  const login = async (email, password) => {

    try {

      const response = await authApi.login(

        email.trim().toLowerCase(),

        password

      );

      let profileResponse;

      if (response?.user || response?.data?.user) {

        profileResponse = response;

      } else {

        profileResponse = await authApi.getMe();

      }

      const userData = getUserData(profileResponse);

      sessionStorage.setItem(

        "billing-user",

        JSON.stringify(userData)

      );

      setUser(userData);

      return {

        success: true,

        user: userData,

      };

    } catch (error) {

      clearTokens();

      sessionStorage.removeItem("billing-user");

      setUser(null);

      return {

        success: false,

        message: getErrorMessage(error),

      };

    }

  };


  // ========================================
  // LOGOUT
  // ========================================

  const logout = async () => {

    try {

      await authApi.logout();

      return {
        success: true,
      };

    } catch {

      return {

        success: false,

        message:
          "Server logout could not be confirmed. Local session has been cleared.",

      };

    } finally {

      clearTokens();

      sessionStorage.removeItem("billing-user");

      setUser(null);

    }

  };


  // ========================================
  // CONTEXT PROVIDER
  // ========================================

  return (

    <AuthContext.Provider

      value={{

        user,

        login,

        logout,

        loading,

        isAuthenticated: !!user,

      }}

    >

      {loading ? (

        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">

          <div className="flex flex-col items-center gap-4">

            <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />

            <p className="text-sm text-slate-500 dark:text-slate-400">

              Checking your session...

            </p>

          </div>

        </div>

      ) : (

        children

      )}

    </AuthContext.Provider>

  );

}


// ==========================================
// USE AUTH HOOK
// ==========================================

export function useAuth() {

  const context = useContext(AuthContext);

  if (!context) {

    throw new Error(

      "useAuth must be used within AuthProvider"

    );

  }

  return context;

}
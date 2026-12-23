import {
  createContext,
  useContext,
  useState,
} from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("billing-user")
      );
    } catch {
      return null;
    }
  });

  const login = (email, password) => {

    // Temporary demo authentication

    if (
      email.trim().toLowerCase() === "admin@example.com" &&
      password === "Demo@123"
    ) {
      const userData = {
        name: "Admin",
        email: email.trim().toLowerCase(),
      };

      sessionStorage.setItem(
        "billing-user",
        JSON.stringify(userData)
      );

      setUser(userData);

      return {
        success: true,
      };
    }

    return {
      success: false,
      message: "Invalid email or password.",
    };
  };

  const logout = () => {
    sessionStorage.removeItem("billing-user");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {

  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    );
  }

  return context;
}
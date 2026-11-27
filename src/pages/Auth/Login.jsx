import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { login as loginUser } from "../../services/authService.js";
import { TOKEN_STORAGE_KEY } from "../../services/api.js";

const Login = ({ onLogin, audience = "customer" }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);

      const response = await loginUser({
        email: form.email.trim(),
        password: form.password,
      });

      if (!response?.token || !response?.data?.role) {
        throw new Error("The login response was incomplete. Please try again.");
      }

      const expectedRole = audience === "admin" ? "admin" : "customer";
      if (response.data?.role !== expectedRole) {
        const message = audience === "admin"
          ? "This account does not have Admin access."
          : "Admin accounts must sign in at /admin/login.";
        setError(message);
        toast.error(message);
        return;
      }

      localStorage.setItem(TOKEN_STORAGE_KEY, response.token);
      onLogin(response.data);

      toast.success("Login successful.");
      const destination = location.state?.from?.pathname || (audience === "admin" ? "/admin/dashboard" : "/dashboard");
      navigate(destination, { replace: true });
    } catch (err) {
      const message = err.response?.data?.message || err.message;
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md bg-white rounded-2xl border shadow-xl overflow-hidden">
        <div className="bg-zinc-950 text-white p-7">
          <div className="w-10 h-10 bg-amber-500 text-black font-black flex items-center justify-center rounded mb-4">
            DH
          </div>

          <h1 className="text-2xl font-black">{audience === "admin" ? "Admin Sign In" : "Welcome Back"}</h1>
          <p className="text-xs text-zinc-400 mt-1">
            {audience === "admin" ? "Sign in to access the Digital Heroes Admin Panel." : "Sign in to access your account."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="email" className="block text-xs font-bold mb-1">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Enter your email"
              autoComplete="email"
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-bold mb-1">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-zinc-950 text-amber-400 font-bold text-xs uppercase disabled:opacity-50"
          >
            {loading ? "Signing In..." : "Login"}
          </button>

          {audience === "customer" && <p className="text-center text-sm text-zinc-600">
            New to Digital Heroes?{" "}
            <Link to="/signup" className="font-semibold text-amber-700">
              Create an account
            </Link>
          </p>}
        </form>
      </div>
    </div>
  );
};

export default Login;

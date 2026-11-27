
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { register } from "../../services/authService.js";

export default function Signup() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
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

    if (form.password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    try {
      setLoading(true);

      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });

      toast.success("Account created successfully.");
      navigate("/login", { replace: true });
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

          <h1 className="text-2xl font-black">Create Your Account</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Join Digital Heroes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-4">

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="name" className="block text-xs font-bold mb-1">
              Full Name
            </label>

            <input
              id="name"
              name="name"
              type="text"
              value={form.name}
              onChange={handleChange}
              placeholder="Enter your name"
              autoComplete="name"
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm"
            />
          </div>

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
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              minLength={8}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-zinc-950 text-amber-400 font-bold text-xs uppercase disabled:opacity-50"
          >
            {loading ? "Creating Account..." : "Sign Up"}
          </button>

          <p className="text-center text-sm text-zinc-600">
            Already registered?{" "}
            <Link to="/login" className="font-semibold text-amber-700">
              Log in
            </Link>
          </p>

        </form>
      </div>
    </div>
  );
}

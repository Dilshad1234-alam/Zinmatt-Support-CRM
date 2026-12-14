import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ZinmattLogo from '../components/ZinmattLogo';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login({ email, password });
      navigate(
        loggedUser.role === 'ADMIN' ? '/admin/dashboard' : '/my-workspace',
        { replace: true }
      );
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-7 sm:p-8 shadow-sm">
        {/* Brand Header */}
        <div className="flex items-center gap-3 mb-6">
          <ZinmattLogo size={36} />
          <div>
            <h1 className="font-heading text-xl font-bold text-[#111827] leading-tight">
              Zinmatt Support CRM
            </h1>
            <p className="text-xs text-gray-500">
              Sign in with the work email &amp; password assigned by your Admin
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Work Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@zinmatt.com"
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-10 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#FB7336] focus:outline-none focus:ring-2 focus:ring-[#FB7336]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Toggle password visibility"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full brand-gradient brand-gradient-hover inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-white shadow-xs transition-all disabled:opacity-60 cursor-pointer"
          >
            <span>{submitting ? 'Signing in...' : 'Sign In to Workspace'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#E5E7EB] flex items-center justify-center gap-2 text-[11.5px] text-gray-500">
          <ShieldCheck className="w-3.5 h-3.5 text-[#FB7336] shrink-0" />
          <span>Accounts are provisioned exclusively by your Admin / HOD.</span>
        </div>
      </div>
    </div>
  );
}

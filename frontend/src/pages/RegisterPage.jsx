import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-7 sm:p-8 shadow-sm text-center space-y-5">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-[#FFF4EC] border border-[#FDBA8C]/60 flex items-center justify-center text-[#EA580C]">
          <ShieldAlert className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-heading text-xl font-bold text-[#111827]">
            Admin-Managed Registration
          </h1>
          <p className="text-xs text-gray-600 leading-relaxed">
            Public self-registration is disabled for{' '}
            <strong>Zinmatt Support CRM</strong>. Only Administrators / HODs can
            create new team member accounts. Please contact your Admin for your
            login email and password.
          </p>
        </div>

        <Link
          to="/login"
          className="w-full brand-gradient brand-gradient-hover inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-white shadow-xs transition-all"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </div>
  );
}

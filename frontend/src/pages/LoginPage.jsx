import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { loginUser } from '../api/authApi';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    let pendingAuth = location.state || null;
    if (!pendingAuth) {
      try {
        const raw = sessionStorage.getItem('postAuthRedirect');
        if (raw) pendingAuth = JSON.parse(raw);
      } catch {
        pendingAuth = null;
      }
    }

    try {
      localStorage.clear();

      const data = await loginUser({ email, password });

      if (data.token) {
        localStorage.setItem('token', data.token);
      }

      const userData = {
        id: data.id,
        email: data.email || email,
        role: data.role ? data.role.toUpperCase() : 'CLIENT',
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        phone: data.phone || ''
      };

      localStorage.setItem('user', JSON.stringify(userData));
      localStorage.setItem('role', userData.role);
      localStorage.setItem('userId', String(data.id));
      sessionStorage.removeItem('postAuthRedirect');

      const role = userData.role;

      if (role === 'ADMIN') {
        if (pendingAuth?.tourId) {
          navigate(`/client?bookTourId=${pendingAuth.tourId}`, { replace: true });
        } else {
          navigate('/admin', { replace: true });
        }
      } else if (role === 'EMPLOYEE') {
        navigate('/employee', { replace: true });
      } else if (pendingAuth?.tourId) {
        navigate(`/client?bookTourId=${pendingAuth.tourId}`, { replace: true });
      } else if (pendingAuth?.redirectTo && pendingAuth.redirectTo.startsWith('/')) {
        navigate(pendingAuth.redirectTo, { replace: true });
      } else {
        navigate('/client', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Неверный email или пароль');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center px-4 py-10 font-sans text-slate-900">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 p-8">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3 border border-blue-100">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Travel Pro</h1>
          <p className="text-slate-500 mt-1 text-sm">Войдите в свой аккаунт для бронирования туров</p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
            <input
              type="text"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              placeholder="name@example.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Пароль</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-sm transition cursor-pointer mt-2"
          >
            {loading ? 'Вход...' : 'Войти'}
          </button>
        </form>

        <div className="text-center mt-6 pt-5 border-t border-slate-100 space-y-2">
          <p className="text-sm text-slate-500">
            Нет аккаунта?{' '}
            <Link to="/register" className="text-blue-600 hover:text-blue-700 font-semibold">
              Зарегистрироваться
            </Link>
          </p>
          <p>
            <Link to="/" className="text-xs text-slate-400 hover:text-slate-700 font-medium">
              ← Вернуться к каталогу туров
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

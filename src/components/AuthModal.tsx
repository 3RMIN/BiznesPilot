import { useState } from 'react';
import { Lock, Mail, User } from 'lucide-react';
import { loginUser, registerUser, type AuthUser } from '../utils/api.ts';
import { Button, Field, Input, Modal } from './ui.tsx';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (user: AuthUser, isNewRegistration: boolean) => void;
}

export function AuthModal({
  open,
  initialMode,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Keep mode synced when user opens modal from a specific button
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setMode(initialMode);
    setError('');
  } else if (!open && lastOpen) {
    setLastOpen(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const user = await registerUser({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        setPassword('');
        onAuthenticated(user, true);
      } else {
        const user = await loginUser({
          email: email.trim(),
          password,
        });
        setPassword('');
        onAuthenticated(user, false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wystąpił błąd logowania.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'login' ? 'Zaloguj się do BiznesPilot AI' : 'Załóż konto firmowe'}
    >
      <div className="space-y-5">
        <div className="flex gap-1 p-1 rounded-lg bg-[#EAECEF]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`flex-1 py-2 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-white text-[#17181C] shadow-xs' : 'text-[#4A4F5A]'
            }`}
          >
            Mam już konto
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex-1 py-2 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-white text-[#17181C] shadow-xs' : 'text-[#4A4F5A]'
            }`}
          >
            Nowe konto
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <Field label="Imię i nazwisko *">
              <div className="relative">
                <User className="w-4 h-4 text-[#8A8F9A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="np. Jan Kowalski"
                  className="pl-9"
                  autoComplete="name"
                />
              </div>
            </Field>
          )}

          <Field label="Adres e-mail *">
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8A8F9A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="firma@domena.pl"
                className="pl-9"
                autoComplete="email"
              />
            </div>
          </Field>

          <Field label={mode === 'register' ? 'Hasło * (minimum 8 znaków)' : 'Hasło *'}>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A8F9A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pl-9"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
            </div>
          </Field>

          {error && (
            <p className="text-[13px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="w-full justify-center py-2.5">
            {loading
              ? 'Przetwarzanie…'
              : mode === 'login'
                ? 'Zaloguj się'
                : 'Utwórz konto i przejdź dalej'}
          </Button>

          <p className="text-[12px] text-[#646872] text-center leading-relaxed">
            Hasło jest szyfrowane jednostronnie po stronie serwera. Twoje dane firmowe są zapisywane
            bezpiecznie na koncie, dzięki czemu zalogujesz się z telefonu i komputera.
          </p>
        </form>
      </div>
    </Modal>
  );
}

import { useEffect, useState } from 'react';
import { Lock, LogOut, ShieldAlert } from 'lucide-react';
import { EXTERNAL_INTEGRATIONS } from '../shared/catalogs.ts';
import type {
  ApiAiStatus,
  CompanyProfile,
  CompanyWorkspaceData,
  PlatformSettings,
} from '../shared/types.ts';
import {
  bootstrapAdminPassword,
  fetchAdminStatus,
  loginAdmin,
  logoutAdmin,
  verifyAdminSession,
} from '../utils/api.ts';
import { formatDateTime, formatPln } from '../utils/storage.ts';
import { Button, Card, Field, Input, MetaRow, SectionHeader } from './ui.tsx';

interface AdminModuleProps {
  companies: CompanyProfile[];
  workspaces: Record<string, CompanyWorkspaceData>;
  settings: PlatformSettings;
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onUpdateSettings: (next: PlatformSettings) => void;
  onToggleCompanyBlocked: (companyId: string) => void;
  onUpdateCompanyAiLimit: (companyId: string, limit: number) => void;
}

export function AdminModule({
  companies,
  workspaces,
  settings,
  adminToken,
  onSetAdminToken,
  onUpdateSettings,
  onToggleCompanyBlocked,
  onUpdateCompanyAiLimit,
}: AdminModuleProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [verifiedAiStatus, setVerifiedAiStatus] = useState<ApiAiStatus | null>(null);

  useEffect(() => {
    let active = true;
    async function check() {
      setStatusLoading(true);
      try {
        const st = await fetchAdminStatus(adminToken);
        if (!active) return;
        setEnvConfigured(st.envConfigured);
        setClaimed(st.claimed);
        setAuthenticated(st.authenticated);
        if (st.authenticated && adminToken) {
          const verified = await verifyAdminSession(adminToken);
          if (active) setVerifiedAiStatus(verified.aiStatus);
        }
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setStatusLoading(false);
      }
    }
    check();
    return () => {
      active = false;
    };
  }, [adminToken]);

  async function handleBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (password.length < 8) {
      setAuthError('Hasło administratora musi mieć co najmniej 8 znaków.');
      return;
    }
    if (password !== passwordConfirm) {
      setAuthError('Hasła nie są identyczne.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const token = await bootstrapAdminPassword(password);
      setPassword('');
      setPasswordConfirm('');
      onSetAdminToken(token);
      setClaimed(true);
      setAuthenticated(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Nie udało się zapisać hasła.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const token = await loginAdmin(password);
      setPassword('');
      onSetAdminToken(token);
      setAuthenticated(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Nieprawidłowe hasło.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await logoutAdmin(adminToken);
    onSetAdminToken(null);
    setAuthenticated(false);
  }

  if (statusLoading) {
    return (
      <div className="space-y-6">
        <SectionHeader title="Panel administratora" description="Weryfikowanie sesji po stronie serwera…" />
        <Card className="p-8 text-[14px] text-[#646872]">Ładowanie zabezpieczeń…</Card>
      </div>
    );
  }

  if (!authenticated) {
    const needsBootstrap = !envConfigured && !claimed;

    return (
      <div className="space-y-6 max-w-lg">
        <SectionHeader
          title="Panel administratora"
          description="Chroniony dostęp serwerowy (scrypt + token sesji Bearer przechowywany wyłącznie w pamięci)."
        />

        <Card className="p-6 space-y-5">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#17181C] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-[16px] font-semibold text-[#17181C]">
                {needsBootstrap ? 'Pierwsze uruchomienie — utwórz hasło administratora' : 'Logowanie administratora'}
              </h2>
              <p className="text-[13px] text-[#646872] mt-1">
                {needsBootstrap
                  ? 'Zmienna środowiskowa ADMIN_PASSCODE nie została jeszcze ustawiona. Utwórz bezpieczne hasło dla tej sesji serwera lub skonfiguruj ADMIN_PASSCODE w Settings > Secrets przed udostępnieniem.'
                  : 'Wprowadź hasło administratora, aby uzyskać dostęp do zarządzania firmami, subskrypcjami, limitami AI i logami platformy.'}
              </p>
            </div>
          </div>

          <form onSubmit={needsBootstrap ? handleBootstrap : handleLogin} className="space-y-4">
            <Field label={needsBootstrap ? 'Nowe hasło administratora (min. 8 znaków)' : 'Hasło administratora'}>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={needsBootstrap ? 'new-password' : 'current-password'}
              />
            </Field>
            {needsBootstrap && (
              <Field label="Powtórz hasło">
                <Input
                  type="password"
                  required
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </Field>
            )}
            {authError && (
              <p className="text-[13px] text-[#B91C1C]" role="alert">{authError}</p>
            )}
            <Button type="submit" disabled={authSubmitting}>
              {authSubmitting
                ? 'Weryfikacja…'
                : needsBootstrap
                  ? 'Zapisz hasło i otwórz panel'
                  : 'Zaloguj się'}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  const totalAiRequests = companies.reduce((sum, c) => sum + c.aiRequestsUsed, 0);
  const activeCompanies = companies.filter((c) => !c.blocked).length;
  const allAuditLogs = Object.entries(workspaces)
    .flatMap(([companyId, ws]) => {
      const cmp = companies.find((c) => c.id === companyId);
      return ws.auditLogs.map((log) => ({ ...log, companyName: cmp?.name ?? companyId }));
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Panel administratora platformy"
        description="Zarządzanie firmami, subskrypcjami, limitami AI, konfiguracją cenową, globalnym zatrzymaniem awaryjnym oraz logami."
        actions={
          <>
            <Button
              variant={settings.globalAiEmergencyStop ? 'primary' : 'danger'}
              size="sm"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  globalAiEmergencyStop: !settings.globalAiEmergencyStop,
                })
              }
            >
              <ShieldAlert className="w-4 h-4" />
              {settings.globalAiEmergencyStop ? 'Wznów AI globalnie' : 'Globalny STOP AI'}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4" />
              Wyloguj
            </Button>
          </>
        }
      />

      {/* Platform KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Zarejestrowane firmy</p>
          <p className="mt-2 font-mono tabular-nums text-[24px] font-semibold text-[#17181C]">
            {companies.length}
          </p>
          <p className="text-[12px] text-[#646872] mt-1">Aktywne: {activeCompanies}</p>
        </Card>
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Miejsca założycielskie</p>
          <p className="mt-2 font-mono tabular-nums text-[24px] font-semibold text-[#17181C]">
            {Math.min(settings.founderLimit, companies.length)}/{settings.founderLimit}
          </p>
          <p className="text-[12px] text-[#646872] mt-1">{formatPln(settings.founderPricePln)} / mies.</p>
        </Card>
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Łączne zużycie AI</p>
          <p className="mt-2 font-mono tabular-nums text-[24px] font-semibold text-[#17181C]">
            {totalAiRequests}
          </p>
          <p className="text-[12px] text-[#646872] mt-1">
            Dostawca: {verifiedAiStatus?.activeProvider ?? '—'}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Globalny stan AI</p>
          <p
            className={`mt-2 text-[20px] font-semibold ${
              settings.globalAiEmergencyStop ? 'text-[#B91C1C]' : 'text-[#17181C]'
            }`}
          >
            {settings.globalAiEmergencyStop ? 'Zatrzymane' : 'Dozwolone'}
          </p>
        </Card>
      </div>

      {/* Pricing & system configuration */}
      <Card className="p-6 space-y-4">
        <h2 className="text-[16px] font-semibold text-[#17181C]">Konfiguracja planów i limitów</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Field label="Limit firm założycielskich">
            <Input
              type="number"
              min={1}
              value={settings.founderLimit}
              onChange={(e) =>
                onUpdateSettings({ ...settings, founderLimit: Math.max(1, Number(e.target.value) || 20) })
              }
            />
          </Field>
          <Field label="Cena założycielska (zł)">
            <Input
              type="number"
              step="0.01"
              value={settings.founderPricePln}
              onChange={(e) =>
                onUpdateSettings({ ...settings, founderPricePln: Number(e.target.value) || 49.99 })
              }
            />
          </Field>
          <Field label="Cena standardowa (zł)">
            <Input
              type="number"
              step="0.01"
              value={settings.standardPricePln}
              onChange={(e) =>
                onUpdateSettings({ ...settings, standardPricePln: Number(e.target.value) || 129.99 })
              }
            />
          </Field>
          <Field label="Domyślny limit AI / mies.">
            <Input
              type="number"
              min={10}
              value={settings.defaultAiMonthlyLimit}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultAiMonthlyLimit: Math.max(10, Number(e.target.value) || 500),
                })
              }
            />
          </Field>
        </div>
      </Card>

      {/* Companies management */}
      <Card className="p-6 space-y-4">
        <h2 className="text-[16px] font-semibold text-[#17181C]">Zarządzanie firmami</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E6EA] text-[12px] text-[#646872]">
                <th className="py-2.5 pr-4 font-medium">Firma / właściciel</th>
                <th className="py-2.5 pr-4 font-medium">Plan</th>
                <th className="py-2.5 pr-4 font-medium">Wykorzystanie AI</th>
                <th className="py-2.5 pr-4 font-medium">Limit AI</th>
                <th className="py-2.5 pr-4 font-medium">Status</th>
                <th className="py-2.5 text-right font-medium">Akcja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EA] text-[13px]">
              {companies.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-[#17181C]">{c.name}</p>
                    <MetaRow items={[c.ownerName, c.ownerEmail]} />
                  </td>
                  <td className="py-3 pr-4 text-[#4A4F5A]">
                    {c.planTier === 'founder' ? 'Założycielski' : 'Standard'} · {formatPln(c.planPricePln)}
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums text-[#17181C]">
                    {c.aiRequestsUsed}
                  </td>
                  <td className="py-3 pr-4">
                    <Input
                      type="number"
                      min={0}
                      value={c.aiMonthlyLimit}
                      onChange={(e) => onUpdateCompanyAiLimit(c.id, Math.max(0, Number(e.target.value) || 0))}
                      className="w-24 py-1 text-[12px]"
                    />
                  </td>
                  <td className={`py-3 pr-4 font-medium ${c.blocked ? 'text-[#B91C1C]' : 'text-[#17181C]'}`}>
                    {c.blocked ? 'Zablokowana' : 'Aktywna'}
                  </td>
                  <td className="py-3 text-right">
                    <Button
                      size="sm"
                      variant={c.blocked ? 'secondary' : 'danger'}
                      onClick={() => onToggleCompanyBlocked(c.id)}
                    >
                      {c.blocked ? 'Odblokuj' : 'Zablokuj'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Integrations status & Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-3">
          <h2 className="text-[16px] font-semibold text-[#17181C]">Integracje systemowe</h2>
          <div className="divide-y divide-[#E4E6EA] text-[13px] max-h-72 overflow-y-auto scrollbar-thin">
            {EXTERNAL_INTEGRATIONS.map((int) => (
              <div key={int.name} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#17181C] font-medium">{int.name}</span>
                <span className="text-[#646872]">{int.status}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-[16px] font-semibold text-[#17181C]">Logi platformy</h2>
          <div className="divide-y divide-[#E4E6EA] text-[12px] max-h-72 overflow-y-auto scrollbar-thin">
            {allAuditLogs.length === 0 ? (
              <p className="py-4 text-[#646872]">Brak logów.</p>
            ) : (
              allAuditLogs.map((log) => (
                <div key={log.id} className="py-2.5">
                  <p className="text-[#17181C] font-medium">{log.action}</p>
                  <MetaRow items={[log.companyName, log.actor, formatDateTime(log.createdAt)]} />
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

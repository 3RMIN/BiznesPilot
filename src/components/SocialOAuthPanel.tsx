import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, Unlink } from 'lucide-react';
import {
  disconnectOAuthProvider,
  selectGoogleActiveLocation,
  selectMetaActivePage,
  startOAuthPopupUrl,
  type OAuthConnectionsResponse,
} from '../utils/api.ts';
import { Button, Select } from './ui.tsx';

interface SocialOAuthPanelProps {
  data: OAuthConnectionsResponse | null;
  onRefresh: (next?: OAuthConnectionsResponse) => void;
}

type ProviderKey = 'meta' | 'tiktok' | 'google';

export function SocialOAuthPanel({ data, onRefresh }: SocialOAuthPanelProps) {
  const [connecting, setConnecting] = useState<ProviderKey | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedUri, setCopiedUri] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(null);
        setError('');
        setSuccess(`Połączono konto ${event.data.provider || ''}. Możesz teraz publikować na swoim profilu.`);
        onRefresh();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(null);
        setSuccess('');
        setError(event.data.error || 'Autoryzacja nie powiodła się.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onRefresh]);

  async function handleConnect(provider: ProviderKey) {
    setError('');
    setSuccess('');
    setConnecting(provider);
    try {
      const url = await startOAuthPopupUrl(provider);
      const popup = window.open(url, 'bp_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setConnecting(null);
        setError('Przeglądarka zablokowała wyskakujące okno. Zezwól na pop-upy dla tej strony i kliknij ponownie.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(null);
        onRefresh();
      }, 500);
    } catch (err) {
      setConnecting(null);
      setError(err instanceof Error ? err.message : 'Nie udało się otworzyć okna logowania.');
    }
  }

  async function handleDisconnect(provider: 'meta' | 'tiktok' | 'google_business') {
    setError('');
    setSuccess('');
    try {
      const next = await disconnectOAuthProvider(provider);
      onRefresh(next);
      setSuccess('Odłączono wybrane konto.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się odłączyć konta.');
    }
  }

  async function handleSelectMetaPage(pageId: string) {
    setError('');
    try {
      const next = await selectMetaActivePage(pageId);
      onRefresh(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się zmienić strony.');
    }
  }

  async function handleSelectGoogleLocation(locationName: string) {
    setError('');
    try {
      const next = await selectGoogleActiveLocation(locationName);
      onRefresh(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się zmienić wizytówki.');
    }
  }

  async function copyUri(uri: string) {
    try {
      await navigator.clipboard.writeText(uri);
      setCopiedUri(uri);
      window.setTimeout(() => setCopiedUri(null), 1800);
    } catch {
      // Ignore clipboard denials
    }
  }

  const meta = data?.connections.meta;
  const tiktok = data?.connections.tiktok;
  const gbp = data?.connections.google_business;

  const callbackList = [
    {
      label: 'Meta (Facebook i Instagram)',
      uri: `${window.location.origin}/auth/callback/meta`,
      env: 'META_APP_ID, META_APP_SECRET',
      ready: Boolean(data?.appReady.meta),
    },
    {
      label: 'TikTok',
      uri: `${window.location.origin}/auth/callback/tiktok`,
      env: 'TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET',
      ready: Boolean(data?.appReady.tiktok),
    },
    {
      label: 'Google Business Profile',
      uri: `${window.location.origin}/auth/callback/google`,
      env: 'GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET',
      ready: Boolean(data?.appReady.google_business),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-[15px] font-semibold text-[#17181C]">
          Twoje własne profile społecznościowe
        </h2>
        <p className="text-[13px] text-[#646872]">
          Każdy użytkownik łączy swój własny fanpage na Facebooku, Instagrama Business, TikToka oraz
          wizytówkę Google jednym kliknięciem — posty trafiają wyłącznie na Twoje profile.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[12px] text-[#991B1B]">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 rounded-lg bg-white border border-[#BBF7D0] text-[12px] text-[#166534]">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Meta */}
        <div className="p-4 rounded-lg bg-white border border-[#E4E6EA] flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#17181C]">Facebook i Instagram</p>
              <span
                className={`text-[12px] font-medium ${
                  meta ? 'text-[#15803D]' : 'text-[#646872]'
                }`}
              >
                {meta ? 'Połączono' : 'Niepołączono'}
              </span>
            </div>
            {meta ? (
              <div className="space-y-2 pt-1">
                <p className="text-[12px] text-[#4A4F5A]">
                  Fanpage: <strong className="text-[#17181C]">{meta.accountLabel}</strong>
                </p>
                <p className="text-[12px] text-[#4A4F5A]">
                  Instagram:{' '}
                  <strong className="text-[#17181C]">
                    {meta.igConnected
                      ? meta.igUsername
                        ? `@${meta.igUsername}`
                        : 'Połączono'
                      : 'Brak powiązanego IG Business'}
                  </strong>
                </p>
                {meta.pages.length > 1 && (
                  <Select
                    value={meta.activePageId}
                    onChange={(e) => void handleSelectMetaPage(e.target.value)}
                    className="py-1.5 text-[12px]"
                  >
                    {meta.pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.igUsername ? `(@${p.igUsername})` : ''}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            ) : (
              <p className="text-[12px] text-[#646872]">
                Zaloguj się przez Meta i wybierz swój fanpage (oraz powiązanego Instagrama).
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-[#E4E6EA]">
            <Button
              size="sm"
              variant={meta ? 'secondary' : 'primary'}
              onClick={() => void handleConnect('meta')}
              disabled={connecting === 'meta'}
              className="flex-1"
            >
              <Link2 className="w-3.5 h-3.5" />
              {connecting === 'meta' ? 'Łączenie…' : meta ? 'Zmień konto' : 'Połącz Meta'}
            </Button>
            {meta && (
              <button
                type="button"
                onClick={() => void handleDisconnect('meta')}
                aria-label="Odłącz Facebook i Instagram"
                className="p-2 rounded-lg text-[#646872] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Unlink className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* TikTok */}
        <div className="p-4 rounded-lg bg-white border border-[#E4E6EA] flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#17181C]">TikTok</p>
              <span
                className={`text-[12px] font-medium ${
                  tiktok ? 'text-[#15803D]' : 'text-[#646872]'
                }`}
              >
                {tiktok ? 'Połączono' : 'Niepołączono'}
              </span>
            </div>
            {tiktok ? (
              <p className="text-[12px] text-[#4A4F5A] pt-1">
                Konto: <strong className="text-[#17181C]">{tiktok.accountLabel}</strong>
              </p>
            ) : (
              <p className="text-[12px] text-[#646872]">
                Autoryzuj swój profil TikTok przez Login Kit, aby wysyłać publikacje bezpośrednio.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-[#E4E6EA]">
            <Button
              size="sm"
              variant={tiktok ? 'secondary' : 'primary'}
              onClick={() => void handleConnect('tiktok')}
              disabled={connecting === 'tiktok'}
              className="flex-1"
            >
              <Link2 className="w-3.5 h-3.5" />
              {connecting === 'tiktok' ? 'Łączenie…' : tiktok ? 'Zmień konto' : 'Połącz TikTok'}
            </Button>
            {tiktok && (
              <button
                type="button"
                onClick={() => void handleDisconnect('tiktok')}
                aria-label="Odłącz TikTok"
                className="p-2 rounded-lg text-[#646872] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Unlink className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Google Business Profile */}
        <div className="p-4 rounded-lg bg-white border border-[#E4E6EA] flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#17181C]">Wizytówka Google</p>
              <span
                className={`text-[12px] font-medium ${
                  gbp ? 'text-[#15803D]' : 'text-[#646872]'
                }`}
              >
                {gbp ? 'Połączono' : 'Niepołączono'}
              </span>
            </div>
            {gbp ? (
              <div className="space-y-2 pt-1">
                <p className="text-[12px] text-[#4A4F5A]">
                  Profil: <strong className="text-[#17181C]">{gbp.accountLabel}</strong>
                </p>
                {gbp.locations.length > 1 && (
                  <Select
                    value={gbp.activeLocationName}
                    onChange={(e) => void handleSelectGoogleLocation(e.target.value)}
                    className="py-1.5 text-[12px]"
                  >
                    {gbp.locations.map((l) => (
                      <option key={l.name} value={l.name}>
                        {l.title}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            ) : (
              <p className="text-[12px] text-[#646872]">
                Połącz konto Google, aby dodawać aktualności bezpośrednio do swojej wizytówki.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-[#E4E6EA]">
            <Button
              size="sm"
              variant={gbp ? 'secondary' : 'primary'}
              onClick={() => void handleConnect('google')}
              disabled={connecting === 'google'}
              className="flex-1"
            >
              <Link2 className="w-3.5 h-3.5" />
              {connecting === 'google' ? 'Łączenie…' : gbp ? 'Zmień konto' : 'Połącz Google'}
            </Button>
            {gbp && (
              <button
                type="button"
                onClick={() => void handleDisconnect('google_business')}
                aria-label="Odłącz Google Business"
                className="p-2 rounded-lg text-[#646872] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Unlink className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible setup reference for platform owner */}
      <details className="rounded-lg border border-[#E4E6EA] bg-[#F6F7F8] p-3.5 text-[12px] text-[#4A4F5A]">
        <summary className="font-medium text-[#17181C] cursor-pointer select-none">
          Ustawienia dla właściciela platformy (adresy powrotne OAuth i status aplikacji)
        </summary>
        <div className="mt-3 space-y-2.5">
          {callbackList.map((item) => (
            <div
              key={item.uri}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-md bg-white border border-[#E4E6EA]"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium text-[#17181C]">
                  {item.label}{' '}
                  <span className={item.ready ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                    ({item.ready ? 'aplikacja skonfigurowana' : `brak: ${item.env}`})
                  </span>
                </p>
                <p className="font-mono text-[11px] text-[#646872] break-all">{item.uri}</p>
              </div>
              <button
                type="button"
                onClick={() => void copyUri(item.uri)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D4D7DD] text-[11px] font-medium text-[#17181C] hover:bg-[#F6F7F8] shrink-0 cursor-pointer"
              >
                {copiedUri === item.uri ? (
                  <>
                    <Check className="w-3 h-3" />
                    Skopiowano
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Kopiuj URL
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

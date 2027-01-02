import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Link2,
  Loader2,
  Share2,
  UserPlus,
} from 'lucide-react';
import QRCode from 'qrcode';
import { api } from '../../lib/api';
import type { CreateInvitationResult, InvitationRole } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';

export interface InviteMemberModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

const EXPIRY_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 1, label: '1 día' },
  { value: 7, label: '7 días' },
  { value: 14, label: '14 días' },
  { value: 30, label: '30 días' },
];

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function InviteMemberModal({
  open,
  onClose,
  onCreated,
}: InviteMemberModalProps) {
  const [role, setRole] = useState<InvitationRole>('member');
  const [invitedEmail, setInvitedEmail] = useState('');
  const [expiresInDays, setExpiresInDays] = useState<number>(7);
  const [maxUses, setMaxUses] = useState<string>('1');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState<CreateInvitationResult | null>(null);
  const [inviteUrl, setInviteUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setRole('member');
      setInvitedEmail('');
      setExpiresInDays(7);
      setMaxUses('1');
      setSubmitting(false);
      setError(null);
      setResult(null);
      setInviteUrl('');
      setQrDataUrl(null);
      setCopied(false);
    }
  }, [open]);

  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const parsedMaxUses = Number(maxUses);
    if (
      !Number.isInteger(parsedMaxUses) ||
      parsedMaxUses < 1 ||
      parsedMaxUses > 20
    ) {
      setError('Los usos máximos deben ser un número entero entre 1 y 20.');
      return;
    }

    const trimmedEmail = invitedEmail.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Ingresá un email válido o dejalo vacío para crear un enlace abierto.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createInvitation({
        role,
        invitedEmail: trimmedEmail || null,
        expiresInDays,
        maxUses: parsedMaxUses,
      });

      const fullUrl = `${window.location.origin}${created.invitePath}`;
      let safeQrUrl: string | null = null;
      try {
        const svg = await QRCode.toString(fullUrl, {
          type: 'svg',
          margin: 2,
          width: 220,
        });
        safeQrUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
      } catch {
        safeQrUrl = null;
      }

      setResult(created);
      setInviteUrl(fullUrl);
      setQrDataUrl(safeQrUrl);
      onCreated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar la invitación.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleShare = async () => {
    if (!canShare || !inviteUrl) return;
    try {
      await navigator.share({
        title: 'Invitación a Finanzas Familiares',
        text: 'Te invito a unirte a nuestro hogar en Finanzas Familiares.',
        url: inviteUrl,
      });
    } catch {
      // User cancelled share sheet or browser rejected
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={result ? 'Invitación generada' : 'Invitar miembro al hogar'}
      size="md"
    >
      {!result ? (
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="space-y-4"
          noValidate
        >
          {error && <ErrorAlert message={error} />}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FormField htmlFor="invite-role" label="Rol en el hogar">
              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value as InvitationRole)}
                disabled={submitting}
                className={inputClass}
              >
                <option value="member">Miembro</option>
                <option value="admin">Administrador</option>
              </select>
            </FormField>

            <FormField htmlFor="invite-expiry" label="Expiración">
              <select
                id="invite-expiry"
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(Number(e.target.value))}
                disabled={submitting}
                className={inputClass}
              >
                {EXPIRY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              htmlFor="invite-email"
              label="Email (opcional)"
              className="sm:col-span-2"
            >
              <input
                id="invite-email"
                type="email"
                value={invitedEmail}
                onChange={(e) => setInvitedEmail(e.target.value)}
                disabled={submitting}
                placeholder="Dejar vacío para enlace abierto"
                className={inputClass}
              />
            </FormField>

            <FormField htmlFor="invite-max-uses" label="Usos máximos (1 a 20)">
              <input
                id="invite-max-uses"
                type="number"
                min={1}
                max={20}
                step={1}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                disabled={submitting}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>{submitting ? 'Generando...' : 'Generar enlace'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-900/20 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Por seguridad, el enlace y el QR solo se muestran una vez. Guardalo o compartilo ahora.
            </span>
          </div>

          {qrDataUrl && (
            <div className="flex justify-center">
              <img
                src={qrDataUrl}
                alt="Código QR de invitación"
                width={220}
                height={220}
                className="h-[220px] w-[220px] rounded-xl border border-gray-200 bg-white p-1.5 shadow-sm"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="generated-invite-url"
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Enlace de invitación</span>
            </label>
            <input
              id="generated-invite-url"
              type="text"
              readOnly
              value={inviteUrl}
              onFocus={(e) => e.currentTarget.select()}
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void handleCopy();
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              {copied ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? '¡Copiado!' : 'Copiar enlace'}</span>
            </button>

            {canShare && (
              <button
                type="button"
                onClick={() => {
                  void handleShare();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600"
              >
                <Share2 className="h-4 w-4" />
                <span>Compartir</span>
              </button>
            )}
          </div>

          <div className="flex justify-end border-t border-gray-100 pt-3 dark:border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
            >
              Listo
            </button>
          </div>
        </div>
      )}
    </DrawerModal>
  );
}

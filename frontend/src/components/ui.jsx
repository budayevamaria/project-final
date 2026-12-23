import { useCallback, useEffect, useRef, useState } from 'react';
import { Users } from 'lucide-react';
import { apiUrl, get } from '../lib/api';
import { t } from '../lib/i18n';

/**
 * Address to show a server photo (/api/users/…/avatar) from: undefined while it loads, null if there is none.
 * The Android app's page is https://localhost and its WebView blocks http images there, though it lets
 * requests through, so in that case the photo is fetched and shown from memory.
 */
export function usePhoto(src) {
  const url = apiUrl(src);
  const viaFetch = Boolean(url) && window.location.protocol === 'https:' && url.startsWith('http:');
  const [loaded, setLoaded] = useState(undefined);
  useEffect(() => {
    if (!viaFetch) return undefined;
    let cancelled = false;
    let objectUrl = null;
    setLoaded(undefined);
    fetch(url)
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setLoaded(objectUrl);
      })
      .catch(() => !cancelled && setLoaded(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, viaFetch]);
  if (!url) return null;
  return viaFetch ? loaded : url;
}

/** A server photo as an <img>; shows the fallback while it loads or when there is none. */
export function Photo({ src, alt = '', fallback = null, ...rest }) {
  const shown = usePhoto(src);
  return shown ? <img src={shown} alt={alt} {...rest} /> : fallback;
}

/** Profile photo when there is one (src), otherwise coloured initials. */
export function Avatar({ name = '?', color = '#e0e3ed', size = 40, src = null }) {
  const [broken, setBroken] = useState(false);
  const shown = usePhoto(src);
  useEffect(() => setBroken(false), [src]);
  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  const photo = shown && !broken;
  return (
    <span
      className={`avatar${photo ? ' avatar-photo' : ''}`}
      style={{ width: size, height: size, background: color, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
    >
      {photo ? <img src={shown} alt="" onError={() => setBroken(true)} /> : initials}
    </span>
  );
}

/** Small round icons for people in drop-downs. */
export const PersonIcon = ({ person, size = 22 }) => (
  <Avatar name={person.name} color={person.avatarColor} src={person.avatarUrl} size={size} />
);
export const EveryoneIcon = ({ size = 22 }) => (
  <span className="assignee-everyone" style={{ width: size, height: size }} aria-hidden="true">
    <Users size={Math.round(size * 0.55)} />
  </span>
);
/** Family members as drop-down options. */
export const memberOptions = (members) => members.map((m) => ({ value: m.id, label: m.name, icon: <PersonIcon person={m} /> }));

/** Who a task is for: their avatar and first name, or "Everyone". */
export function AssigneeChip({ person, size = 24 }) {
  return (
    <span className="assignee-chip">
      {person ? (
        <Avatar name={person.name} color={person.avatarColor} src={person.avatarUrl} size={size} />
      ) : (
        <span className="assignee-everyone" style={{ width: size, height: size }} aria-hidden="true">
          <Users size={Math.round(size * 0.55)} />
        </span>
      )}
      {person ? person.name.split(' ')[0] : t('Everyone')}
    </span>
  );
}

/** An on/off setting: a switch with its text. */
export function Switch({ checked, onChange, children, disabled }) {
  return (
    <label className="hs-switch">
      <input type="checkbox" role="switch" className="hs-switch-input" checked={checked} disabled={disabled}
        onChange={(e) => onChange(e.target.checked)} />
      <span className="hs-switch-track" aria-hidden="true" />
      <span>{children}</span>
    </label>
  );
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="field">
      {label && <span className="label">{label}</span>}
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="error-text">{error}</span>}
    </label>
  );
}

export function Loader({ label }) {
  return (
    <div className="loader" role="status">
      <div className="stack-sm" style={{ alignItems: 'center' }}>
        <div className="spinner" />
        <span className="small">{label ?? t('Loading…')}</span>
      </div>
    </div>
  );
}

export function ErrorBox({ error }) {
  if (!error) return null;
  return <div className="alert" role="alert">{error.message || String(error)}</div>;
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}

/** Fetch a GET endpoint; returns { data, error, loading, reload, setData }. */
export function useApi(path, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!path) return undefined;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    get(path, { signal: ctrl.signal })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ data: null, error, loading: false });
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick, ...deps]);

  const setData = useCallback((fn) => setState((s) => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), []);
  return { ...state, reload, setData };
}

let toastTimer;
export function useToast() {
  const [msg, setMsg] = useState(null);
  const show = useCallback((m) => {
    setMsg(m);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => setMsg(null), 2600);
  }, []);
  const node = msg ? <div className="toast" role="status">{msg}</div> : null;
  return [node, show];
}

/** Close a popover when clicking outside. */
export function useOutside(onOutside) {
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onOutside]);
  return ref;
}

export function Progress({ value, color = 'var(--olive)' }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

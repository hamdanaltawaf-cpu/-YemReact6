'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  CircleHelp,
  Clapperboard,
  Library,
  Layers3,
  LogIn,
  LogOut,
  Plus,
  Search,
  Send,
  Upload,
  X,
  Settings2,
  UserRound,
} from 'lucide-react';
import { Qusasa } from './Qusasa';
import { isGatewayPath } from '@/lib/chrome';
import type { SocialProvider } from '@/lib/social';
import { GlassNav } from './glass-nav/GlassNav';
import { useApp } from './AppProvider';
import { useContribution } from './ContributionProvider';

// The upload action, saved items and account controls are deliberately not primary tabs.
// (دفعة التنقل 1): «المحفوظات» أُزيلت من روابط الرأس — مستقرها قسمها داخل /account.
const primaryLinks = [
  { href: '/library', label: 'المكتبة', Icon: Library },
  { href: '/collections', label: 'المجموعات', Icon: Layers3 },
] as const;

function isCurrent(path: string, href: string) {
  if (href === '/library') return path === href || path.startsWith('/r/');
  return path === href || (href === '/collections' && path.startsWith('/collections/'));
}

function UploadQuickAction({ mobile = false }: { mobile?: boolean }) {
  return (
    <Link
      href="/contribute"
      className={mobile ? 'mobile-quick-action' : 'desktop-quick-action'}
      aria-label={mobile ? 'رفع رياكشن — تجربة محلية' : 'إرسال رياكشن'}
      title={mobile ? 'رفع رياكشن — تجربة محلية بدون نشر فعلي' : 'إرسال رياكشن'}
    >
      {mobile ? (
        <>
          <span className="mobile-upload-symbol" aria-hidden="true">
            <Plus size={27} strokeWidth={2.25} />
          </span>
          <span>رفع</span>
        </>
      ) : (
        <>
          <Upload size={17} strokeWidth={2.2} aria-hidden="true" />
          <span className="desktop-quick-action-label">إرسال رياكشن</span>
        </>
      )}
    </Link>
  );
}

/* دفعة 2: القائمة لم تعد تضمّن روابط OAuth — «تسجيل الدخول» يفتح صفحة /login
   الكاملة حيث يظهر Google فعّالًا وApple وMicrosoft «قيد التجهيز» كما هما. */
function AccountActions({ dismiss }: { dismiss: () => void }) {
  const app = useApp();
  const contribution = useContribution();
  const router = useRouter();
  const path = usePathname();

  async function signOut() {
    dismiss();
    if (app.user) {
      if (await app.logout()) {
        if (contribution.mockSignedIn) contribution.endMockSession();
        if (path === '/admin') router.replace('/library');
      }
    } else {
      contribution.endMockSession();
      app.toast('انتهت جلسة التجربة على هذا المتصفح.');
    }
  }

  return (
    <>
      <div className="account-popover-heading">
        {app.user ? (
          <div className="account-profile">
            <span className="account-profile-avatar" aria-hidden="true">
              {app.user.name.trim().slice(0, 1) || <UserRound size={18} />}
            </span>
            <div className="account-profile-copy">
              <strong>{app.user.name}</strong>
              <span className="account-profile-email" dir="ltr" title={app.user.email}>
                {app.user.email}
              </span>
            </div>
          </div>
        ) : (
          <div className="account-guest-heading">
            <UserRound size={22} aria-hidden="true" />
            <div>
              <strong>أنت زائر</strong>
              <p>
                سجّل لحفظ رياكشناتك
                <br />
                والوصول من أي جهاز
              </p>
            </div>
          </div>
        )}
        {app.user?.role === 'admin' && <span className="account-role-badge">ADMIN</span>}
      </div>
      <nav className="account-actions-list" aria-label="خيارات الحساب">
        {!app.user && (
          <Link href="/login" className="account-google-action" onClick={dismiss}>
            <LogIn size={19} aria-hidden="true" /> تسجيل الدخول
          </Link>
        )}
        {app.user?.role === 'admin' && (
          <Link href="/admin" className="account-studio-action" onClick={dismiss}>
            <Clapperboard size={19} aria-hidden="true" /> الاستوديو
          </Link>
        )}
        {/* زر الإعدادات يفتح صفحة /settings مباشرة هنا أيضًا (توجيه عام، لا نافذة) */}
        <Link href="/settings" onClick={dismiss}>
          <Settings2 size={19} aria-hidden="true" /> الإعدادات
        </Link>
        <Link href="/help" onClick={dismiss}>
          <CircleHelp size={19} aria-hidden="true" /> المساعدة
        </Link>
        {(app.user || contribution.mockSignedIn) && (
          <button type="button" className="account-signout" onClick={signOut}>
            <LogOut size={19} aria-hidden="true" />{' '}
            {app.user ? 'تسجيل الخروج' : 'إنهاء جلسة التجربة'}
          </button>
        )}
      </nav>
    </>
  );
}

export function Header({
  // دفعة 2: القائمة تكتفي بمدخل «تسجيل الدخول» لصفحة /login، فلا تُمرَّر المزوّدون
  // للقائمة بعد الآن. تبقى الخاصيتان في العقد العام حفاظًا على استدعاء التخطيط.
  googleAuthOrigin: _googleAuthOrigin = '',
  readyProviders: _readyProviders = [],
}: {
  googleAuthOrigin?: string;
  /** خدمات الدخول الجاهزة بالمفاتيح — يحدّدها الخادم حصرًا (لصفحة /login عبر التخطيط). */
  readyProviders?: readonly SocialProvider[];
}) {
  const path = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('q') || '';
  const app = useApp();
  const accountPage = path === '/account';
  const [accountPopover, setAccountPopover] = useState(false);
  const [searchFocus, setSearchFocus] = useState(false);
  const [query, setQuery] = useState('');
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const accountArea = useRef<HTMLDivElement>(null);
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const [accountSearchOpen, setAccountSearchOpen] = useState(false);
  const accountSearchButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  function closeAccountSearch() {
    setAccountSearchOpen(false);
    requestAnimationFrame(() => accountSearchButton.current?.focus());
  }
  useEffect(() => {
    if (!accountSearchOpen) return;
    const frame = requestAnimationFrame(() => searchInput.current?.focus());
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeAccountSearch();
    };
    window.addEventListener('keydown', escape);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', escape);
    };
  }, [accountSearchOpen]);

  useEffect(() => {
    setAccountPopover(false);
    setAccountSearchOpen(false);
    setSearchFocus(false);
    setHiddenOnScroll(false);
    setQuery(path === '/library' ? searchQuery : '');
  }, [path, searchQuery]);

  useEffect(() => {
    if (!accountPopover) return;
    const frame = requestAnimationFrame(() =>
      popover.current?.querySelector<HTMLElement>('button, a')?.focus(),
    );
    const outside = (event: PointerEvent) => {
      if (!accountArea.current?.contains(event.target as Node)) setAccountPopover(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountPopover(false);
        accountTrigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [accountPopover]);

  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 1024px)');
    const closeOnResize = () => {
      setAccountPopover(false);
      setSearchFocus(false);
      setHiddenOnScroll(false);
    };
    breakpoint.addEventListener('change', closeOnResize);
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.key !== '/' ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement).tagName) ||
        document.querySelector('dialog[open]')
      )
        return;
      // الاختصار يستهدف حقل البحث الموجود فقط: بلا حقل (مثل بوّابة الدخول) لا يبتلع المفتاح.
      const field = document.querySelector<HTMLInputElement>('#library-search');
      if (path === '/account' && !breakpoint.matches) setAccountSearchOpen(true);
      if (!field) return;
      event.preventDefault();
      if (breakpoint.matches) {
        field.focus();
      } else {
        // حقل واحد داخل الهيدر على الجوال: نُظهر الهيدر إن كان مخفيًا ثم نركّز فيه.
        setHiddenOnScroll(false);
        requestAnimationFrame(() => field.focus());
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => {
      breakpoint.removeEventListener('change', closeOnResize);
      window.removeEventListener('keydown', shortcut);
    };
  }, [path]);

  useEffect(() => {
    let previous = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        if (
          !window.matchMedia('(max-width: 1023px)').matches ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
          app.reduced ||
          searchFocus ||
          document.querySelector('.site-header')?.contains(document.activeElement) ||
          document.querySelector('dialog[open]')
        ) {
          previous = y;
          setHiddenOnScroll(false);
          return;
        }
        if (y < 80) {
          previous = y;
          setHiddenOnScroll(false);
        } else if (Math.abs(y - previous) > 24) {
          setHiddenOnScroll(y > previous);
          previous = y;
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [app.reduced, searchFocus]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    router.push(term ? `/library?q=${encodeURIComponent(term)}` : '/library');
  }

  /* تبويب «الحساب» في الشريط الزجاجي (هاتف <640px فقط — الشريط مخفي فوق ذلك):
     صفحة /account الكاملة دائمًا، بلا ورقة ولا قائمة سفلية. */
  function openAccountPage() {
    setHiddenOnScroll(false);
    router.push('/account');
  }

  // سطح بوّابة الدخول قائم بذاته: يُخفى رأس الموقع كاملًا (الشعار والبحث والتنقّل وزرّ الحساب)
  // والشريط السفلي داخل العود نفسه. الحارس بعد الـhooks حتى يبقى ترتيبها ثابتًا بين العروض.
  if (isGatewayPath(path)) return null;

  return (
    <>
      <a className="skip-link" href="#main">
        انتقل إلى المحتوى
      </a>
      <header
        className={`site-header${hiddenOnScroll ? ' header-hidden' : ''}`}
        inert={hiddenOnScroll}
        aria-hidden={hiddenOnScroll ? true : undefined}
      >
        <div
          className={`container header-row${path === '/library' ? ' header-row-library' : ''}${accountPage ? ' header-row-account' : ''}${accountPage && accountSearchOpen ? ' account-search-open' : ''}`}
        >
          <Link href="/library" className="brand" aria-label="يمن رياكت. YEMREACT — المكتبة">
            <Qusasa size={38} />
            <span>
              <b>
                يمن رياكت<span className="brand-dot">.</span>
              </b>
            </span>
          </Link>

          <nav className="desktop-nav" aria-label="التنقل الرئيسي">
            {primaryLinks.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={isCurrent(path, href) ? 'page' : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>

          {accountPage && (
            <button
              ref={accountSearchButton}
              type="button"
              className="account-search-trigger"
              aria-label="فتح البحث"
              title="فتح البحث"
              aria-controls="account-header-search"
              aria-expanded={accountSearchOpen}
              onClick={() => {
                setHiddenOnScroll(false);
                setAccountSearchOpen(true);
              }}
            >
              <Search size={20} aria-hidden="true" />
            </button>
          )}

          <form
            id={accountPage ? 'account-header-search' : undefined}
            className="library-search"
            role="search"
            aria-label="بحث في المكتبة"
            onSubmit={submitSearch}
          >
            <label className="sr-only" htmlFor="library-search">
              ابحث عن رياكشن
            </label>
            <Search size={19} aria-hidden="true" />
            <input
              ref={searchInput}
              id="library-search"
              type="search"
              name="q"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => setSearchFocus(true)}
              onBlur={() => setSearchFocus(false)}
              placeholder="ابحث عن رياكشن..."
              autoComplete="off"
            />
            <button type="submit" aria-label="تنفيذ البحث" title="ابحث عن رياكشن">
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
            {accountPage && (
              <button
                type="button"
                className="account-search-close"
                aria-label="إغلاق البحث"
                onClick={closeAccountSearch}
              >
                <X size={19} aria-hidden="true" />
              </button>
            )}
          </form>

          {!accountPage && <UploadQuickAction mobile />}

          <div className="header-actions">
            <div className="header-desktop-publish">
              <UploadQuickAction />
            </div>
            {accountPage && (
              <nav className="account-header-tools" aria-label="أدوات الحساب">
                <Link
                  href="/contribute"
                  className="account-header-action account-submit-link"
                  aria-label="إرسال رياكشن"
                  title="إرسال رياكشن"
                >
                  <Send size={20} aria-hidden="true" />
                </Link>
                <Link
                  href="/settings"
                  className="account-header-action account-settings-link"
                  aria-label="الإعدادات"
                  title="الإعدادات"
                >
                  <Settings2 size={20} aria-hidden="true" />
                </Link>
              </nav>
            )}
            <div
              className="header-account"
              ref={accountArea}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setAccountPopover(false);
              }}
            >
              {/* دفعة 2: الصورة ودتها صفحة /account مباشرة، والسهم المجاور عنصر
                  مستقل يفتح قائمة الحساب (حاسوب ≥1024px — يظهر بـCSS وحدها) */}
              <Link href="/account" className="account-avatar" aria-label="فتح صفحة الحساب">
                {app.user ? (
                  <span aria-hidden="true">{app.user.name.slice(0, 1)}</span>
                ) : (
                  <UserRound size={20} aria-hidden="true" />
                )}
              </Link>
              <button
                ref={accountTrigger}
                type="button"
                className="account-menu-trigger"
                aria-label="فتح قائمة الحساب"
                aria-haspopup="dialog"
                aria-expanded={accountPopover}
                aria-controls={accountPopover ? 'desktop-account-popover' : undefined}
                onClick={() => setAccountPopover((open) => !open)}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {accountPopover && (
                <div
                  ref={popover}
                  className="account-popover"
                  id="desktop-account-popover"
                  role="dialog"
                  aria-label="قائمة الحساب"
                >
                  <AccountActions dismiss={() => setAccountPopover(false)} />
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* الشريط الزجاجي العائم (هاتف): المكتبة والمجموعات روابط، و«الحساب» يفتح صفحة الحساب */}
      <GlassNav onSelect={(key) => key === 'account' && openAccountPage()} />
    </>
  );
}

import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, CircleHelp,
  ImagePlus, LayoutDashboard, LogOut, Package, Pencil, Plus, Search, Trash2,
  Upload, X,
} from 'lucide-react';
import {
  getGetAdminCategoriesQueryKey, getGetAdminDashboardQueryKey,
  getGetAdminProductQueryKey, getGetAdminProductsQueryKey,
  getGetAdminSessionQueryKey, getGetCatalogQueryKey, getGetProductDetailsQueryKey,
  useCreateAdminCategory, useCreateAdminProduct, useCreateAdminUpload,
  useDeleteAdminCategory, useDeleteAdminProduct, useGetAdminCategories,
  useGetAdminDashboard, useGetAdminProduct, useGetAdminProducts,
  useGetAdminSession, useGetCatalog, useGetProductDetails, useLoginAdmin,
  useLogoutAdmin, useUpdateAdminCategory, useUpdateAdminProduct,
} from '@workspace/api-client-react';
import type { Category, Product, ProductImage } from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();
const heroImage = '/images/products/bowl-rudrant-bhel-front-2.webp';
const storyImage = '/images/products/bowl-masala-gathiya-1.webp';
const whatsappNumber = (import.meta.env.VITE_RUDRANT_WHATSAPP_NUMBER as string | undefined) || '919265179592';
const publicSiteUrl = ((import.meta.env.VITE_SITE_URL as string | undefined) || 'https://rudrantnamkeen.com').replace(/\/+$/, '');
const categoryArtwork: Record<string, { src: string; alt: string }> = {
  gathiya: { src: '/images/categories/gathiya.webp', alt: 'A bowl of Bhavnagari Gathiya' },
  sev: { src: '/images/categories/sev.webp', alt: 'A bowl of Fudina Sev' },
  'mixes-bhel': { src: '/images/categories/mixes-bhel.webp', alt: 'A bowl of Rudrant Bhel Mix' },
  chewda: { src: '/images/categories/chewda.webp', alt: 'A bowl of Diet Chevda' },
  'dal-kathol': { src: '/images/categories/dal-kathol.webp', alt: 'A bowl of Kathol Mix' },
  'traditional-snacks': { src: '/images/categories/traditional-snacks.webp', alt: 'A bowl of Fulwadi' },
};

function useDocumentMeta(title: string, description: string, path: string, noIndex = false, imagePath?: string) {
  useEffect(() => {
    document.title = title;
    const canonicalUrl = `${publicSiteUrl}${path}`;
    const socialImage = imagePath?.startsWith('https://')
      ? imagePath
      : `${publicSiteUrl}${imagePath || heroImage}`;
    const updateMeta = (selector: string, attribute: 'name' | 'property', key: string, value: string) => {
      let element = document.head.querySelector<HTMLMetaElement>(selector);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      element.content = value;
    };
    updateMeta('meta[name="description"]', 'name', 'description', description);
    updateMeta('meta[name="robots"]', 'name', 'robots', noIndex ? 'noindex,nofollow' : 'index,follow');
    updateMeta('meta[property="og:title"]', 'property', 'og:title', title);
    updateMeta('meta[property="og:description"]', 'property', 'og:description', description);
    updateMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    updateMeta('meta[property="og:image"]', 'property', 'og:image', socialImage);
    updateMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    updateMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    updateMeta('meta[name="twitter:image"]', 'name', 'twitter:image', socialImage);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [title, description, path, noIndex, imagePath]);
}

function slugify(value: string) {
  return value.toLowerCase().trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function whatsAppUrl(product: string) {
  if (!whatsappNumber?.trim()) return null;
  const number = whatsappNumber.replace(/[^\d]/g, '');
  if (!number) return null;
  const message = `Hello Rudrant, I would like to enquire about ${product}. Could you please share the current details?`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function apiErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === 'object' && 'data' in error) {
    const payload = (error as { data?: unknown }).data;
    if (payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string') {
      return payload.error;
    }
  }
  return error instanceof Error ? error.message : fallback;
}

function Brand() {
  return <Link className="r-brand" href="/" aria-label="Rudrant home">
    <img className="r-brand-logo" src="/images/brand/rudrant-logo.webp" alt="Rudrant Foods" />
    <span className="r-brand-note">Namkeen · A little crunch, always</span>
  </Link>;
}

function Header() {
  const [location] = useLocation();
  const isAdmin = location.startsWith('/admin');
  return <>
    <div className="r-topline">A considered take on familiar namkeen</div>
    <header className="r-header">
      <Brand />
      <nav className="r-nav" aria-label="Main menu">
        <Link href="/#our-range">Our range</Link>
        <Link href="/#categories">Categories</Link>
        <Link href="/#about">Our table</Link>
      </nav>
      <InquiryLink product="Namkeen range" className="r-header-action">Ask Rudrant <span aria-hidden="true">↗</span></InquiryLink>
    </header>
    {isAdmin && null}
  </>;
}

function Footer() {
  return <footer className="r-footer">
    <div className="r-footer-main">
      <div><Brand /><p className="r-footer-copy">Familiar Gujarati namkeen, gathered around the table. Browse the Rudrant catalogue and ask us about a favourite.</p></div>
      <div className="r-footer-links">
        <Link href="/#our-range">Explore snacks</Link><Link href="/#categories">Browse categories</Link>
        <Link href="/admin/login">Catalogue admin</Link>
      </div>
    </div>
    <div className="r-footer-bottom"><span>Rudrant Namkeen · Gujarati snacks</span><span>Product and packaging photos supplied by Rudrant.</span></div>
  </footer>;
}

function SkeletonGrid() {
  return <div className="r-product-grid" aria-label="Loading products">
    {Array.from({ length: 8 }, (_, index) => <div className="r-skeleton r-skeleton-card" key={index} />)}
  </div>;
}

function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return <div className="r-state"><div><CircleHelp size={28} strokeWidth={1.3} />
    <h1>We couldn’t load that.</h1><p>{message}</p>
    <button className="r-button" onClick={retry}>Try again <ArrowRight size={15} /></button>
  </div></div>;
}

function ProductCard({ product }: { product: Product }) {
  const image = product.images[0];
  return <Link className="r-product-card" href={`/products/${product.slug}`} data-testid={`card-product-${product.id}`}>
    <div className="r-card-image">
      {image && <img src={image.url} alt={image.alt || `Rudrant ${product.name}`} loading="lazy" />}
      <span className="r-card-mark" aria-hidden="true">↗</span>
    </div>
    <div className="r-card-info">
      <div><span className="r-card-category">{product.categoryName}</span><h3 className="r-card-title">{product.name}</h3></div>
      <span className="r-card-arrow" aria-hidden="true">→</span>
    </div>
  </Link>;
}

function HomePage() {
  useDocumentMeta(
    'Rudrant Namkeen | Gujarati Snacks for Every Table',
    'Explore Rudrant namkeen, from familiar Gujarati snacks to savoury favourites. Browse product photos and ask the Rudrant team for current details on WhatsApp.',
    '/',
  );
  const [activeCategory, setActiveCategory] = useState('');
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const params = useMemo(() => ({
    ...(search.trim() ? { q: search.trim() } : {}),
    ...(activeCategory ? { category: activeCategory } : {}),
  }), [search, activeCategory]);
  const catalog = useGetCatalog(params);
  const fullCatalog = useGetCatalog();
  const categories = fullCatalog.data?.categories ?? catalog.data?.categories ?? [];
  const products = catalog.data?.products ?? [];

  return <main className="rudrant">
    <Header />
    <section className="r-home-hero">
      <div className="r-home-copy">
        <span className="r-eyebrow">Rudrant Namkeen · From Gujarat, for the table</span>
        <h1>Good things<br />go <em>around.</em></h1>
        <p>Namkeen finds its place beside a cup of chai, in the middle of the table, and in the hands of someone you love.</p>
        <div className="r-home-actions">
          <a className="r-button r-button--light" href="#our-range">Find your favourite <ArrowDown size={15} /></a>
          <InquiryLink product="Namkeen range" className="r-home-outline">Ask about namkeen ↗</InquiryLink>
        </div>
        <span className="r-hero-footnote">A savoury pause, shared.</span>
      </div>
      <div className="r-home-photo"><img src={heroImage} alt="Rudrant namkeen served for sharing" fetchPriority="high" /></div>
      <div className="r-hero-sticker">For the<br />table<br />between us</div>
    </section>
    <section className="r-marquee">THE SNACK BOWL IN THE MIDDLE　·　A PAUSE BETWEEN THINGS　·　PASS IT AROUND</section>

    <section className="r-category-section" id="categories">
      <div className="r-wrap">
        <div className="r-category-head">
          <div><span className="r-eyebrow">A map of the range</span><h2 className="r-section-title">Start with<br />what you know.</h2></div>
          <p className="r-section-intro">A few familiar corners of the namkeen shelf. Choose a category to find your next favourite.</p>
        </div>
        {fullCatalog.isLoading ? <div className="r-skeleton" style={{ height: 175 }} /> :
          fullCatalog.isError ? <div className="r-empty"><strong>Categories are taking a moment.</strong><p><button className="r-text-link" onClick={() => fullCatalog.refetch()}>Reload categories</button></p></div> :
            categories.length ? <div className="r-category-grid">
              {categories.map((category, index) => {
                const artwork = categoryArtwork[category.slug];
                return <a key={category.id} href="#our-range" className="r-category-tile" onClick={() => { setActiveCategory(category.slug); setShowAll(false); }}>
                <div className={`r-category-art${artwork ? '' : ' is-placeholder'}`}>
                  {artwork && <img src={artwork.src} alt={artwork.alt} loading="lazy" />}
                  <span className="r-category-number">0{index + 1}</span><span className="r-category-glyph">{category.name.slice(0, 1)}</span>
                </div>
                <strong>{category.name}</strong><small>{category.productCount} {category.productCount === 1 ? 'product' : 'products'} in the range</small>
              </a>;
              })}
            </div> : <div className="r-empty"><strong>No categories to browse yet.</strong><p>Check back soon as the Rudrant catalogue grows.</p></div>}
      </div>
    </section>

    <section className="r-range-section" id="our-range">
      <div className="r-wrap">
        <div className="r-range-head"><div><span className="r-eyebrow">The Rudrant selection</span><h2 className="r-section-title">A name for<br />every craving.</h2></div>
          <p className="r-section-intro">Browse the real Rudrant range. For current product details, send an enquiry directly.</p></div>
        <div className="r-discovery">
          <label className="r-search"><span className="sr-only">Search the range</span><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setShowAll(false); }} placeholder="Search the range by name…" data-testid="input-catalog-search" />
            <button type="button" aria-label="Focus search" onClick={() => document.querySelector<HTMLInputElement>('.r-search input')?.focus()}><Search size={18} /></button></label>
          <div className="r-filter-bar" role="group" aria-label="Filter by category">
            <button className={`r-filter ${activeCategory === '' ? 'is-active' : ''}`} onClick={() => { setActiveCategory(''); setShowAll(false); }}>All snacks</button>
            {categories.map((category) => <button key={category.id} className={`r-filter ${activeCategory === category.slug ? 'is-active' : ''}`} onClick={() => { setActiveCategory(category.slug); setShowAll(false); }}>{category.name}</button>)}
          </div>
        </div>
        {catalog.isLoading ? <SkeletonGrid /> : catalog.isError ?
          <div className="r-empty"><strong>The range isn’t available just now.</strong><p>Try again in a moment.</p><button className="r-text-link" onClick={() => catalog.refetch()}>Reload the catalogue</button></div> :
          products.length ? <>
            <div className="r-product-grid">{products.slice(0, showAll ? undefined : 8).map((product) => <ProductCard key={product.id} product={product} />)}</div>
            {products.length > 8 && <div className="r-range-more"><span className="r-range-count">Showing {showAll ? products.length : Math.min(8, products.length)} of {products.length} names</span>
              <button className="r-text-link" onClick={() => setShowAll((value) => !value)}>{showAll ? 'Show fewer' : 'See the full selection'} <ArrowRight size={14} /></button></div>}
          </> : <div className="r-empty"><strong>Nothing by that name in this range.</strong><p>Try a different search or choose another category.</p></div>}
      </div>
    </section>
    <section className="r-table-story" id="about">
      <div className="r-story-photo"><img src={storyImage} alt="Rudrant gathiya served in a bowl" loading="lazy" /></div>
      <div className="r-story-copy"><span className="r-eyebrow">An everyday ritual</span><h2 className="r-section-title">Set out a bowl.<br /><em>Stay awhile.</em></h2>
        <p>That small pause before the next thing. The bowl that makes its way around. Namkeen belongs to the unplanned moments that turn into time together.</p><a className="r-text-link" href="#our-range">Explore the range <ArrowRight size={14} /></a></div>
    </section>
    <section className="r-family-strip"><div className="r-wrap r-family-inner"><div className="r-family-mark" aria-hidden="true">R</div>
      <div><span className="r-eyebrow">Questions about a favourite?</span><h2>Let’s talk namkeen.</h2><p>Start a WhatsApp conversation with Rudrant about the range.</p></div>
      <InquiryLink product="Namkeen range" className="r-button r-button--light">Ask about the range ↗</InquiryLink>
    </div></section>
    <Footer />
  </main>;
}

function ProductPage({ slug }: { slug: string }) {
  const detail = useGetProductDetails(slug);
  const [activeImage, setActiveImage] = useState(0);
  useEffect(() => {
    setActiveImage(0);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [slug]);
  const productForMeta = detail.data?.product;
  useDocumentMeta(
    productForMeta ? `${productForMeta.name} | Rudrant Namkeen` : 'Rudrant Namkeen product details',
    productForMeta
      ? `Explore ${productForMeta.name} in Rudrant’s ${productForMeta.categoryName} range. View product photos and ask the Rudrant team for current details.`
      : 'Browse the Rudrant namkeen catalogue and ask the team for current product details.',
    `/products/${encodeURIComponent(slug)}`,
    detail.isError,
    productForMeta?.images[0]?.url,
  );
  if (detail.isLoading) return <main className="rudrant"><Header /><div className="r-state"><div className="r-skeleton" style={{ width: 300, height: 36 }} /></div><Footer /></main>;
  if (detail.isError || !detail.data) return <main className="rudrant"><Header /><ErrorState message="This product could not be found in the current catalogue." retry={() => detail.refetch()} /><Footer /></main>;
  const { product, relatedProducts } = detail.data;
  const image = product.images[activeImage] ?? product.images[0];
  return <main className="rudrant"><Header />
    <section className="r-page-hero"><div className="r-page-hero-inner">
      <div className="r-page-copy"><span className="r-eyebrow">The Rudrant range / {product.categoryName}</span><h1 className="r-page-title">{product.name}</h1>
        <p>{product.description || 'A familiar name from the Rudrant savoury snack shelf. Ask us directly for current product details.'}</p>
        <InquiryLink product={product.name} className="r-button r-button--light">Ask about this product <ArrowRight size={15} /></InquiryLink>
      </div>
      <div className="r-page-photo">{image && <img src={image.url} alt={image.alt || `Rudrant ${product.name}`} />}</div>
    </div></section>
    <section className="r-wrap r-product-layout">
      <div className="r-product-gallery">
        <div className="r-product-photo">{image ? <img src={image.url} alt={image.alt || `Rudrant ${product.name}`} /> : <div className="r-empty">No product photos available.</div>}
          <span className="r-product-photo-note">Rudrant product photo</span></div>
        {product.images.length > 1 && <div className="r-product-thumbs" role="group" aria-label={`More photos of ${product.name}`}>
          {product.images.map((photo, index) => <button key={`${photo.url}-${index}`} className={`r-product-thumb ${activeImage === index ? 'is-selected' : ''}`} onClick={() => setActiveImage(index)} aria-label={`Show photo ${index + 1}`} aria-pressed={activeImage === index}>
            <img src={photo.url} alt={photo.alt || ''} loading="lazy" /></button>)}
        </div>}
      </div>
      <div className="r-product-copy"><span className="r-eyebrow">A closer look · {product.categoryName}</span><h2 className="r-section-title">{product.name}</h2>
        <p>{product.description || 'For current product information and availability, send Rudrant a direct enquiry.'}</p>
        <div className="r-product-facts"><div className="r-product-fact"><span>Category</span><span>{product.categoryName}</span></div>
          <div className="r-product-fact"><span>Product photos</span><span>{product.images.length}</span></div>
          <div className="r-product-fact"><span>Details</span><span>Ask Rudrant</span></div></div>
        <InquiryLink product={product.name} className="r-button">Prepare an enquiry <ArrowRight size={15} /></InquiryLink>
      </div>
    </section>
    {relatedProducts.length > 0 && <section className="r-related"><div className="r-wrap"><div className="r-related-head">
      <div><span className="r-eyebrow">From the wider selection</span><h2 className="r-section-title">Keep browsing.</h2></div><Link className="r-text-link" href="/#our-range">Back to the range <ArrowRight size={14} /></Link>
    </div><div className="r-related-grid">{relatedProducts.map((item) => <ProductCard key={item.id} product={item} />)}</div></div></section>}
    <Footer />
  </main>;
}

function InquiryLink({ product, className, children }: { product: string; className: string; children: React.ReactNode }) {
  const link = whatsAppUrl(product);
  return link ? <a className={className} href={link} target="_blank" rel="noopener noreferrer">{children}</a> :
    <span className="r-enquiry-unavailable" role="note">WhatsApp enquiries are not configured.</span>;
}

function AdminBrand() {
  return <Link className="r-brand" href="/admin"><img className="r-brand-logo" src="/images/brand/rudrant-logo.webp" alt="Rudrant Foods" /><span className="r-brand-note">Catalogue desk</span></Link>;
}

function AdminShell({ children, active }: { children: React.ReactNode; active: string }) {
  const logout = useLogoutAdmin();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const signOut = () => logout.mutate(undefined, { onSuccess: () => {
    qc.setQueryData(getGetAdminSessionQueryKey(), { authenticated: false, email: null });
    qc.clear(); setLocation('/admin/login');
  } });
  return <div className="r-admin">
    <aside className="r-admin-side"><AdminBrand /><div className="r-admin-caption">Workspace</div>
      <nav className="r-admin-nav" aria-label="Admin menu">
        <Link href="/admin" className={active === 'dashboard' ? 'active' : ''}><LayoutDashboard size={16} />Overview</Link>
        <Link href="/admin/products" className={active === 'products' ? 'active' : ''}><Package size={16} />Products</Link>
        <Link href="/admin/categories" className={active === 'categories' ? 'active' : ''}><CircleHelp size={16} />Categories</Link>
      </nav>
      <div className="r-admin-signout"><button onClick={signOut} disabled={logout.isPending}><LogOut size={16} />{logout.isPending ? 'Signing out…' : 'Sign out'}</button></div>
    </aside>
    <main className="r-admin-main">{children}</main>
  </div>;
}

function AdminGate({ children, active }: { children: React.ReactNode; active: string }) {
  const session = useGetAdminSession({ query: { queryKey: getGetAdminSessionQueryKey(), staleTime: 20_000 } });
  if (session.isLoading) return <div className="r-state"><div><div className="r-skeleton" style={{ width: 230, height: 30 }} /><p>Checking your admin session…</p></div></div>;
  if (session.isError || !session.data?.authenticated) return <div className="r-state"><div><span className="r-eyebrow">Private catalogue workspace</span><h1>Sign-in required.</h1><p>Your session isn’t active. Sign in with your Rudrant admin account to continue.</p><Link className="r-button" href="/admin/login">Go to sign in <ArrowRight size={15} /></Link></div></div>;
  return <AdminShell active={active}>{children}</AdminShell>;
}

function AdminLogin() {
  useDocumentMeta('Admin sign in | Rudrant Namkeen', 'Private Rudrant catalogue administration.', '/admin/login', true);
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const session = useGetAdminSession({ query: { queryKey: getGetAdminSessionQueryKey(), staleTime: 15_000 } });
  const login = useLoginAdmin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  useEffect(() => { if (session.data?.authenticated) setLocation('/admin'); }, [session.data, setLocation]);
  const submit = (event: FormEvent) => {
    event.preventDefault(); setErrorMessage('');
    login.mutate({ data: { email, password } }, {
      onSuccess: (result) => { qc.setQueryData(getGetAdminSessionQueryKey(), result); setLocation('/admin'); },
      onError: (error) => setErrorMessage(apiErrorMessage(error, 'Sign-in failed. Check your details and try again.')),
    });
  };
  return <main className="r-auth">
    <aside className="r-auth-aside"><AdminBrand /><div><span className="r-eyebrow" style={{ color: 'var(--r-citron)' }}>Rudrant · Catalogue desk</span>
      <h1>Good things<br />go around.</h1><p>Keep the Rudrant product catalogue clear, current and ready to share.</p></div><span className="r-brand-note">Private workspace · authorised team only</span></aside>
    <section className="r-auth-formarea"><form className="r-auth-card" onSubmit={submit}>
      <span className="r-eyebrow">Admin sign-in</span><h2>Welcome back.</h2><p>Use your Rudrant admin credentials to manage catalogue products and categories.</p>
      {errorMessage && <div className="r-auth-error" role="alert">{errorMessage}</div>}
      <div className="r-field"><label htmlFor="login-email">Email address</label><input className="r-admin-input" id="login-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} data-testid="input-admin-email" /></div>
      <div className="r-field"><label htmlFor="login-password">Password</label><input className="r-admin-input" id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} data-testid="input-admin-password" /></div>
      <button className="r-button" type="submit" disabled={login.isPending}>{login.isPending ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} /></button>
      <p style={{ marginTop: 22 }}><Link className="r-text-link" href="/">Return to the public catalogue <ArrowLeft size={14} /></Link></p>
    </form></section>
  </main>;
}

function AdminDashboard() {
  useDocumentMeta('Catalogue overview | Rudrant Admin', 'Review the Rudrant catalogue and recently updated products.', '/admin', true);
  const dashboard = useGetAdminDashboard({ query: { queryKey: getGetAdminDashboardQueryKey() } });
  return <AdminGate active="dashboard">
    <header className="r-admin-top"><div><span className="r-eyebrow">Rudrant catalogue</span><h1 className="r-admin-title">Overview</h1><p>A clear view of what’s in the range today.</p></div>
      <Link className="r-admin-btn" href="/admin/products/new"><Plus size={15} />Add a product</Link>
    </header>
    {dashboard.isLoading ? <div className="r-stats">{[1,2,3,4].map((item) => <div className="r-stat r-skeleton" key={item} style={{ height: 110 }} />)}</div> :
      dashboard.isError || !dashboard.data ? <div className="r-empty"><strong>Dashboard data is unavailable.</strong><p>Try loading the summary again.</p><button className="r-text-link" onClick={() => dashboard.refetch()}>Retry</button></div> :
        <>
          <div className="r-stats">
            <div className="r-stat"><small>Products</small><strong>{dashboard.data.productCount}</strong></div>
            <div className="r-stat"><small>Published</small><strong>{dashboard.data.publishedCount}</strong></div>
            <div className="r-stat"><small>Drafts</small><strong>{dashboard.data.draftCount}</strong></div>
            <div className="r-stat"><small>Categories</small><strong>{dashboard.data.categoryCount}</strong></div>
          </div>
          <section className="r-admin-panel"><div className="r-panel-head"><h2>Recently updated</h2><Link className="r-text-link" href="/admin/products">All products <ArrowRight size={14} /></Link></div>
            {dashboard.data.recentProducts.length ? <ProductsTable products={dashboard.data.recentProducts} /> :
              <div className="r-empty"><strong>A fresh page.</strong><p>There are no catalogue products to show yet.</p><Link className="r-button" href="/admin/products/new"><Plus size={14} />Create the first product</Link></div>}
          </section>
        </>}
  </AdminGate>;
}

function ProductsTable({ products, onDelete }: { products: Product[]; onDelete?: (product: Product) => void }) {
  return <div className="r-table-wrap"><table className="r-table"><thead><tr><th>Product</th><th>Category</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead>
    <tbody>{products.map((product) => <tr key={product.id} data-testid={`row-product-${product.id}`}>
      <td><div className="r-product-cell">{product.images[0] ? <img src={product.images[0].url} alt="" /> : <div style={{ width: 48, height: 48, background: '#e7e5d8' }} />}
        <span><strong>{product.name}</strong><small>/{product.slug}</small></span></div></td>
      <td>{product.categoryName}</td><td><span className={`r-status ${product.isPublished ? '' : 'draft'}`}>{product.isPublished ? 'Published' : 'Draft'}</span></td>
      <td>{new Date(product.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
      <td><div className="r-admin-actions"><Link className="r-admin-btn secondary" href={`/admin/products/${product.id}/edit`} aria-label={`Edit ${product.name}`}><Pencil size={14} />Edit</Link>
        {onDelete && <button className="r-admin-btn danger" onClick={() => onDelete(product)} aria-label={`Delete ${product.name}`}><Trash2 size={14} /></button>}</div></td>
    </tr>)}</tbody></table></div>;
}

function AdminProducts() {
  useDocumentMeta('Manage products | Rudrant Admin', 'Search and update the Rudrant product catalogue.', '/admin/products', true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const params = useMemo(() => ({ ...(search.trim() ? { q: search.trim() } : {}), status: status as 'all' | 'published' | 'draft' }), [search, status]);
  const products = useGetAdminProducts(params, { query: { queryKey: getGetAdminProductsQueryKey(params) } });
  const deletion = useDeleteAdminProduct();
  const qc = useQueryClient();
  const remove = (product: Product) => {
    if (!window.confirm(`Delete “${product.name}”? This cannot be undone.`)) return;
    deletion.mutate({ id: product.id }, { onSuccess: () => {
      qc.invalidateQueries({ queryKey: getGetAdminProductsQueryKey() });
      qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() });
      qc.invalidateQueries({ queryKey: getGetAdminCategoriesQueryKey() });
    } });
  };
  return <AdminGate active="products">
    <header className="r-admin-top"><div><span className="r-eyebrow">The catalogue</span><h1 className="r-admin-title">Products</h1><p>Search, review and update the Rudrant range.</p></div><Link className="r-admin-btn" href="/admin/products/new"><Plus size={15} />Add product</Link></header>
    <section className="r-admin-panel"><div className="r-panel-head">
      <label className="r-admin-searchbar"><Search size={16} /><input type="search" placeholder="Search products…" value={search} onChange={(event) => setSearch(event.target.value)} data-testid="input-admin-product-search" /></label>
      <select className="r-admin-select" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter product status">
        <option value="all">All status</option><option value="published">Published</option><option value="draft">Draft</option>
      </select></div>
      {products.isLoading ? <div className="r-stats"><div className="r-stat r-skeleton" style={{ height: 100 }} /><div className="r-stat r-skeleton" style={{ height: 100 }} /></div> :
        products.isError ? <div className="r-empty"><strong>Could not load products.</strong><p>Try again to refresh this list.</p><button className="r-text-link" onClick={() => products.refetch()}>Retry</button></div> :
          products.data?.length ? <ProductsTable products={products.data} onDelete={remove} /> :
            <div className="r-empty"><strong>No products match this view.</strong><p>Clear the search or add a product to the catalogue.</p><Link className="r-button" href="/admin/products/new"><Plus size={14} />Add product</Link></div>}
    </section>
    {deletion.isError && <p className="r-auth-error">Product could not be deleted. Please try again.</p>}
  </AdminGate>;
}

type ProductDraft = {
  name: string; slug: string; categoryId: number | ''; description: string;
  images: ProductImage[]; isPublished: boolean; isFeatured: boolean; sortOrder: number;
};
const emptyDraft: ProductDraft = { name: '', slug: '', categoryId: '', description: '', images: [], isPublished: false, isFeatured: false, sortOrder: 0 };

function ProductEditor({ id }: { id?: number }) {
  const editing = id !== undefined;
  const productQuery = useGetAdminProduct(id ?? 0, { query: { enabled: editing, queryKey: getGetAdminProductQueryKey(id ?? 0) } });
  useDocumentMeta(
    editing ? `Edit ${productQuery.data?.name ?? 'product'} | Rudrant Admin` : 'Add a product | Rudrant Admin',
    'Add or update verified product information in the Rudrant catalogue.',
    editing ? `/admin/products/${id}/edit` : '/admin/products/new',
    true,
  );
  const categoriesQuery = useGetAdminCategories({ query: { queryKey: getGetAdminCategoriesQueryKey() } });
  const createProduct = useCreateAdminProduct();
  const updateProduct = useUpdateAdminProduct();
  const createUpload = useCreateAdminUpload();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [initialised, setInitialised] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (editing && productQuery.data && !initialised) {
      const product = productQuery.data;
      setDraft({ name: product.name, slug: product.slug, categoryId: product.categoryId, description: product.description ?? '',
        images: product.images.map((image) => ({ ...image })), isPublished: product.isPublished, isFeatured: product.isFeatured, sortOrder: product.sortOrder });
      setInitialised(true);
    }
  }, [editing, productQuery.data, initialised]);
  const setValue = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const supported = Array.from(files);
    if (draft.images.length + supported.length > 12) { setError('A product can have up to 12 photos.'); return; }
    setError(''); setUploading(true);
    try {
      const uploaded: ProductImage[] = [];
      for (const file of supported) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error(`${file.name} is not a supported JPEG, PNG or WebP image.`);
        const presigned = await createUpload.mutateAsync({ data: { fileName: file.name, contentType: file.type as 'image/jpeg' | 'image/png' | 'image/webp', size: file.size } });
        const response = await fetch(presigned.uploadUrl, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': file.type }, body: file });
        if (!response.ok) throw new Error(`Upload failed for ${file.name}. Please try again.`);
        uploaded.push({ url: presigned.publicUrl, alt: `${draft.name || 'Rudrant product'} product photo`, objectKey: presigned.objectKey });
      }
      setDraft((current) => ({ ...current, images: [...current.images, ...uploaded] }));
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Photo upload failed. Try again.');
    } finally { setUploading(false); }
  };
  const moveImage = (index: number, direction: -1 | 1) => {
    setDraft((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.images.length) return current;
      const images = [...current.images]; [images[index], images[target]] = [images[target], images[index]];
      return { ...current, images };
    });
  };
  const save = (publish: boolean) => {
    setError('');
    if (!draft.name.trim() || !draft.slug.trim() || !draft.categoryId) { setError('Add a product name, slug and category before saving.'); return; }
    const input = { name: draft.name.trim(), slug: slugify(draft.slug), categoryId: Number(draft.categoryId),
      description: draft.description.trim() || null, images: draft.images, isPublished: publish, isFeatured: draft.isFeatured, sortOrder: Number(draft.sortOrder) || 0 };
    if (editing && id !== undefined) updateProduct.mutate({ id, data: input }, { onSuccess: (saved) => {
      qc.setQueryData(getGetAdminProductQueryKey(id), saved);
      qc.invalidateQueries({ queryKey: getGetAdminProductsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() });
      qc.invalidateQueries({ queryKey: getGetCatalogQueryKey() }); qc.invalidateQueries({ queryKey: getGetProductDetailsQueryKey(saved.slug) });
      qc.invalidateQueries({ queryKey: getGetAdminCategoriesQueryKey() }); setLocation('/admin/products');
    }, onError: (saveError) => setError(saveError instanceof Error ? saveError.message : 'Product could not be saved.') });
    else createProduct.mutate({ data: input }, { onSuccess: () => {
      qc.invalidateQueries({ queryKey: getGetAdminProductsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() });
      qc.invalidateQueries({ queryKey: getGetCatalogQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminCategoriesQueryKey() });
      setLocation('/admin/products');
    }, onError: (saveError) => setError(saveError instanceof Error ? saveError.message : 'Product could not be saved.') });
  };
  if (editing && productQuery.isLoading) return <AdminGate active="products"><div className="r-state"><p>Loading product details…</p></div></AdminGate>;
  if (editing && productQuery.isError) return <AdminGate active="products"><div className="r-empty"><strong>Product details could not be loaded.</strong><p>Return to the product list and try again.</p><Link className="r-admin-btn secondary" href="/admin/products">Back to products</Link></div></AdminGate>;
  const pending = createProduct.isPending || updateProduct.isPending || uploading;
  return <AdminGate active="products">
    <header className="r-admin-top"><div><span className="r-eyebrow">{editing ? 'Product details' : 'Add to the range'}</span><h1 className="r-admin-title">{editing ? 'Edit product' : 'New product'}</h1><p>Only verified product information belongs in this catalogue.</p></div>
      <Link className="r-admin-btn secondary" href="/admin/products"><ArrowLeft size={14} />Back to products</Link></header>
    <form onSubmit={(event) => { event.preventDefault(); save(draft.isPublished); }}>
      {error && <div className="r-auth-error" role="alert">{error}</div>}
      {categoriesQuery.isError && <div className="r-auth-error">Categories could not be loaded. Try refreshing before saving.</div>}
      <div className="r-form-grid">
        <section className="r-admin-panel"><div className="r-panel-head"><h2>Product information</h2></div><div style={{ padding: 20 }}>
          <div className="r-field"><label htmlFor="product-name">Product name</label><input id="product-name" className="r-admin-input" value={draft.name} maxLength={120} onChange={(event) => {
            const name = event.target.value; setDraft((current) => ({ ...current, name, slug: current.slug === slugify(current.name) || !current.slug ? slugify(name) : current.slug }));
          }} required /></div>
          <div className="r-field"><label htmlFor="product-slug">Catalogue slug</label><input id="product-slug" className="r-admin-input" value={draft.slug} maxLength={160} onChange={(event) => setValue('slug', slugify(event.target.value))} required /><small>Used in the public product address.</small></div>
          <div className="r-field"><label htmlFor="product-category">Category</label><select id="product-category" className="r-admin-select" value={draft.categoryId} onChange={(event) => setValue('categoryId', event.target.value ? Number(event.target.value) : '')} required>
            <option value="">Choose a category</option>{(categoriesQuery.data ?? []).map((category: Category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select>
            {!categoriesQuery.isLoading && !categoriesQuery.data?.length && <small>No categories exist. Create one in Categories before adding this product.</small>}</div>
          <div className="r-field"><label htmlFor="product-description">Description / verified notes</label><textarea id="product-description" className="r-admin-textarea" maxLength={2000} value={draft.description} onChange={(event) => setValue('description', event.target.value)} placeholder="Use confirmed information only." /></div>
          <div className="r-field"><label htmlFor="product-sort">Display order</label><input id="product-sort" className="r-admin-input" type="number" value={draft.sortOrder} onChange={(event) => setValue('sortOrder', Number(event.target.value))} /></div>
        </div></section>
        <div>
          <section className="r-admin-panel"><div className="r-panel-head"><h2>Product photos</h2><span className="r-range-count">{draft.images.length} / 12</span></div><div style={{ padding: 16 }}>
            <label className="r-admin-btn secondary" style={{ width: '100%', cursor: uploading ? 'wait' : 'pointer' }}><ImagePlus size={15} />{uploading ? 'Uploading photos…' : 'Choose photos'}<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={uploading || draft.images.length >= 12} onChange={(event) => { void uploadFiles(event.target.files); event.currentTarget.value = ''; }} /></label>
            <p className="r-range-count" style={{ lineHeight: 1.6 }}>JPEG, PNG or WebP · up to 8 MB each. Reorder photos to choose the cover image.</p>
            {draft.images.length ? <div className="r-image-list">{draft.images.map((image, index) => <div className="r-image-row" key={`${image.objectKey ?? image.url}-${index}`}>
              <img src={image.url} alt="" /><input aria-label={`Photo ${index + 1} alt text`} value={image.alt} onChange={(event) => setDraft((current) => ({ ...current, images: current.images.map((item, itemIndex) => itemIndex === index ? { ...item, alt: event.target.value } : item) }))} />
              <div className="r-photo-actions"><button type="button" className="r-icon-btn" aria-label="Move photo up" disabled={index === 0} onClick={() => moveImage(index, -1)}><ArrowUp size={15} /></button>
                <button type="button" className="r-icon-btn" aria-label="Move photo down" disabled={index === draft.images.length - 1} onClick={() => moveImage(index, 1)}><ArrowDown size={15} /></button>
                <button type="button" className="r-icon-btn" aria-label="Remove photo" onClick={() => setDraft((current) => ({ ...current, images: current.images.filter((_, itemIndex) => itemIndex !== index) }))}><X size={15} /></button></div>
            </div>)}</div> : <div className="r-empty" style={{ padding: 25 }}><Upload size={20} /><p>No product photos added yet.</p></div>}
          </div></section>
          <section className="r-admin-panel"><div className="r-panel-head"><h2>Visibility</h2></div><div style={{ padding: '10px 18px' }}>
            <label className="r-form-check"><input type="checkbox" checked={draft.isPublished} onChange={(event) => setValue('isPublished', event.target.checked)} />Published in public catalogue</label>
            <label className="r-form-check"><input type="checkbox" checked={draft.isFeatured} onChange={(event) => setValue('isFeatured', event.target.checked)} />Featured product</label>
          </div></section>
          <div className="r-admin-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="r-admin-btn secondary" disabled={pending} onClick={() => save(false)}>{pending ? 'Saving…' : 'Save as draft'}</button>
            <button type="button" className="r-admin-btn" disabled={pending} onClick={() => save(true)}>{pending ? 'Saving…' : <><Check size={15} />{draft.isPublished ? 'Save changes' : 'Publish product'}</>}</button>
          </div>
        </div>
      </div>
    </form>
  </AdminGate>;
}

function AdminCategories() {
  useDocumentMeta('Manage categories | Rudrant Admin', 'Organise Rudrant products into catalogue categories.', '/admin/categories', true);
  const categories = useGetAdminCategories({ query: { queryKey: getGetAdminCategoriesQueryKey() } });
  const createCategory = useCreateAdminCategory();
  const updateCategory = useUpdateAdminCategory();
  const deleteCategory = useDeleteAdminCategory();
  const qc = useQueryClient();
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: getGetAdminCategoriesQueryKey() });
  const create = (event: FormEvent) => {
    event.preventDefault(); const name = newName.trim(); if (!name) return;
    setError('');
    createCategory.mutate({ data: { name, slug: slugify(name), sortOrder: categories.data?.length ?? 0 } }, {
      onSuccess: () => { setNewName(''); refresh(); },
      onError: (saveError) => setError(saveError instanceof Error ? saveError.message : 'Category could not be created.'),
    });
  };
  const saveCategory = (category: Category) => {
    const name = editingName.trim(); if (!name) return;
    updateCategory.mutate({ id: category.id, data: { name, slug: slugify(name) } }, {
      onSuccess: () => { setEditingId(null); refresh(); qc.invalidateQueries({ queryKey: getGetCatalogQueryKey() }); },
      onError: (saveError) => setError(saveError instanceof Error ? saveError.message : 'Category could not be updated.'),
    });
  };
  const reorder = (index: number, direction: -1 | 1) => {
    const list = categories.data ?? []; const target = index + direction; if (target < 0 || target >= list.length) return;
    const current = list[index]; const other = list[target];
    updateCategory.mutate({ id: current.id, data: { sortOrder: other.sortOrder } }, { onSuccess: () => {
      updateCategory.mutate({ id: other.id, data: { sortOrder: current.sortOrder } }, { onSuccess: () => { refresh(); qc.invalidateQueries({ queryKey: getGetCatalogQueryKey() }); } });
    }, onError: (saveError) => setError(saveError instanceof Error ? saveError.message : 'Category order could not be saved.') });
  };
  const remove = (category: Category) => {
    if (category.productCount > 0) return;
    if (!window.confirm(`Delete “${category.name}”?`)) return;
    deleteCategory.mutate({ id: category.id }, { onSuccess: () => { refresh(); qc.invalidateQueries({ queryKey: getGetCatalogQueryKey() }); },
      onError: (deleteError) => setError(deleteError instanceof Error ? deleteError.message : 'Category could not be deleted.') });
  };
  return <AdminGate active="categories">
    <header className="r-admin-top"><div><span className="r-eyebrow">Organise the range</span><h1 className="r-admin-title">Categories</h1><p>Arrange the shelves customers browse.</p></div></header>
    {error && <div className="r-auth-error" role="alert">{error}</div>}
    <form className="r-admin-panel" onSubmit={create}><div className="r-panel-head"><h2>Add a category</h2></div><div style={{ display: 'flex', gap: 10, padding: 18, maxWidth: 620 }}>
      <input className="r-admin-input" aria-label="New category name" placeholder="Category name" value={newName} onChange={(event) => setNewName(event.target.value)} required />
      <button className="r-admin-btn" disabled={createCategory.isPending}><Plus size={15} />Add</button>
    </div></form>
    <section className="r-admin-panel"><div className="r-panel-head"><h2>Browse order</h2><span className="r-range-count">{categories.data?.length ?? 0} categories</span></div>
      {categories.isLoading ? <div className="r-stats"><div className="r-stat r-skeleton" style={{ height: 90 }} /></div> :
        categories.isError ? <div className="r-empty"><strong>Categories could not be loaded.</strong><p>Try again to refresh this list.</p><button className="r-text-link" onClick={() => categories.refetch()}>Retry</button></div> :
          categories.data?.length ? <div className="r-table-wrap"><table className="r-table"><thead><tr><th>Order</th><th>Name</th><th>Slug</th><th>Products</th><th>Actions</th></tr></thead><tbody>
            {categories.data.map((category, index) => <tr key={category.id}>
              <td><div className="r-admin-actions"><button className="r-admin-btn secondary" disabled={index === 0 || updateCategory.isPending} aria-label="Move category up" onClick={() => reorder(index, -1)}><ArrowUp size={14} /></button>
                <button className="r-admin-btn secondary" disabled={index === categories.data!.length - 1 || updateCategory.isPending} aria-label="Move category down" onClick={() => reorder(index, 1)}><ArrowDown size={14} /></button></div></td>
              <td>{editingId === category.id ? <input className="r-admin-input" value={editingName} onChange={(event) => setEditingName(event.target.value)} aria-label="Category name" /> : <strong>{category.name}</strong>}</td>
              <td>{category.slug}</td><td>{category.productCount}</td>
              <td><div className="r-admin-actions">{editingId === category.id ?
                <><button className="r-admin-btn" onClick={() => saveCategory(category)} disabled={updateCategory.isPending}><Check size={14} />Save</button><button className="r-admin-btn secondary" onClick={() => setEditingId(null)}>Cancel</button></> :
                <><button className="r-admin-btn secondary" onClick={() => { setEditingId(category.id); setEditingName(category.name); }}><Pencil size={14} />Rename</button>
                  <button className="r-admin-btn danger" disabled={category.productCount > 0 || deleteCategory.isPending} title={category.productCount > 0 ? 'Only empty categories can be deleted.' : 'Delete category'} onClick={() => remove(category)}><Trash2 size={14} /></button></>}
              </div></td></tr>)}
          </tbody></table></div> : <div className="r-empty"><strong>No categories yet.</strong><p>Add a category to organise the product range.</p></div>}
    </section>
  </AdminGate>;
}

function Router() {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/products/:slug">{(params) => <ProductPage slug={params.slug} />}</Route>
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/admin/products" component={AdminProducts} />
      <Route path="/admin/products/new">{() => <ProductEditor />}</Route>
      <Route path="/admin/products/:id/edit">{(params) => <ProductEditor id={Number(params.id)} />}</Route>
      <Route path="/admin/categories" component={AdminCategories} />
      <Route component={NotFound} />
    </Switch>
  </ErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}>
    <TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider>
  </QueryClientProvider>;
}

export default App;

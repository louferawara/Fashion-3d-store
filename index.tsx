'use client'
import { useEffect, useState, useCallback, useRef } from 'react'
import dynamic from 'next/dynamic'
import Head from 'next/head'
import {
  ShoppingCart, Heart, Search, X, Plus, Minus, Settings, Trash2,
  Edit2, Eye, EyeOff, ChevronDown, Package, Tag, Palette, LayoutDashboard,
  Globe, Instagram, Facebook, Menu
} from 'lucide-react'
import { supabase, type Product, type Category, type Brand, type SiteSettings } from '../lib/supabase'

const Product3DViewer = dynamic(() => import('../components/Product3DViewer'), { ssr: false })

// ──── Types ────────────────────────────────────────────────────────────────
interface CartItem extends Product { qty: number }
interface SettingsMap { [key: string]: string }

// ──── Colour palette for 3D viewer ────────────────────────────────────────
const PRODUCT_COLORS = [
  '#2c3e50','#8B4513','#2d4a3e','#5c3a1e','#1a3a5c',
  '#4a2c5c','#c0392b','#1e4d3a','#3d2c1e','#2c4a2c'
]

// ──── Main Page Component ──────────────────────────────────────────────────
export default function Home() {
  // Data
  const [settings, setSettings]       = useState<SettingsMap>({})
  const [categories, setCategories]   = useState<Category[]>([])
  const [brands, setBrands]           = useState<Brand[]>([])
  const [products, setProducts]       = useState<Product[]>([])
  const [loading, setLoading]         = useState(true)

  // UI state
  const [activeCategory, setActiveCategory] = useState('all')
  const [searchQuery, setSearchQuery]       = useState('')
  const [cartOpen, setCartOpen]             = useState(false)
  const [wishlist, setWishlist]             = useState<string[]>([])
  const [cart, setCart]                     = useState<CartItem[]>([])
  const [viewer3D, setViewer3D]             = useState<Product | null>(null)
  const [mobileMenu, setMobileMenu]         = useState(false)

  // Admin
  const [adminOpen, setAdminOpen]   = useState(false)
  const [adminTab, setAdminTab]     = useState<'general'|'appearance'|'hero'|'products'|'brands'|'categories'>('general')
  const [editSettings, setEditSettings] = useState<SettingsMap>({})
  const [newProduct, setNewProduct] = useState<Partial<Product>>({})
  const [newBrand, setNewBrand]     = useState('')
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [saving, setSaving]         = useState(false)
  const [adminPw, setAdminPw]       = useState('')
  const [adminAuth, setAdminAuth]   = useState(false)
  const ADMIN_PASSWORD              = 'admin123'

  // ── Fetch data ─────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true)
    const [s, c, b, p] = await Promise.all([
      supabase.from('site_settings').select('*'),
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('brands').select('*').order('name'),
      supabase.from('products').select('*, brands(*), categories(*)').eq('visible', true).order('created_at', { ascending: false }),
    ])
    if (s.data) {
      const map: SettingsMap = {}
      s.data.forEach((r: SiteSettings) => { map[r.key] = r.value })
      setSettings(map)
      setEditSettings(map)
    }
    if (c.data) setCategories(c.data)
    if (b.data) setBrands(b.data)
    if (p.data) setProducts(p.data)
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  // Apply CSS variables from settings
  useEffect(() => {
    if (settings.primary_color) document.documentElement.style.setProperty('--primary', settings.primary_color)
    if (settings.secondary_color) document.documentElement.style.setProperty('--secondary', settings.secondary_color)
    if (settings.accent_color) document.documentElement.style.setProperty('--accent', settings.accent_color)
  }, [settings])

  // ── Cart helpers ───────────────────────────────────────────────────────
  const addToCart = (p: Product) => {
    setCart(prev => {
      const ex = prev.find(i => i.id === p.id)
      if (ex) return prev.map(i => i.id === p.id ? { ...i, qty: i.qty + 1 } : i)
      return [...prev, { ...p, qty: 1 }]
    })
  }
  const removeFromCart = (id: string) => setCart(prev => prev.filter(i => i.id !== id))
  const updateQty = (id: string, delta: number) => {
    setCart(prev => prev.map(i => i.id === id ? { ...i, qty: Math.max(1, i.qty + delta) } : i).filter(i => i.qty > 0))
  }
  const cartTotal = cart.reduce((s, i) => s + (i.sale_price || i.price) * i.qty, 0)
  const cartCount = cart.reduce((s, i) => s + i.qty, 0)

  // ── Filtered products ──────────────────────────────────────────────────
  const filtered = products.filter(p => {
    const catMatch = activeCategory === 'all' || (p as any).categories?.slug === activeCategory
    const search = searchQuery.toLowerCase()
    const nameMatch = !search || p.name.toLowerCase().includes(search) || (p as any).brands?.name?.toLowerCase().includes(search)
    return catMatch && nameMatch
  })

  // ── Admin save ─────────────────────────────────────────────────────────
  const saveSettings = async () => {
    setSaving(true)
    const updates = Object.entries(editSettings).map(([key, value]) =>
      supabase.from('site_settings').upsert({ key, value }, { onConflict: 'key' })
    )
    await Promise.all(updates)
    setSettings({ ...editSettings })
    setSaving(false)
  }

  const saveProduct = async () => {
    if (!newProduct.name || !newProduct.price) return
    setSaving(true)
    if (editingProduct) {
      await supabase.from('products').update({ ...newProduct }).eq('id', editingProduct.id)
    } else {
      await supabase.from('products').insert([{ ...newProduct, visible: true }])
    }
    setNewProduct({})
    setEditingProduct(null)
    await fetchData()
    setSaving(false)
  }

  const deleteProduct = async (id: string) => {
    await supabase.from('products').delete().eq('id', id)
    await fetchData()
  }

  const toggleProductVisibility = async (id: string, visible: boolean) => {
    await supabase.from('products').update({ visible: !visible }).eq('id', id)
    await fetchData()
  }

  const saveBrand = async () => {
    if (!newBrand.trim()) return
    await supabase.from('brands').insert([{ name: newBrand.trim(), enabled: true }])
    setNewBrand('')
    await fetchData()
  }

  const deleteBrand = async (id: string) => {
    await supabase.from('brands').delete().eq('id', id)
    await fetchData()
  }

  const toggleCategory = async (id: string, enabled: boolean) => {
    await supabase.from('categories').update({ enabled: !enabled }).eq('id', id)
    await fetchData()
  }

  // ── s(t) = accent colour per product index ─────────────────────────────
  const getProductColor = (idx: number) => PRODUCT_COLORS[idx % PRODUCT_COLORS.length]

  // ── Render ─────────────────────────────────────────────────────────────
  const siteName = settings.site_name || 'LUXE MODE'
  const accentColor = settings.accent_color || '#C9A84C'

  return (
    <>
      <Head>
        <title>{siteName}</title>
        <meta name="description" content={settings.tagline || 'Fashion for everyone'} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      {/* ── ANNOUNCEMENT BAR ── */}
      <div style={{ background: accentColor, color: '#fff', padding: '8px 0', overflow: 'hidden', fontSize: 12, letterSpacing: '0.08em' }}>
        <div className="announce-track">
          {[...Array(4)].map((_, i) => (
            <span key={i} style={{ paddingRight: 80 }}>{settings.announcement_text || 'Welcome to our store'}</span>
          ))}
        </div>
      </div>

      {/* ── HEADER ── */}
      <header style={{ background: 'var(--primary)', color: '#fff', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64 }}>
          {/* Logo */}
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, letterSpacing: '0.2em', color: accentColor }}>
            {siteName}
          </div>
          {/* Nav */}
          <nav style={{ display: 'flex', gap: 32 }} className="hidden-mobile">
            <button onClick={() => setActiveCategory('all')} style={{ background: 'none', border: 'none', color: activeCategory==='all' ? accentColor : '#ccc', cursor: 'pointer', fontSize: 12, letterSpacing: '0.12em', fontFamily: 'var(--font-body)' }}>ALL</button>
            {categories.filter(c => c.enabled).map(c => (
              <button key={c.id} onClick={() => setActiveCategory(c.slug)} style={{ background: 'none', border: 'none', color: activeCategory===c.slug ? accentColor : '#ccc', cursor: 'pointer', fontSize: 12, letterSpacing: '0.12em', fontFamily: 'var(--font-body)' }}>
                {c.label.toUpperCase()}
              </button>
            ))}
          </nav>
          {/* Actions */}
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} color="#ccc" style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)' }} />
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search…"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 4, padding: '6px 12px 6px 30px', color: '#fff', fontSize: 12, width: 160, fontFamily: 'var(--font-body)' }} />
            </div>
            <button onClick={() => setCartOpen(true)} style={{ position: 'relative', background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
              <ShoppingCart size={20} />
              {cartCount > 0 && <span style={{ position: 'absolute', top: -6, right: -6, background: accentColor, color: '#fff', borderRadius: '50%', width: 16, height: 16, fontSize: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>{cartCount}</span>}
            </button>
          </div>
        </div>
      </header>

      {/* ── HERO ── */}
      <section style={{ background: settings.hero_bg_color || '#0a0a0a', minHeight: 480, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '80px 24px', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, rgba(201,168,76,0.12) 0%, transparent 70%)' }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <p style={{ color: accentColor, fontSize: 11, letterSpacing: '0.3em', marginBottom: 16, fontFamily: 'var(--font-body)' }}>
            {new Date().getFullYear()} COLLECTION
          </p>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(40px,8vw,88px)', fontWeight: 300, color: '#fff', lineHeight: 1.05, marginBottom: 20 }}>
            {settings.hero_headline || 'Dress Beyond Limits'}
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 16, marginBottom: 36, fontFamily: 'var(--font-body)', fontWeight: 300 }}>
            {settings.hero_subheadline || 'Explore our 3D fashion collection'}
          </p>
          <button onClick={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })}
            style={{ background: accentColor, color: '#fff', border: 'none', padding: '14px 40px', cursor: 'pointer', fontSize: 12, letterSpacing: '0.15em', fontFamily: 'var(--font-body)', fontWeight: 500, borderRadius: 2 }}>
            {(settings.hero_cta_label || 'SHOP NOW').toUpperCase()}
          </button>
        </div>
      </section>

      {/* ── CATEGORY PILLS ── */}
      <section style={{ padding: '32px 24px 0', background: '#fafafa' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button onClick={() => setActiveCategory('all')} style={{ padding: '8px 24px', border: `1.5px solid ${activeCategory==='all' ? accentColor : '#ddd'}`, background: activeCategory==='all' ? accentColor : 'transparent', color: activeCategory==='all' ? '#fff' : '#555', borderRadius: 24, cursor: 'pointer', fontSize: 12, letterSpacing: '0.1em', fontFamily: 'var(--font-body)', fontWeight: 500 }}>
            ALL
          </button>
          {categories.filter(c => c.enabled).map(c => (
            <button key={c.id} onClick={() => setActiveCategory(c.slug)} style={{ padding: '8px 24px', border: `1.5px solid ${activeCategory===c.slug ? accentColor : '#ddd'}`, background: activeCategory===c.slug ? accentColor : 'transparent', color: activeCategory===c.slug ? '#fff' : '#555', borderRadius: 24, cursor: 'pointer', fontSize: 12, letterSpacing: '0.1em', fontFamily: 'var(--font-body)', fontWeight: 500 }}>
              {c.label.toUpperCase()}
            </button>
          ))}
        </div>
      </section>

      {/* ── PRODUCTS GRID ── */}
      <section id="products" style={{ padding: '40px 24px 80px', background: '#fafafa' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 80, color: '#999', fontFamily: 'var(--font-body)' }}>Loading collection…</div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 80, color: '#999', fontFamily: 'var(--font-body)' }}>No products found</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 28 }}>
              {filtered.map((p, idx) => (
                <div key={p.id} className="product-card" style={{ background: '#fff', borderRadius: 8, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                  {/* 3D Viewer */}
                  <div style={{ height: 280, cursor: 'pointer' }} onClick={() => setViewer3D(p)}>
                    <Product3DViewer
                      productName={p.name}
                      productColor={getProductColor(idx)}
                      badge={p.badge}
                    />
                  </div>
                  {/* Info */}
                  <div style={{ padding: '16px 20px 20px' }}>
                    <div style={{ fontSize: 10, color: '#999', letterSpacing: '0.12em', marginBottom: 4, fontFamily: 'var(--font-body)' }}>
                      {(p as any).brands?.name || 'Brand'}
                    </div>
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 600, marginBottom: 8, lineHeight: 1.3 }}>{p.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                      {p.sale_price ? (
                        <>
                          <span style={{ color: '#dc2626', fontWeight: 600, fontSize: 16, fontFamily: 'var(--font-body)' }}>${p.sale_price}</span>
                          <span style={{ color: '#bbb', textDecoration: 'line-through', fontSize: 13, fontFamily: 'var(--font-body)' }}>${p.price}</span>
                        </>
                      ) : (
                        <span style={{ fontWeight: 600, fontSize: 16, fontFamily: 'var(--font-body)' }}>${p.price}</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => addToCart(p)} style={{ flex: 1, background: 'var(--primary)', color: '#fff', border: 'none', padding: '10px 0', cursor: 'pointer', fontSize: 11, letterSpacing: '0.1em', fontFamily: 'var(--font-body)', fontWeight: 500, borderRadius: 3 }}>
                        ADD TO CART
                      </button>
                      <button onClick={() => setWishlist(prev => prev.includes(p.id) ? prev.filter(i => i !== p.id) : [...prev, p.id])}
                        style={{ background: 'none', border: `1.5px solid ${wishlist.includes(p.id) ? '#dc2626' : '#ddd'}`, borderRadius: 3, padding: '10px 12px', cursor: 'pointer' }}>
                        <Heart size={14} fill={wishlist.includes(p.id) ? '#dc2626' : 'none'} color={wishlist.includes(p.id) ? '#dc2626' : '#999'} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── BRANDS STRIP ── */}
      <section style={{ background: 'var(--primary)', padding: '32px 24px', overflow: 'hidden' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', gap: 48, justifyContent: 'center', flexWrap: 'wrap' }}>
          {brands.filter(b => b.enabled).map(b => (
            <span key={b.id} style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13, letterSpacing: '0.2em', fontFamily: 'var(--font-display)', fontWeight: 600 }}>
              {b.name.toUpperCase()}
            </span>
          ))}
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ background: '#111', color: '#aaa', padding: '48px 24px 32px' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 40, marginBottom: 48 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: accentColor, marginBottom: 12 }}>{siteName}</div>
              <p style={{ fontSize: 13, lineHeight: 1.7, fontFamily: 'var(--font-body)' }}>{settings.footer_tagline || 'Fashion for every body.'}</p>
            </div>
            <div>
              <div style={{ color: '#fff', fontSize: 11, letterSpacing: '0.15em', marginBottom: 16, fontFamily: 'var(--font-body)' }}>CONTACT</div>
              <p style={{ fontSize: 13, lineHeight: 1.8, fontFamily: 'var(--font-body)' }}>{settings.contact_email}<br />{settings.contact_phone}<br />{settings.address}</p>
            </div>
            <div>
              <div style={{ color: '#fff', fontSize: 11, letterSpacing: '0.15em', marginBottom: 16, fontFamily: 'var(--font-body)' }}>FOLLOW US</div>
              <div style={{ display: 'flex', gap: 16 }}>
                {settings.instagram_url && <a href={settings.instagram_url} target="_blank" rel="noreferrer" style={{ color: '#aaa' }}><Instagram size={18} /></a>}
                {settings.facebook_url && <a href={settings.facebook_url} target="_blank" rel="noreferrer" style={{ color: '#aaa' }}><Facebook size={18} /></a>}
              </div>
            </div>
          </div>
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <span style={{ fontSize: 11, fontFamily: 'var(--font-body)' }}>© {new Date().getFullYear()} {siteName}. All rights reserved.</span>
            <button onClick={() => setAdminOpen(true)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.15)', fontSize: 10, cursor: 'pointer', fontFamily: 'var(--font-body)', letterSpacing: '0.08em' }}>
              admin
            </button>
          </div>
        </div>
      </footer>

      {/* ── CART DRAWER ── */}
      <>
        {cartOpen && <div onClick={() => setCartOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200 }} className="admin-overlay" />}
        <div className={`cart-drawer ${cartOpen ? 'open' : ''}`} style={{ position: 'fixed', top: 0, right: 0, width: 380, height: '100vh', background: '#fff', zIndex: 201, display: 'flex', flexDirection: 'column', boxShadow: '-4px 0 24px rgba(0,0,0,0.12)' }}>
          <div style={{ padding: '20px 24px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>Your Cart ({cartCount})</h3>
            <button onClick={() => setCartOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
            {cart.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 48, color: '#bbb', fontFamily: 'var(--font-body)' }}>Your cart is empty</div>
            ) : cart.map(item => (
              <div key={item.id} style={{ display: 'flex', gap: 14, marginBottom: 20, paddingBottom: 20, borderBottom: '1px solid #f0f0f0' }}>
                <div style={{ width: 64, height: 64, background: '#f5f5f5', borderRadius: 4, overflow: 'hidden', flexShrink: 0 }}>
                  {item.image_url && <img src={item.image_url} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, marginBottom: 4 }}>{item.name}</div>
                  <div style={{ fontSize: 13, color: '#888', fontFamily: 'var(--font-body)' }}>${(item.sale_price || item.price).toFixed(2)}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                    <button onClick={() => updateQty(item.id, -1)} style={{ width: 24, height: 24, border: '1px solid #ddd', background: 'none', cursor: 'pointer', borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Minus size={10} /></button>
                    <span style={{ fontSize: 13, fontFamily: 'var(--font-body)', minWidth: 20, textAlign: 'center' }}>{item.qty}</span>
                    <button onClick={() => updateQty(item.id, 1)} style={{ width: 24, height: 24, border: '1px solid #ddd', background: 'none', cursor: 'pointer', borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Plus size={10} /></button>
                    <button onClick={() => removeFromCart(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', marginLeft: 8 }}><Trash2 size={13} color="#dc2626" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ padding: '16px 24px', borderTop: '1px solid #eee' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 16 }}>
              <span>Total</span><span>${cartTotal.toFixed(2)}</span>
            </div>
            <button style={{ width: '100%', background: 'var(--primary)', color: '#fff', border: 'none', padding: '14px 0', cursor: 'pointer', fontSize: 12, letterSpacing: '0.12em', fontFamily: 'var(--font-body)', fontWeight: 500, borderRadius: 3 }}>
              CHECKOUT
            </button>
          </div>
        </div>
      </>

      {/* ── 3D FULL-SCREEN VIEWER MODAL ── */}
      {viewer3D && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setViewer3D(null)}>
          <div style={{ width: 'min(560px, 90vw)', height: 560, background: '#fff', borderRadius: 12, overflow: 'hidden', position: 'relative' }} onClick={e => e.stopPropagation()}>
            <button onClick={() => setViewer3D(null)} style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, background: 'rgba(0,0,0,0.5)', border: 'none', color: '#fff', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
            <div style={{ height: 380 }}>
              <Product3DViewer productName={viewer3D.name} productColor={getProductColor(products.indexOf(viewer3D))} badge={viewer3D.badge} />
            </div>
            <div style={{ padding: '16px 24px' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, marginBottom: 6 }}>{viewer3D.name}</h2>
              <p style={{ fontSize: 13, color: '#888', fontFamily: 'var(--font-body)', marginBottom: 12 }}>{viewer3D.description}</p>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span style={{ fontSize: 18, fontWeight: 600, fontFamily: 'var(--font-body)' }}>${(viewer3D.sale_price || viewer3D.price).toFixed(2)}</span>
                <button onClick={() => { addToCart(viewer3D); setViewer3D(null); setCartOpen(true) }} style={{ flex: 1, background: 'var(--primary)', color: '#fff', border: 'none', padding: '11px 0', cursor: 'pointer', fontSize: 11, letterSpacing: '0.12em', fontFamily: 'var(--font-body)', borderRadius: 3 }}>
                  ADD TO CART
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── ADMIN PANEL ── */}
      {adminOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 400, display: 'flex', alignItems: 'stretch', justifyContent: 'flex-end' }} className="admin-overlay">
          <div style={{ width: 'min(720px, 95vw)', background: '#fff', height: '100vh', display: 'flex', flexDirection: 'column', boxShadow: '-8px 0 40px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
            {/* Admin header */}
            <div style={{ background: 'var(--primary)', color: '#fff', padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Settings size={18} color={accentColor} />
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>Admin Panel</span>
              </div>
              <button onClick={() => { setAdminOpen(false); setAdminAuth(false) }} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            {!adminAuth ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
                <div style={{ textAlign: 'center', maxWidth: 320 }}>
                  <Settings size={40} color={accentColor} style={{ marginBottom: 16 }} />
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 22, marginBottom: 8 }}>Admin Access</h3>
                  <p style={{ color: '#888', fontSize: 13, marginBottom: 24, fontFamily: 'var(--font-body)' }}>Enter your admin password to continue</p>
                  <input type="password" value={adminPw} onChange={e => setAdminPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && adminPw === ADMIN_PASSWORD && setAdminAuth(true)} placeholder="Password"
                    style={{ width: '100%', border: '1.5px solid #ddd', borderRadius: 4, padding: '10px 14px', fontSize: 14, marginBottom: 12, fontFamily: 'var(--font-body)' }} />
                  <button onClick={() => adminPw === ADMIN_PASSWORD ? setAdminAuth(true) : alert('Wrong password')} style={{ width: '100%', background: 'var(--primary)', color: '#fff', border: 'none', padding: '12px 0', cursor: 'pointer', fontSize: 12, letterSpacing: '0.12em', fontFamily: 'var(--font-body)', borderRadius: 4 }}>
                    UNLOCK
                  </button>
                  <p style={{ marginTop: 12, fontSize: 11, color: '#bbb', fontFamily: 'var(--font-body)' }}>Default: admin123</p>
                </div>
              </div>
            ) : (
              <>
                {/* Admin tabs */}
                <div style={{ display: 'flex', borderBottom: '1px solid #eee', overflowX: 'auto' }}>
                  {[
                    { key: 'general', label: 'General', icon: Globe },
                    { key: 'appearance', label: 'Appearance', icon: Palette },
                    { key: 'hero', label: 'Hero', icon: LayoutDashboard },
                    { key: 'products', label: 'Products', icon: Package },
                    { key: 'brands', label: 'Brands', icon: Tag },
                    { key: 'categories', label: 'Categories', icon: ChevronDown },
                  ].map(({ key, label, icon: Icon }) => (
                    <button key={key} onClick={() => setAdminTab(key as any)}
                      style={{ padding: '14px 20px', border: 'none', background: adminTab === key ? '#f8f8f8' : 'transparent', borderBottom: adminTab === key ? `2px solid ${accentColor}` : '2px solid transparent', cursor: 'pointer', fontSize: 11, letterSpacing: '0.1em', fontFamily: 'var(--font-body)', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', color: adminTab === key ? 'var(--primary)' : '#888' }}>
                      <Icon size={13} />{label}
                    </button>
                  ))}
                </div>

                {/* Admin content */}
                <div style={{ flex: 1, overflowY: 'auto', padding: 28 }}>

                  {/* GENERAL */}
                  {adminTab === 'general' && (
                    <div>
                      <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginBottom: 24 }}>General Settings</h3>
                      {[
                        { key: 'site_name', label: 'Website Name' },
                        { key: 'tagline', label: 'Tagline / Slogan' },
                        { key: 'announcement_text', label: 'Announcement Bar Text' },
                        { key: 'contact_email', label: 'Contact Email' },
                        { key: 'contact_phone', label: 'Contact Phone' },
                        { key: 'address', label: 'Address' },
                        { key: 'footer_tagline', label: 'Footer Tagline' },
                        { key: 'instagram_url', label: 'Instagram URL' },
                        { key: 'facebook_url', label: 'Facebook URL' },
                      ].map(({ key, label }) => (
                        <div key={key} style={{ marginBottom: 16 }}>
                          <label style={{ display: 'block', fontSize: 11, color: '#888', letterSpacing: '0.1em', marginBottom: 6, fontFamily: 'var(--font-body)' }}>{label.toUpperCase()}</label>
                          <input value={editSettings[key] || ''} onChange={e => setEditSettings(p => ({ ...p, [key]: e.target.value }))}
                            style={{ width: '100%', border: '1.5px solid #eee', borderRadius: 4, padding: '10px 12px', fontSize: 13, fontFamily: 'var(--font-body)' }} />
                        </div>
                      ))}
                      <button onClick={saveSettings} disabled={saving} style={{ background: accentColor, color: '#fff', border: 'none', padding: '12px 32px', cursor: 'pointer', fontSize: 11, letterSpacing: '0.12em', fontFamily: 'var(--font-body)', borderRadius: 4, marginTop: 8 }}>
                        {saving ? 'SAVING…' : 'SAVE CHANGES'}
                      </button>
                    </div>
                  )}

                  {/* APPEARANCE */}
                  {adminTab === 'appearance' && (
                    <div>
                      <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginBottom: 24 }}>Appearance</h3>
                      {[
                        { key: 'primary_color', label: 'Primary Color' },
                        { key: 'secondary_color', label: 'Secondary Color' },
                        { key: 'accent_color', label: 'Accent Color' },
                      ].map(({ key, label }) => (
                        <div key={key} style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
                          <input type="color" value={editSettings[key] || '#000000'} onChange={e => setEditSettings(p => ({ ...p, [key]: e.target.value }))}
                            style={{ width: 48, height: 48, border: 'none', borderRadius: 4, cursor: 'pointer', padding: 0 }} />
                          <div>
                            <label style={{ display: 'block', fontSize: 11, color: '#888', letterSpacing: '0.1em', marginBottom: 4, fontFamily: 'var(--font-body)' }}>{label.toUpperCase()}</label>
                            <input value={editSettings[key] || ''} onChange={e => setEditSettings(p => ({ ...p, [key]: e.target.value }))}
                              style={{ border: '1.5px solid #eee', borderRadius: 4, padding: '8px 12px', fontSize: 13, fontFamily: 'var(--font-body)', width: 160 }} />
                          </div>
                        </div>
                      ))}
                      <button onClick={saveSettings} disabled={saving} style={{ background: accentColor, color: '#fff', border: 'none', padding: '12px 32px', cursor: 'pointer', fontSize: 11, letterSpacing: '0.12em', fontFamily: 'var(--font-body)', borderRadius: 4, marginTop: 8 }}>
                        {saving ? 'SAVING…' : 'SAVE CHANGES'}
                      </button>
                    </div>
                  )}

                  {/* HERO */}
                  {adminTab === 'hero' && (
                    <div>
                      <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginBottom: 24 }}>Hero Banner</h3>
                      {[
                        { key: 'hero_headline', label: 'Headline' },
                        { key: 'hero_subheadline', label: 'Subheadline' },
                        { key: 'hero_cta_label', label: 'Button Label' },
                      ].map(({ key, label }) => (
                        <div key={key} style={{ marginBottom: 16 }}>
                          <label style={{ display: 'block', fontSize: 11, color: '#888', letterSpacing: '0.1em', marginBottom: 6, fontFamily: 'var(--font-body)' }}>{label.toUpperCase()}</label>
                          <input value={editSettings[key] || ''} onChange={e => setEditSettings(p => ({ ...p, [key]: e.target.value }))}
                            style={{ width: '100%', border: '1.5px solid #eee', borderRadius: 4, padding: '10px 12px', fontSize: 13, fontFamily: 'var(--font-body)' }} />
                        </div>
                      ))}
                      <div style={{ marginBottom: 16 }}>
                        <label style={{ display: 'block', fontSize: 11, color: '#888', letterSpacing: '0.1em', marginBottom: 6, fontFamily: 'var(--font-body)' }}>HERO BACKGROUND COLOR</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <input type="color" value={editSettings.hero_bg_color || '#0a0a0a'} onChange={e => setEditSettings(p => ({ ...p, hero_bg_color: e.target.value }))}
                            style={{ width: 48, height: 40, border: 'none', borderRadius: 4, cursor: 'pointer', padding: 0 }} />
                          <input value={editSettings.hero_bg_color || ''} onChange={e => setEditSettings(p => ({ ...p, hero_bg_color: e.target.value }))}
                            style={{ border: '1.5px solid #eee', borderRadius: 4, padding: '8px 12px', fontSize: 13, fontFamily: 'var(--font-body)', width: 160 }} />
                        </div>
                      </div>
                      <button onClick={saveSettings} disabled={saving} style={{ background: accentColor, color: '#fff', border: 'none', padding: '12px 32px', cursor: 'pointer', fontSize: 11, letterSpacing: '0.12em', fontFamily: 'var(--font-body)', borderRadius: 4, marginTop: 8 }}>
                        {saving ? 'SAVING…' : 'SAVE CHANGES'}
                      </button>
                    </div>
                  )}

                  {/* PRODUCTS */}
                  {adminTab === 'products' && (
                    <div>
                      <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginBottom: 20 }}>Product Management</h3>
                      {/* Add/Edit form */}
                      <div style={{ background: '#f8f8f8', borderRadius: 8, padding: 20, marginBottom: 28 }}>
                        <h4 style={{ fontSize: 13, letterSpacing: '0.1em', marginBottom: 16, fontFamily: 'var(--font-body)', color: '#555' }}>
                          {editingProduct ? 'EDIT PRODUCT' : 'ADD NEW PRODUCT'}
                        </h4>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                          {[
                            { key: 'name', label: 'Product Name', full: true },
                            { key: 'price', label: 'Price ($)', type: 'number' },
                            { key: 'sale_price', label: 'Sale Price ($)', type: 'number' },
                            { key: 'image_url', label: 'Image URL', full: true },
                            { key: 'description', label: 'Description', full: true },
                          ].map(({ key, label, type, full }) => (
                            <div key={key} style={{ gridColumn: full ? '1/-1' : undefined }}>
                              <label style={{ display: 'block', fontSize: 10, color: '#888', letterSpacing: '0.1em', marginBottom: 4, fontFamily: 'var(--font-body)' }}>{label.toUpperCase()}</label>
                              <input type={type || 'text'} value={(newProduct as any)[key] || ''} onChange={e => setNewProduct(p => ({ ...p, [key]: type === 'number' ? parseFloat(e.target.value) || '' : e.target.value }))}
                                style={{ width: '100%', border: '1.5px solid #e0e0e0', borderRadius: 4, padding: '9px 12px', fontSize: 13, fontFamily: 'var(--font-body)', background: '#fff' }} />
                            </div>
                          ))}
                          <div>
                            <label style={{ display: 'block', fontSize: 10, color: '#888', letterSpacing: '0.1em', marginBottom: 4, fontFamily: 'var(--font-body)' }}>CATEGORY</label>
                            <select value={(newProduct as any).category_id || ''} onChange={e => setNewProduct(p => ({ ...p, category_id: e.target.value }))}
                              style={{ width: '100%', border: '1.5px solid #e0e0e0', borderRadius: 4, padding: '9px 12px', fontSize: 13, fontFamily: 'var(--font-body)', background: '#fff' }}>
                              <option value="">Select…</option>
                              {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: 10, color: '#888', letterSpacing: '0.1em', marginBottom: 4, fontFamily: 'var(--font-body)' }}>BRAND</label>
                            <select value={(newProduct as any).brand_id || ''} onChange={e => setNewProduct(p => ({ ...p, brand_id: e.target.value }))}
                              style={{ width: '100%', border: '1.5px solid #e0e0e0', borderRadius: 4, padding: '9px 12px', fontSize: 13, fontFamily: 'var(--font-body)', background: '#fff' }}>
                              <option value="">Select…</option>
                              {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: 10, color: '#888', letterSpacing: '0.1em', marginBottom: 4, fontFamily: 'var(--font-body)' }}>BADGE</label>
                            <select value={(newProduct as any).badge || 'None'} onChange={e => setNewProduct(p => ({ ...p, badge: e.target.value }))}
                              style={{ width: '100%', border: '1.5px solid #e0e0e0', borderRadius: 4, padding: '9px 12px', fontSize: 13, fontFamily: 'var(--font-body)', background: '#fff' }}>
                              {['None', 'New', 'Sale', 'Hot'].map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                          <button onClick={saveProduct} disabled={saving} style={{ background: accentColor, color: '#fff', border: 'none', padding: '10px 24px', cursor: 'pointer', fontSize: 11, letterSpacing: '0.1em', fontFamily: 'var(--font-body)', borderRadius: 4 }}>
                            {saving ? 'SAVING…' : editingProduct ? 'UPDATE' : 'ADD PRODUCT'}
                          </button>
                          {editingProduct && (
                            <button onClick={() => { setEditingProduct(null); setNewProduct({}) }} style={{ background: 'none', border: '1.5px solid #ddd', padding: '10px 20px', cursor: 'pointer', fontSize: 11, letterSpacing: '0.1em', fontFamily: 'var(--font-body)', borderRadius: 4 }}>
                              CANCEL
                            </button>
                          )}
                        </div>
                      </div>
                      {/* Products list */}
                      <div>
                        {products.map(p => (
                          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid #f0f0f0' }}>
                            {p.image_url && <img src={p.image_url} alt={p.name} style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 4, flexShrink: 0 }} />}
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                              <div style={{ fontSize: 11, color: '#999', fontFamily: 'var(--font-body)' }}>${p.price} • {(p as any).categories?.label}</div>
                            </div>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button onClick={() => { setEditingProduct(p); setNewProduct(p); setAdminTab('products') }} style={{ background: 'none', border: '1px solid #ddd', borderRadius: 3, padding: '5px 8px', cursor: 'pointer' }}><Edit2 size={12} /></button>
                              <button onClick={() => toggleProductVisibility(p.id, p.visible)} style={{ background: 'none', border: '1px solid #ddd', borderRadius: 3, padding: '5px 8px', cursor: 'pointer' }}>{p.visible ? <Eye size={12} /> : <EyeOff size={12} color="#bbb" />}</button>
                              <button onClick={() => deleteProduct(p.id)} style={{ background: 'none', border: '1px solid #fecaca', borderRadius: 3, padding: '5px 8px', cursor: 'pointer' }}><Trash2 size={12} color="#dc2626" /></button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* BRANDS */}
                  {adminTab === 'brands' && (
                    <div>
                      <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginBottom: 20 }}>Brand Management</h3>
                      <div style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
                        <input value={newBrand} onChange={e => setNewBrand(e.target.value)} placeholder="Brand name…"
                          style={{ flex: 1, border: '1.5px solid #eee', borderRadius: 4, padding: '10px 12px', fontSize: 13, fontFamily: 'var(--font-body)' }} />
                        <button onClick={saveBrand} style={{ background: accentColor, color: '#fff', border: 'none', padding: '10px 20px', cursor: 'pointer', fontSize: 11, letterSpacing: '0.1em', fontFamily: 'var(--font-body)', borderRadius: 4 }}>ADD</button>
                      </div>
                      {brands.map(b => (
                        <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #f0f0f0' }}>
                          <span style={{ fontFamily: 'var(--font-body)', fontWeight: 500 }}>{b.name}</span>
                          <button onClick={() => deleteBrand(b.id)} style={{ background: 'none', border: '1px solid #fecaca', borderRadius: 3, padding: '5px 8px', cursor: 'pointer' }}><Trash2 size={12} color="#dc2626" /></button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* CATEGORIES */}
                  {adminTab === 'categories' && (
                    <div>
                      <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginBottom: 20 }}>Categories</h3>
                      {categories.map(c => (
                        <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', borderBottom: '1px solid #f0f0f0' }}>
                          <div>
                            <div style={{ fontFamily: 'var(--font-body)', fontWeight: 500 }}>{c.label}</div>
                            <div style={{ fontSize: 11, color: '#bbb', fontFamily: 'var(--font-body)' }}>{c.slug}</div>
                          </div>
                          <button onClick={() => toggleCategory(c.id, c.enabled)} style={{ background: c.enabled ? '#dcfce7' : '#f1f5f9', border: 'none', borderRadius: 20, padding: '6px 14px', cursor: 'pointer', fontSize: 11, fontFamily: 'var(--font-body)', color: c.enabled ? '#16a34a' : '#94a3b8', fontWeight: 500 }}>
                            {c.enabled ? 'ENABLED' : 'DISABLED'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 768px) {
          .hidden-mobile { display: none !important; }
        }
      `}</style>
    </>
  )
}

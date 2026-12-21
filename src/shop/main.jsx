import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import AuthProvider from '../auth/AuthProvider'
import Fresh from './components/Fresh'
import Layout from './components/Layout'
import { OWN_PICTURE, productUrl, ROUTES } from './data/content'
import About from './pages/About'
import Account from './pages/Account'
import Ai from './pages/Ai'
import Category from './pages/Category'
import Checkout from './pages/Checkout'
import Gallery from './pages/Gallery'
import NotFound from './pages/NotFound'
import Order from './pages/Order'
import Product from './pages/Product'
import { trackZoomDirectionOnHistory } from './transitions'

// Shared design tokens + fonts first, then the shop's own layer on top.
import '../styles/styles.css'
import 'lenis/dist/lenis.css'
import './styles/shop.css'
import './styles/gallery.css'

// The addresses from when every page was its own .html file. They are only ever the first address of a visit.
const { hash, search } = window.location
const query = new URLSearchParams(search)
const moved = (path, to) => ({ path, element: <Navigate to={to} replace /> })

trackZoomDirectionOnHistory() // before the router, so its popstate listener runs after ours

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: ROUTES.main, element: <Gallery /> },
      { path: ROUTES.about, element: <About /> },
      { path: ROUTES.ai, element: <Ai /> },
      { path: ROUTES.account, element: <Account /> },
      { path: ROUTES.checkout, element: <Checkout /> },
      { path: `${ROUTES.orders}/:id`, element: <Order /> },
      // Admin pages are fetched only when opened, so visitors never download them. AdminLayout lets only admins in;
      // the backend checks the admin role on every /api/admin call regardless.
      {
        path: ROUTES.admin,
        lazy: async () => ({ Component: (await import('../admin/AdminLayout')).default }),
        children: [
          { index: true, lazy: async () => ({ Component: (await import('../admin/ProductList')).default }) },
          { path: 'products/new', lazy: async () => ({ Component: (await import('../admin/ProductEditor')).default }) },
          { path: 'products/:id', lazy: async () => ({ Component: (await import('../admin/ProductEditor')).default }) },
          { path: 'orders', lazy: async () => ({ Component: (await import('../admin/OrderList')).default }) },
          { path: 'ai', lazy: async () => ({ Component: (await import('../admin/AiImages')).default }) },
          { path: 'orders/:id', lazy: async () => ({ Component: (await import('../admin/OrderDetail')).default }) },
        ],
      },
      { path: ROUTES.category, element: <Fresh page={Category} /> },
      { path: `${ROUTES.category}/:id`, element: <Fresh page={Product} /> },
      moved('/index.html', ROUTES.main),
      moved('/shop/about.html', ROUTES.about + hash),
      moved('/shop/category.html', ROUTES.category),
      moved('/shop/product.html', productUrl({ id: query.get('item') ?? OWN_PICTURE.id, size: query.get('size') })),
      { path: '*', element: <NotFound /> },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
)

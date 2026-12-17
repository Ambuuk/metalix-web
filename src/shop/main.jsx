import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import Fresh from './components/Fresh'
import Layout from './components/Layout'
import { OWN_PICTURE, productUrl, ROUTES } from './data/content'
import About from './pages/About'
import Category from './pages/Category'
import Gallery from './pages/Gallery'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import Product from './pages/Product'

// Shared design tokens + fonts first, then the shop's own layer on top.
import '../styles/styles.css'
import 'lenis/dist/lenis.css'
import './styles/shop.css'
import './styles/gallery.css'

// The addresses from when every page was its own .html file. They are only ever the first address of a visit.
const { hash, search } = window.location
const query = new URLSearchParams(search)
const moved = (path, to) => ({ path, element: <Navigate to={to} replace /> })

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: ROUTES.main, element: <Gallery /> },
      { path: ROUTES.about, element: <About /> },
      { path: ROUTES.home, element: <Fresh page={Home} /> },
      { path: ROUTES.category, element: <Fresh page={Category} /> },
      { path: `${ROUTES.category}/:id`, element: <Fresh page={Product} /> },
      moved('/index.html', ROUTES.main),
      moved('/shop/index.html', ROUTES.home),
      moved('/shop/about.html', ROUTES.about + hash),
      moved('/shop/category.html', ROUTES.category),
      moved('/shop/product.html', productUrl({ id: query.get('item') ?? OWN_PICTURE.id, size: query.get('size') })),
      { path: '*', element: <NotFound /> },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)

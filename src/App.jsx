import { BrowserRouter,Routes,Route,Navigate,Outlet,Link } from 'react-router-dom';
import { Providers,useAuth } from './context';
import Layout from './components/Layout';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Catalog from './pages/Catalog';
import Rentals from './pages/Rentals';
import Profile from './pages/Profile';
import { Fleet,Categories } from './pages/Admin';
import { Empty } from './components/UI';

function Protected({admin=false}) { const {user}=useAuth();return !user?<Navigate to="/login" replace/>:admin&&user.perfil!=='admin'?<Navigate to="/inicio" replace/>:<Outlet/>; }
function Landing(){const {user}=useAuth();return <Navigate to={user?'/inicio':'/login'} replace/>;}
export default function App(){return <Providers><BrowserRouter><Routes><Route path="/" element={<Landing/>}/><Route path="/login" element={<Auth/>}/><Route path="/cadastro" element={<Auth register/>}/><Route element={<Protected/>}><Route element={<Layout/>}><Route path="/inicio" element={<Dashboard/>}/><Route path="/veiculos" element={<Catalog/>}/><Route path="/locacoes" element={<Rentals/>}/><Route path="/perfil" element={<Profile/>}/><Route element={<Protected admin/>}><Route path="/admin/frota" element={<Fleet/>}/><Route path="/admin/categorias" element={<Categories/>}/></Route><Route path="*" element={<Empty title="Esse caminho não existe." action={<Link className="button button-primary" to="/inicio">Voltar ao início</Link>}>Vamos encontrar uma nova direção.</Empty>}/></Route></Route></Routes></BrowserRouter></Providers>;}

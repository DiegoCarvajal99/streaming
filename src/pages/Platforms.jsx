import { useState, useEffect } from 'react';
import { usePageReady } from '../utils/pageReady';
import { collection, addDoc, getDocs, updateDoc, deleteDoc, deleteField, doc } from 'firebase/firestore';
import { db } from '../firebase';
import PriceImageGenerator from '../components/PriceImageGenerator';
import ConfirmModal from '../components/ConfirmModal';
import { normalizePlatforms } from '../utils/platformUtils';
import { 
  PlusCircle, Search, X, ChevronDown, 
  Clock, Image as ImageIcon, Edit3, FileImage, Layers, AlertCircle
} from 'lucide-react';

const EMPTY_FORM = {
  nombre: '', vigenciaDias: '', precioCompra: '', precioVentaFinal: '', precioVentaDistribuidor: '', imagenUrl: '', activa: true
};

export default function Platforms() {
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  usePageReady(loaded);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [alertMsg, setAlertMsg] = useState('');

  const [confirmModal, setConfirmModal] = useState({ isOpen: false, kind: null });

  const [filterType, setFilterType] = useState('Todos');
  const [filterStatus, setFilterStatus] = useState('Todos');

  const [formData, setFormData] = useState(EMPTY_FORM);

  const formatDisplayPrice = (num) => {
    if (num === null || num === undefined) return '0';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const formatNumber = (num) => {
    if (!num && num !== 0) return '';
    const clean = num.toString().replace(/\D/g, "");
    if (clean === '') return '';
    return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const parseNumber = (str) => {
    if (!str) return 0;
    return Number(str.toString().replace(/\./g, "")) || 0;
  };

  const fetchPlatforms = async () => {
    const querySnapshot = await getDocs(collection(db, 'plataformas'));
    const data = querySnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    setPlatforms(normalizePlatforms(data));
  };

  useEffect(() => { fetchPlatforms().catch(console.error).finally(() => setLoaded(true)); }, []);

  const legacyPlatforms = platforms.filter(p => p.legacy);

  const handleOpenModal = (platform = null) => {
    setErrorMsg('');
    if (platform) {
      setEditingPlatform(platform);
      setFormData({
        nombre: platform.nombre, vigenciaDias: platform.vigenciaDias,
        precioCompra: formatNumber(platform.precioCompra),
        precioVentaFinal: platform.precioVentaFinal ? formatNumber(platform.precioVentaFinal) : '',
        precioVentaDistribuidor: platform.precioVentaDistribuidor ? formatNumber(platform.precioVentaDistribuidor) : '',
        imagenUrl: platform.imagenUrl || '', activa: platform.activa
      });
    } else {
      setEditingPlatform(null);
      setFormData(EMPTY_FORM);
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => setIsModalOpen(false);

  const handleSubmitPrompt = (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!parseNumber(formData.precioVentaFinal) && !parseNumber(formData.precioVentaDistribuidor)) {
      setErrorMsg('Debes configurar al menos un precio de venta (Cliente Final o Distribuidor).');
      return;
    }
    if (!editingPlatform) {
      const exists = platforms.some(p => p.nombre.trim().toUpperCase() === formData.nombre.trim().toUpperCase());
      if (exists) {
        setErrorMsg('Ya existe una plataforma con ese nombre. Edítala para configurar sus precios.');
        return;
      }
    }
    if (editingPlatform) setConfirmModal({ isOpen: true, kind: 'edit' });
    else executeSave();
  };

  // Guarda una plataforma en formato unificado. Si venía de documentos anteriores, elimina los duplicados.
  const persistUnified = async (entry) => {
    const payload = {
      nombre: entry.nombre,
      vigenciaDias: Number(entry.vigenciaDias),
      precioCompra: entry.precioCompra,
      precioVentaFinal: entry.precioVentaFinal,
      precioVentaDistribuidor: entry.precioVentaDistribuidor,
      imagenUrl: entry.imagenUrl || 'https://via.placeholder.com/400x225?text=No+Logo',
      activa: entry.activa,
      legacyIds: entry.legacyIds,
      tipo: deleteField(),
      precioVenta: deleteField()
    };
    await updateDoc(doc(db, 'plataformas', entry.id), payload);
    for (const otherId of entry.docIds) {
      if (otherId !== entry.id) await deleteDoc(doc(db, 'plataformas', otherId));
    }
  };

  const executeSave = async () => {
    setLoading(true);
    setConfirmModal({ isOpen: false, kind: null });
    try {
      const values = {
        nombre: formData.nombre, vigenciaDias: Number(formData.vigenciaDias),
        precioCompra: parseNumber(formData.precioCompra),
        precioVentaFinal: parseNumber(formData.precioVentaFinal),
        precioVentaDistribuidor: parseNumber(formData.precioVentaDistribuidor),
        imagenUrl: formData.imagenUrl, activa: formData.activa
      };
      if (editingPlatform) {
        await persistUnified({ ...editingPlatform, ...values });
      } else {
        await addDoc(collection(db, 'plataformas'), {
          ...values,
          imagenUrl: values.imagenUrl || 'https://via.placeholder.com/400x225?text=No+Logo',
          legacyIds: []
        });
      }
      handleCloseModal();
      await fetchPlatforms();
    } catch (error) { console.error(error); setErrorMsg('Error al guardar: ' + error.message); } finally { setLoading(false); }
  };

  const executeUnify = async () => {
    setLoading(true);
    setConfirmModal({ isOpen: false, kind: null });
    try {
      for (const entry of legacyPlatforms) await persistUnified(entry);
      await fetchPlatforms();
    } catch (error) { console.error(error); setAlertMsg('Error al unificar: ' + error.message); } finally { setLoading(false); }
  };

  const filteredPlatforms = platforms.filter(p => {
    const matchesSearch = p.nombre.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'Todos' ||
      (filterType === 'Final' ? p.precioVentaFinal > 0 : p.precioVentaDistribuidor > 0);
    const matchesStatus = filterStatus === 'Todos' || (filterStatus === 'Activas' ? p.activa : !p.activa);
    return matchesSearch && matchesType && matchesStatus;
  });

  const mergeCount = legacyPlatforms.filter(p => p.docIds.length > 1).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-4xl font-black tracking-tight text-white uppercase">Plataformas</h2>
          <p className="text-slate-500 mt-1 font-medium italic">Gestión de inventario y segmentación de servicios.</p>
        </div>
        <div className="flex flex-wrap gap-4">
          {legacyPlatforms.length > 0 && (
            <button 
              onClick={() => setConfirmModal({ isOpen: true, kind: 'unify' })} 
              className="flex items-center gap-2 bg-amber-500/10 hover:bg-amber-500 text-amber-400 hover:text-white font-black py-4 px-8 rounded-3xl shadow-xl transition-all active:scale-95 uppercase text-xs tracking-widest border border-amber-500/30"
            >
              <Layers size={20} /> Unificar Tarjetas ({legacyPlatforms.length})
            </button>
          )}
          <button 
            onClick={() => setIsImageModalOpen(true)} 
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-black py-4 px-8 rounded-3xl shadow-xl transition-all active:scale-95 uppercase text-xs tracking-widest border border-slate-700"
          >
            <FileImage size={20} /> Catálogo
          </button>
          <button onClick={() => handleOpenModal()} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 px-8 rounded-3xl shadow-xl transition-all active:scale-95 uppercase text-xs tracking-widest">
            <PlusCircle size={22} /> Nueva Plataforma
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="relative flex-1 group">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-indigo-400 transition-colors" size={20} />
          <input type="text" placeholder="Buscar por nombre..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-14 pr-6 py-4 text-white font-bold outline-none focus:ring-2 focus:ring-indigo-500/20" />
        </div>
        <div className="flex gap-4">
          <div className="relative min-w-[160px]">
             <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-2xl px-5 py-4 text-white text-[10px] font-black uppercase appearance-none cursor-pointer pr-10 focus:ring-2 focus:ring-indigo-500/10">
               <option value="Todos">Segmentos</option>
               <option value="Final">Cliente Final</option>
               <option value="Distribuidor">Distribuidor</option>
             </select>
             <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
          </div>
          <div className="relative min-w-[160px]">
             <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-2xl px-5 py-4 text-white text-[10px] font-black uppercase appearance-none cursor-pointer pr-10 focus:ring-2 focus:ring-indigo-500/10"><option value="Todos">Estados</option><option value="Activas">Activas</option><option value="Inactivas">Inactivas</option></select>
             <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-8">
        {filteredPlatforms.map(platform => (
          <div key={platform.id} className={`group bg-slate-900/80 rounded-[40px] border border-slate-800 overflow-hidden hover:border-indigo-500/40 transition-all duration-500 flex flex-col ${!platform.activa ? 'opacity-40 grayscale' : ''}`}>
            <div className="relative h-44">
              <img src={platform.imagenUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" onError={(e) => e.target.src = 'https://via.placeholder.com/400x225?text=' + platform.nombre} />
              <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
                {platform.precioVentaFinal > 0 && (
                  <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full border border-white/10 backdrop-blur-md shadow-xl bg-purple-600/80 text-white">Final</span>
                )}
                {platform.precioVentaDistribuidor > 0 && (
                  <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full border border-white/10 backdrop-blur-md shadow-xl bg-blue-600/80 text-white">Distribuidor</span>
                )}
              </div>
            </div>
            <div className="p-8 flex-1 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <h3 className="text-xl font-black text-white truncate group-hover:text-indigo-400 transition-colors uppercase tracking-tighter">{platform.nombre}</h3>
                <div className="border-t border-slate-800 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-slate-300 font-bold"><Clock size={12}/><span className="text-xs">{platform.vigenciaDias} días</span></div>
                    <div className="text-right">
                      <p className="text-[8px] font-black uppercase text-slate-600 tracking-widest">Compra</p>
                      <p className="font-black text-rose-400 text-sm tracking-tighter">${formatDisplayPrice(platform.precioCompra)}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-950/40 rounded-xl p-2 text-center">
                      <p className="text-[8px] font-black uppercase text-purple-400 tracking-widest">Final</p>
                      <p className="font-black text-emerald-400 text-base tracking-tighter">{platform.precioVentaFinal > 0 ? `$${formatDisplayPrice(platform.precioVentaFinal)}` : '—'}</p>
                    </div>
                    <div className="bg-slate-950/40 rounded-xl p-2 text-center">
                      <p className="text-[8px] font-black uppercase text-blue-400 tracking-widest">Distrib.</p>
                      <p className="font-black text-emerald-400 text-base tracking-tighter">{platform.precioVentaDistribuidor > 0 ? `$${formatDisplayPrice(platform.precioVentaDistribuidor)}` : '—'}</p>
                    </div>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => handleOpenModal(platform)} 
                className="w-full flex items-center justify-center gap-2 py-4 bg-slate-800 hover:bg-indigo-600 hover:text-white rounded-2xl transition-all font-black text-[10px] uppercase tracking-[0.2em] shadow-lg group/btn active:scale-95 border border-slate-700/50 hover:border-transparent"
              >
                <Edit3 size={14} className="group-hover/btn:scale-110 transition-transform duration-500" />
                Editar
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-sm"></div>
          <div className="relative w-full max-w-lg bg-slate-900 rounded-[40px] border border-slate-800 shadow-2xl animate-in zoom-in-95 duration-300 my-auto max-h-[90vh] flex flex-col font-sans">
            <div className="flex items-center justify-between p-8 border-b border-slate-800 shrink-0">
              <h3 className="text-2xl font-black tracking-tight uppercase">{editingPlatform ? 'Editar Plataforma' : 'Nueva Plataforma'}</h3>
              <button onClick={handleCloseModal} className="p-2 hover:bg-slate-800 rounded-xl transition-all"><X size={24} /></button>
            </div>
            
            <form onSubmit={handleSubmitPrompt} className="p-8 space-y-8 overflow-y-auto scrollbar-hide">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 ml-2 tracking-widest leading-none">Nombre</label>
                <input required placeholder="Netflix" value={formData.nombre} onChange={e => setFormData({...formData, nombre: e.target.value.toUpperCase()})} className="w-full bg-slate-800 border border-slate-700 rounded-2xl px-5 py-4 text-white font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all" />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 ml-2 tracking-widest leading-none">URL Imagen</label>
                <div className="relative">
                  <ImageIcon className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600" size={16} />
                  <input type="url" placeholder="https://ejemplo.com/logo.png" value={formData.imagenUrl} onChange={e => setFormData({...formData, imagenUrl: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-2xl pl-12 pr-5 py-4 text-white font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 ml-2 tracking-widest leading-none">Vigencia</label>
                  <input required type="number" placeholder="30" value={formData.vigenciaDias} onChange={e => setFormData({...formData, vigenciaDias: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-2xl px-5 py-4 text-white font-bold focus:ring-2 focus:ring-indigo-500/20" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 ml-2 tracking-widest leading-none">Estado</label>
                  <div className="flex items-center justify-between p-4 bg-slate-800 border border-slate-700 rounded-2xl h-[58px]">
                    <span className={`text-[10px] font-black uppercase ${formData.activa ? 'text-emerald-400' : 'text-slate-500'}`}>{formData.activa ? 'ACTIVA' : 'INACTIVA'}</span>
                    <button type="button" onClick={() => setFormData({...formData, activa: !formData.activa})} className={`w-12 h-6 flex items-center rounded-full p-1 transition-all ${formData.activa ? 'bg-indigo-600' : 'bg-slate-600'}`}>
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-all ${formData.activa ? 'translate-x-6' : 'translate-x-0'}`}></div>
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 ml-2 tracking-widest leading-none">Precio Compra (igual para ambos)</label>
                <div className="relative">
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 font-bold">$</span>
                  <input required type="text" placeholder="15.000" value={formData.precioCompra} onChange={e => setFormData({...formData, precioCompra: formatNumber(e.target.value)})} className="w-full bg-slate-800 border border-slate-700 rounded-2xl pl-10 pr-5 py-4 text-white font-bold transition-all" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-purple-400 ml-2 tracking-widest leading-none">Venta Cliente Final</label>
                  <div className="relative">
                    <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 font-bold">$</span>
                    <input type="text" placeholder="Vacío = no se vende" value={formData.precioVentaFinal} onChange={e => setFormData({...formData, precioVentaFinal: formatNumber(e.target.value)})} className="w-full bg-slate-800 border border-slate-700 rounded-2xl pl-10 pr-5 py-4 text-white font-bold transition-all placeholder:text-[10px] placeholder:text-slate-600" />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-blue-400 ml-2 tracking-widest leading-none">Venta Distribuidor</label>
                  <div className="relative">
                    <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 font-bold">$</span>
                    <input type="text" placeholder="Vacío = no se vende" value={formData.precioVentaDistribuidor} onChange={e => setFormData({...formData, precioVentaDistribuidor: formatNumber(e.target.value)})} className="w-full bg-slate-800 border border-slate-700 rounded-2xl pl-10 pr-5 py-4 text-white font-bold transition-all placeholder:text-[10px] placeholder:text-slate-600" />
                  </div>
                </div>
              </div>
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest -mt-4 ml-2">Si dejas un precio de venta vacío, la plataforma no aparecerá para ese segmento.</p>

              {errorMsg && (
                <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-xs font-bold">
                  <AlertCircle size={16} /> {errorMsg}
                </div>
              )}

              <div className="flex gap-4 pt-4 shrink-0 mt-auto">
                <button type="button" onClick={handleCloseModal} className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 text-slate-400 font-black rounded-2xl transition-all uppercase tracking-widest text-[10px]">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-2xl shadow-xl transition-all uppercase tracking-widest text-[10px]">
                  {loading ? '...' : (editingPlatform ? 'Guardar' : 'Registrar')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 font-sans">
          <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-md animate-in fade-in"></div>
          <div className="relative w-full max-w-lg bg-slate-900 rounded-[40px] border border-slate-800 p-10 shadow-3xl text-center space-y-8 animate-in zoom-in-95 duration-300 my-auto max-h-[90vh] overflow-y-auto">
            {confirmModal.kind === 'edit' ? (
              <div className="flex flex-col items-center gap-6">
                <div className="p-8 rounded-3xl bg-indigo-500/10 text-indigo-500"><Edit3 size={40} /></div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black uppercase">Confirmar Edición</h3>
                  <p className="text-slate-500 font-medium px-4">
                    ¿Estás seguro de editar esta plataforma? Los cambios se aplicarán inmediatamente.
                    {editingPlatform?.docIds?.length > 1 && ' Además se unificarán sus tarjetas duplicadas en una sola.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-6">
                <div className="p-8 rounded-3xl bg-amber-500/10 text-amber-500"><Layers size={40} /></div>
                <div className="space-y-3">
                  <h3 className="text-2xl font-black uppercase">Unificar Tarjetas</h3>
                  <p className="text-slate-500 font-medium px-4 text-sm">
                    Se convertirán {legacyPlatforms.length} plataformas al formato unificado
                    {mergeCount > 0 ? ` y se fusionarán ${mergeCount} pares (Final + Distribuidor).` : '.'} Tus ventas anteriores seguirán funcionando.
                  </p>
                  <div className="max-h-48 overflow-y-auto text-left space-y-1 bg-slate-950/40 rounded-2xl p-4">
                    {legacyPlatforms.map(p => (
                      <div key={p.id} className="text-[10px] font-bold uppercase text-slate-300">
                        {p.nombre}
                        <span className="text-slate-500"> — {p.docIds.length > 1 ? 'une Final + Distribuidor' : 'se convierte'}</span>
                        {p.compraConflict && (
                          <span className="text-amber-400"> · compra distinta (Final ${formatDisplayPrice(p.compraConflict.final)} / Dist ${formatDisplayPrice(p.compraConflict.distribuidor)}), se usará la de Final</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div className="flex gap-4 pt-4">
               <button onClick={() => setConfirmModal({ isOpen: false, kind: null })} className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 text-white font-black rounded-2xl transition-all text-xs uppercase tracking-widest">Volver</button>
               <button onClick={confirmModal.kind === 'edit' ? executeSave : executeUnify} disabled={loading} className="flex-1 py-4 bg-indigo-600 text-white font-black rounded-2xl shadow-xl active:scale-95 transition-all text-xs uppercase tracking-widest">{loading ? '...' : 'Confirmar'}</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!alertMsg}
        color="red"
        title="Error"
        message={alertMsg}
        showCancel={false}
        confirmText="Entendido"
        onConfirm={() => setAlertMsg('')}
        onCancel={() => setAlertMsg('')}
      />

      <PriceImageGenerator 
        isOpen={isImageModalOpen} 
        onClose={() => setIsImageModalOpen(false)} 
        platforms={platforms} 
      />
    </div>
  );
}

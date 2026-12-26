import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_PROMO } from './platformUtils';

// Configuración de la promo guardada en Firestore (config/promo); mientras no exista, la de fábrica
export default function usePromo() {
  const [promo, setPromo] = useState(DEFAULT_PROMO);
  useEffect(() => onSnapshot(doc(db, 'config', 'promo'), (s) => { if (s.exists()) setPromo({ ...DEFAULT_PROMO, ...s.data() }); }, console.error), []);
  return promo;
}

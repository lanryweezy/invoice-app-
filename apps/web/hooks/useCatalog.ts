import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { db, doc, setDoc, deleteDoc, collection, getDocs } from '../services/firebase';
import { generateSecureId } from '../utils/crypto';

export interface CatalogItem {
  id: string;
  description: string;
  price: number;
  unitOfMeasure?: string;
  taxCategory?: 'Standard' | 'ZeroRated' | 'Exempt';
  hsnCode?: string;
  updatedAt: string;
}

const STORAGE_KEY = 'invoiceapp_catalog_v1';

function loadLocalCatalog(): CatalogItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CatalogItem[]) : [];
  } catch {
    return [];
  }
}

function saveLocalCatalog(items: CatalogItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function useCatalog() {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<CatalogItem[]>(() => loadLocalCatalog());

  useEffect(() => {
    if (!user || !db) return;
    let active = true;

    getDocs(collection(db, 'users', user.uid, 'catalog'))
      .then((snap) => {
        if (!active || snap.empty) return;
        const remote: CatalogItem[] = [];
        snap.forEach((d) => {
          const data = d.data() as CatalogItem;
          if (data?.description) {
            remote.push({ ...data, id: d.id });
          }
        });
        if (remote.length > 0) {
          const local = loadLocalCatalog();
          const mergedMap = new Map<string, CatalogItem>();
          for (const item of local) mergedMap.set(item.description.toLowerCase(), item);
          for (const item of remote) mergedMap.set(item.description.toLowerCase(), item);
          const merged = Array.from(mergedMap.values());
          setCatalog(merged);
          saveLocalCatalog(merged);
        }
      })
      .catch(() => {
        // Offline fallback uses localStorage
      });

    return () => {
      active = false;
    };
  }, [user]);

  const saveCatalogItem = useCallback(
    (input: { description: string; price: number | ''; unitOfMeasure?: string; taxCategory?: 'Standard' | 'ZeroRated' | 'Exempt'; hsnCode?: string }): CatalogItem | null => {
      const desc = (input.description || '').trim();
      const price = Number(input.price) || 0;
      if (!desc) return null;

      const now = new Date().toISOString();
      let saved: CatalogItem | null = null;

      setCatalog((prev) => {
        const existingIdx = prev.findIndex((c) => c.description.toLowerCase() === desc.toLowerCase());
        const item: CatalogItem = {
          id: existingIdx >= 0 ? prev[existingIdx].id : `cat-${generateSecureId(10)}`,
          description: desc,
          price,
          unitOfMeasure: input.unitOfMeasure || 'PCS',
          taxCategory: input.taxCategory || 'Standard',
          hsnCode: input.hsnCode,
          updatedAt: now,
        };
        saved = item;

        const next = existingIdx >= 0
          ? prev.map((c, idx) => (idx === existingIdx ? item : c))
          : [item, ...prev];
        saveLocalCatalog(next);

        if (user && db) {
          setDoc(doc(db, 'users', user.uid, 'catalog', item.id), item, { merge: true }).catch(() => {});
        }
        return next;
      });

      return saved;
    },
    [user]
  );

  const removeCatalogItem = useCallback(
    (id: string) => {
      setCatalog((prev) => {
        const next = prev.filter((c) => c.id !== id);
        saveLocalCatalog(next);
        return next;
      });
      if (user && db) {
        deleteDoc(doc(db, 'users', user.uid, 'catalog', id)).catch(() => {});
      }
    },
    [user]
  );

  return {
    catalog,
    saveCatalogItem,
    removeCatalogItem,
  };
}

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCatalog } from './useCatalog';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('../services/firebase', () => ({
  db: null,
  doc: vi.fn(),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  collection: vi.fn(),
  getDocs: vi.fn(),
}));

describe('useCatalog', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('saves items to state and localStorage', () => {
    const { result } = renderHook(() => useCatalog());
    expect(result.current.catalog).toEqual([]);

    act(() => {
      result.current.saveCatalogItem({
        description: 'Website Design',
        price: 250000,
        unitOfMeasure: 'SET',
        taxCategory: 'Standard',
      });
    });

    expect(result.current.catalog).toHaveLength(1);
    expect(result.current.catalog[0].description).toBe('Website Design');
    expect(result.current.catalog[0].price).toBe(250000);

    const persisted = JSON.parse(localStorage.getItem('invoiceapp_catalog_v1') || '[]');
    expect(persisted).toHaveLength(1);
    expect(persisted[0].description).toBe('Website Design');
  });

  it('updates existing item in place when description matches case-insensitively', () => {
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.saveCatalogItem({ description: 'Solar Inverter 5kVA', price: 850000 });
    });
    const originalId = result.current.catalog[0].id;

    act(() => {
      result.current.saveCatalogItem({ description: 'solar inverter 5kva', price: 920000 });
    });

    expect(result.current.catalog).toHaveLength(1);
    expect(result.current.catalog[0].id).toBe(originalId);
    expect(result.current.catalog[0].price).toBe(920000);
  });

  it('ignores blank descriptions and supports removing items', () => {
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.saveCatalogItem({ description: '   ', price: 1000 });
    });
    expect(result.current.catalog).toHaveLength(0);

    act(() => {
      result.current.saveCatalogItem({ description: 'Lagos Delivery', price: 15000 });
    });
    expect(result.current.catalog).toHaveLength(1);
    const id = result.current.catalog[0].id;

    act(() => {
      result.current.removeCatalogItem(id);
    });
    expect(result.current.catalog).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem('invoiceapp_catalog_v1') || '[]')).toHaveLength(0);
  });
});

import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../services/api';

// Clear legacy browser storage keys on load
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.removeItem('swarnamayi_favorites');
    localStorage.removeItem('swarnamayi_token');
  }
} catch {}

const FavoritesContext = createContext();

export const FavoritesProvider = ({ children }) => {
  const [favorites, setFavorites] = useState([]);

  useEffect(() => {
    let isMounted = true;
    const loadFavorites = async () => {
      try {
        const res = await API.get('/favorites');
        if (isMounted && Array.isArray(res?.data?.data)) {
          setFavorites(res.data.data);
        }
      } catch (err) {
        console.warn('Favorites load warning:', err?.message);
      }
    };
    loadFavorites();
    return () => { isMounted = false; };
  }, []);

  const toggleFavorite = async (property) => {
    const targetId = property?._id || property?.id;
    let previousSnapshot = [];
    setFavorites((prev) => {
      previousSnapshot = prev;
      const exists = prev.some((p) => p._id === targetId || p.id === targetId);
      if (exists) {
        return prev.filter((p) => p._id !== targetId && p.id !== targetId);
      } else {
        return [...prev, property];
      }
    });

    try {
      const res = await API.post('/favorites/toggle', { property });
      if (Array.isArray(res?.data?.data)) {
        setFavorites(res.data.data);
      }
    } catch (err) {
      console.warn('Favorites toggle sync error:', err?.message);
      setFavorites(previousSnapshot);
    }
  };

  const isFavorite = (propertyId) => {
    return favorites.some((p) => p._id === propertyId || p.id === propertyId);
  };

  return (
    <FavoritesContext.Provider value={{ favorites, toggleFavorite, isFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
};

export const useFavorites = () => useContext(FavoritesContext);

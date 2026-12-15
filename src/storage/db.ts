import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SavedFramePreset, SavedFxRecipe, StudioProject } from '../types/studio';

interface FrammeDB extends DBSchema {
  projects: {
    key: string;
    value: StudioProject;
    indexes: { 'by-updated': number };
  };
  framePresets: {
    key: string;
    value: SavedFramePreset;
  };
  fxRecipes: {
    key: string;
    value: SavedFxRecipe;
  };
}

const DB_NAME = 'framme-studio-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<FrammeDB>> | null = null;

function getDb(): Promise<IDBPDatabase<FrammeDB>> | null {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB<FrammeDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const store = db.createObjectStore('projects', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('framePresets')) {
          db.createObjectStore('framePresets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('fxRecipes')) {
          db.createObjectStore('fxRecipes', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function listProjects(): Promise<StudioProject[]> {
  try {
    const db = await getDb();
    if (!db) return [];
    const all = await db.getAll('projects');
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function saveProjectToDb(project: StudioProject): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put('projects', project);
  } catch (err) {
    console.warn('Failed to persist project:', err);
  }
}

export async function deleteProjectFromDb(id: string): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.delete('projects', id);
  } catch (err) {
    console.warn('Failed to delete project:', err);
  }
}

export async function listFramePresets(): Promise<SavedFramePreset[]> {
  try {
    const db = await getDb();
    if (!db) return [];
    const all = await db.getAll('framePresets');
    return all.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveFramePresetToDb(preset: SavedFramePreset): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put('framePresets', preset);
  } catch (err) {
    console.warn('Failed to save frame preset:', err);
  }
}

export async function deleteFramePresetFromDb(id: string): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.delete('framePresets', id);
  } catch (err) {
    console.warn('Failed to delete frame preset:', err);
  }
}

export async function listFxRecipes(): Promise<SavedFxRecipe[]> {
  try {
    const db = await getDb();
    if (!db) return [];
    const all = await db.getAll('fxRecipes');
    return all.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveFxRecipeToDb(recipe: SavedFxRecipe): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put('fxRecipes', recipe);
  } catch (err) {
    console.warn('Failed to save FX recipe:', err);
  }
}

export async function deleteFxRecipeFromDb(id: string): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.delete('fxRecipes', id);
  } catch (err) {
    console.warn('Failed to delete FX recipe:', err);
  }
}

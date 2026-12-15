import React, { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { App as CapApp } from '@capacitor/app';
import { useStudioStore } from './store/useStudioStore';
import { HomeScreen } from './components/HomeScreen';
import { EditorScreen } from './components/EditorScreen';
import { generateProjectThumbnail } from './engine/exporter';

export const App: React.FC = () => {
  const { screen, darkroom, toastMessage, initStudio, undo, redo } = useStudioStore();

  useEffect(() => {
    void initStudio();
  }, [initStudio]);

  // Sync HTML data-darkroom attribute & Android native StatusBar (never overlay WebView!)
  useEffect(() => {
    document.documentElement.setAttribute('data-darkroom', darkroom ? 'true' : 'false');
    if (Capacitor.isNativePlatform()) {
      void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
      void StatusBar.setStyle({ style: darkroom ? Style.Dark : Style.Light }).catch(() => {});
      void StatusBar.setBackgroundColor({ color: darkroom ? '#171619' : '#F6F2EA' }).catch(() => {});
    }
  }, [darkroom]);

  // Handle Android hardware back button cleanly (Editor -> Home)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => Promise<void> } | null = null;
    void CapApp.addListener('backButton', () => {
      const state = useStudioStore.getState();
      if (state.showExportModal) {
        state.setShowExportModal(false);
      } else if (state.showSwipePreview) {
        state.setShowSwipePreview(false);
      } else if (state.screen === 'editor' && state.project) {
        let thumb: string | undefined;
        try {
          thumb = generateProjectThumbnail(state.project);
        } catch {
          thumb = undefined;
        }
        void state.closeProject(thumb);
      } else {
        void CapApp.exitApp();
      }
    }).then((h) => {
      handle = h;
    });
    return () => {
      void handle?.remove();
    };
  }, []);

  // Desktop keyboard shortcuts (Ctrl+Z / Ctrl+Shift+Z / Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && useStudioStore.getState().selectedLayerId) {
        const st = useStudioStore.getState();
        if (st.screen === 'editor' && st.selectedLayerId) {
          st.deleteLayer(st.selectedLayerId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return (
    <>
      {screen === 'home' ? <HomeScreen /> : <EditorScreen />}
      {toastMessage && <div className="toast-banner">{toastMessage}</div>}
    </>
  );
};

export default App;

"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useEffect } from "react";

type Theme = "dark" | "light" | "system";
export type ReaderDevice = "web" | "mobile";
export type ReaderMode = "vertical" | "single";
export type Direction = "rtl" | "ltr";
type DefaultView = "grid" | "list";
type CustomCollection = { title: string; createdAt: number };
export type ReaderSettings = {
  pageWidth: number;
  zoom: number;
  bottomBarVisible: boolean;
  pageRailVisible: boolean;
};
export type ReaderProfile = {
  readerMode: ReaderMode;
  direction: Direction;
  readerSettings: ReaderSettings;
};
type PartialReaderProfile = Partial<Omit<ReaderProfile, "readerSettings">> & { readerSettings?: Partial<ReaderSettings> };
export type SavedReaderProfiles = Partial<Record<ReaderDevice, PartialReaderProfile>> & Partial<ReaderSettings>;

const defaultReaderSettings: ReaderSettings = {
  pageWidth: 100,
  zoom: 100,
  bottomBarVisible: true,
  pageRailVisible: true,
};
const defaultReaderProfile: ReaderProfile = {
  readerMode: "vertical",
  direction: "rtl",
  readerSettings: defaultReaderSettings,
};

function mergeReaderProfile(base: ReaderProfile, profile?: PartialReaderProfile): ReaderProfile {
  return {
    readerMode: profile?.readerMode ?? base.readerMode,
    direction: profile?.direction ?? base.direction,
    readerSettings: { ...base.readerSettings, ...profile?.readerSettings },
  };
}

type PreferencesState = {
  theme: Theme;
  readerMode: ReaderMode;
  direction: Direction;
  readerSettings: ReaderSettings;
  readerDevice: ReaderDevice;
  readerProfiles: Record<ReaderDevice, ReaderProfile>;
  autoScan: boolean;
  defaultView: DefaultView;
  sidebarCollapsed: boolean;
  favorites: string[];
  collections: CustomCollection[];
  progressByChapter: Record<string, number>;
  readingStatuses: Record<string, string>;
  setTheme: (theme: Theme) => void;
  setReaderMode: (mode: ReaderMode) => void;
  setDirection: (direction: Direction) => void;
  setReaderSettings: (settings: Partial<ReaderSettings>) => void;
  setReaderDevice: (device: ReaderDevice) => void;
  updateReaderProfile: (device: ReaderDevice, profile: Partial<Omit<ReaderProfile, "readerSettings">> & { readerSettings?: Partial<ReaderSettings> }) => void;
  setAutoScan: (autoScan: boolean) => void;
  setDefaultView: (defaultView: DefaultView) => void;
  setSidebarCollapsed: (sidebarCollapsed: boolean) => void;
  toggleFavorite: (seriesId: string) => void;
  addCollection: (title: string) => void;
  setReaderProgress: (chapterId: string, page: number) => void;
  setReadingStatus: (seriesId: string, status: string) => void;
  hydratePreferences: (preferences: {
    theme: Theme;
    readerMode: ReaderMode;
    direction: Direction;
    readerSettings?: SavedReaderProfiles;
    autoScan: boolean;
    defaultView?: DefaultView;
  }) => void;
};

export function useSyncReaderDevice() {
  useEffect(() => {
    const query = window.matchMedia("(max-width: 650px)");
    const syncDevice = () => {
      usePreferencesStore.getState().setReaderDevice(query.matches ? "mobile" : "web");
    };
    syncDevice();
    query.addEventListener("change", syncDevice);
    return () => query.removeEventListener("change", syncDevice);
  }, []);
}

function savePreference(key: string, value: unknown) {
  void fetch("/api/preferences", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ [key]: value }),
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Preference save failed (${response.status}).`);
  }).catch((error: unknown) => console.error("[preferences] unable to save preference", error));
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set, get) => ({
      theme: "dark",
      readerMode: "vertical",
      direction: "rtl",
      readerSettings: defaultReaderSettings,
      readerDevice: "web",
      readerProfiles: { web: defaultReaderProfile, mobile: defaultReaderProfile },
      autoScan: true,
      defaultView: "grid",
      sidebarCollapsed: false,
      favorites: [],
      collections: [],
      progressByChapter: {},
      readingStatuses: {},
      setTheme: (theme) => { set({ theme }); savePreference("theme", theme); },
      setReaderMode: (readerMode) => get().updateReaderProfile(get().readerDevice, { readerMode }),
      setDirection: (direction) => get().updateReaderProfile(get().readerDevice, { direction }),
      setReaderSettings: (settings) => get().updateReaderProfile(get().readerDevice, { readerSettings: settings }),
      setReaderDevice: (readerDevice) => {
        const profile = get().readerProfiles[readerDevice];
        set({ readerDevice, ...profile });
      },
      updateReaderProfile: (device, updates) => {
        const state = get();
        const profile = {
          ...state.readerProfiles[device],
          ...updates,
          readerSettings: { ...state.readerProfiles[device].readerSettings, ...updates.readerSettings },
        };
        const readerProfiles = { ...state.readerProfiles, [device]: profile };
        const activeProfile = device === state.readerDevice ? profile : state.readerProfiles[state.readerDevice];
        set({ readerProfiles, ...(device === state.readerDevice ? profile : {}) });
        void fetch("/api/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            readerMode: activeProfile.readerMode,
            direction: activeProfile.direction,
            readerSettings: readerProfiles,
          }),
        }).then(async (response) => {
          if (!response.ok) throw new Error(`Preference save failed (${response.status}).`);
        }).catch((error: unknown) => console.error("[preferences] unable to save preference", error));
      },
      setAutoScan: (autoScan) => { set({ autoScan }); savePreference("autoScan", autoScan); },
      setDefaultView: (defaultView) => { set({ defaultView }); savePreference("defaultView", defaultView); },
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleFavorite: (seriesId) => set((state) => ({
        favorites: state.favorites.includes(seriesId)
          ? state.favorites.filter((id) => id !== seriesId)
          : [...state.favorites, seriesId],
      })),
      addCollection: (title) => set((state) => ({
        collections: [...state.collections, { title, createdAt: Date.now() }],
      })),
      setReaderProgress: (chapterId, page) => set((state) => ({
        progressByChapter: { ...state.progressByChapter, [chapterId]: page },
      })),
      setReadingStatus: (seriesId, status) => set((state) => ({
        readingStatuses: { ...state.readingStatuses, [seriesId]: status },
      })),
      hydratePreferences: (preferences) => {
        const savedProfiles = preferences.readerSettings;
        const legacyProfile = mergeReaderProfile(defaultReaderProfile, {
          readerMode: preferences.readerMode,
          direction: preferences.direction,
          readerSettings: {
            pageWidth: savedProfiles?.pageWidth ?? defaultReaderSettings.pageWidth,
            zoom: savedProfiles?.zoom ?? defaultReaderSettings.zoom,
            bottomBarVisible: savedProfiles?.bottomBarVisible ?? defaultReaderSettings.bottomBarVisible,
            pageRailVisible: savedProfiles?.pageRailVisible ?? defaultReaderSettings.pageRailVisible,
          },
        });
        const readerProfiles = savedProfiles?.web !== undefined || savedProfiles?.mobile !== undefined
          ? {
            web: mergeReaderProfile(legacyProfile, savedProfiles?.web),
            mobile: mergeReaderProfile(legacyProfile, savedProfiles?.mobile),
          }
          : { web: legacyProfile, mobile: legacyProfile };
        const profile = readerProfiles[get().readerDevice];
        set({
          ...preferences,
          defaultView: preferences.defaultView ?? "grid",
          readerProfiles,
          ...profile,
        });
      },
    }),
    {
      name: "veylora-ui-state-v2",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ sidebarCollapsed }) => ({ sidebarCollapsed }),
    },
  ),
);

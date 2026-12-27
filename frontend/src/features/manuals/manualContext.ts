import { createContext, useContext } from 'react';

export const ManualContext = createContext<{ programKey: string; open: () => void } | null>(null);
export const useManual = () => useContext(ManualContext);
